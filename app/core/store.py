"""统一原子存储层：
- 进程内 RLock + 跨进程文件锁（Windows 下用循环 LK_NBLCK + 超时，避免 LK_LOCK 10 秒硬崩溃）
- 唯一临时文件（.<pid>.<uuid>.tmp）+ flush/fsync + Windows PermissionError 退避重试
- (mtime_ns, size) 内存读缓存 + 原子 mutate(fn) 读-改-写
- 跟踪活跃写锁计数，退出前可 wait_idle 等待写入完成，避免 os._exit 截断半截文件。
"""
import copy
import hashlib
import json
import logging
import os
import shutil
import threading
import time
import uuid
from contextlib import contextmanager
from pathlib import Path

_log = logging.getLogger('mengren')

_guard = threading.Lock()
_rlocks = {}  # lock_key -> threading.RLock
_lock_depth = {}  # (lock_key, thread_id) -> int，避免 Windows 同线程重入对同一文件重复加 OS 锁
_active_writes = 0
_idle_cond = threading.Condition()


def _get_rlock(key: str) -> threading.RLock:
    with _guard:
        lk = _rlocks.get(key)
        if lk is None:
            lk = threading.RLock()
            _rlocks[key] = lk
        return lk


@contextmanager
def track_write():
    """标记当前有一个正在进行的持久化写入，便于主进程退出前等待落盘。"""
    global _active_writes
    with _idle_cond:
        _active_writes += 1
    try:
        yield
    finally:
        with _idle_cond:
            _active_writes -= 1
            if _active_writes <= 0:
                _active_writes = 0
                _idle_cond.notify_all()


def wait_idle(timeout: float = 3.0) -> bool:
    """等待所有活跃的持久化写入完成；超时返回 False。"""
    deadline = time.monotonic() + max(0.0, float(timeout))
    with _idle_cond:
        while _active_writes > 0:
            left = deadline - time.monotonic()
            if left <= 0:
                return False
            _idle_cond.wait(min(left, 0.2))
        return True


def unique_temp(path: Path, suffix: str = '.tmp') -> Path:
    """生成同一目录下的唯一临时文件路径，避免并发写互相踩踏。"""
    path = Path(path)
    return path.with_name(f'{path.name}.{os.getpid()}.{uuid.uuid4().hex[:8]}{suffix}')


def atomic_write_bytes(path, data: bytes, retries: int = 8) -> Path:
    """原子写字节：唯一临时文件 → flush + fsync → os.replace（Windows 占用时退避重试）。"""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = unique_temp(path, '.tmp')
    with track_write():
        try:
            with open(tmp, 'wb') as f:
                f.write(data)
                f.flush()
                try:
                    os.fsync(f.fileno())
                except OSError:
                    pass
            for i in range(max(1, retries)):
                try:
                    os.replace(tmp, path)
                    return path
                except PermissionError:
                    if i >= retries - 1:
                        raise
                    time.sleep(0.05 * (i + 1))
        finally:
            try:
                tmp.unlink(missing_ok=True)
            except OSError:
                pass
    return path


def atomic_write_text(path, text: str, encoding: str = 'utf-8', retries: int = 8) -> Path:
    """原子写文本文件。"""
    return atomic_write_bytes(path, str(text).encode(encoding), retries=retries)


def canonical_path(path) -> str:
    """将 Windows UNC 本机映射路径（\\\\localhost\\C$\\...）与普通盘符路径（C:\\...）归一为同一标准键，
    确保桌面 GUI 与 Claude 启动的 CLI 严格命中同一把跨进程锁。"""
    s = str(path or '')
    if os.name == 'nt':
        sl = s.replace('/', '\\')
        if sl.lower().startswith('\\\\localhost\\') and len(sl) >= 14 and sl[12].isalpha() and sl[13] == '$' and (len(sl) == 14 or sl[14] == '\\'):
            drive = sl[12]
            rest = sl[14:] or '\\'
            s = f'{drive}:{rest}'
    return os.path.normcase(os.path.abspath(s))


@contextmanager
def file_lock(lock_path, timeout: float = 30.0):
    """进程内 RLock + 跨进程非阻塞轮询文件锁（支持同线程重入）。"""
    lp = Path(lock_path)
    key = canonical_path(lp)
    rlock = _get_rlock(key)
    tid = threading.get_ident()
    with rlock:
        dkey = (key, tid)
        depth = _lock_depth.get(dkey, 0)
        if depth > 0:
            _lock_depth[dkey] = depth + 1
            try:
                yield
            finally:
                _lock_depth[dkey] -= 1
            return

        lp.parent.mkdir(parents=True, exist_ok=True)
        fp = None
        locked = False
        try:
            deadline = time.monotonic() + max(0.5, float(timeout))
            delay = 0.02
            while True:
                try:
                    fp = open(lp, 'a+b')
                    break
                except PermissionError:
                    if time.monotonic() >= deadline:
                        raise TimeoutError(f'等待文件锁超时：{lp.name}')
                    time.sleep(delay)
                    delay = min(delay * 1.5, 0.2)

            if os.name == 'nt':
                import msvcrt
                delay = 0.02
                while True:
                    try:
                        fp.seek(0)
                        msvcrt.locking(fp.fileno(), msvcrt.LK_NBLCK, 1)
                        locked = True
                        break
                    except OSError:
                        if time.monotonic() >= deadline:
                            raise TimeoutError(f'等待文件锁超时：{lp.name}')
                        time.sleep(delay)
                        delay = min(delay * 1.5, 0.2)
            else:
                try:
                    import fcntl
                    delay = 0.02
                    while True:
                        try:
                            fcntl.flock(fp.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
                            locked = True
                            break
                        except OSError:
                            if time.monotonic() >= deadline:
                                raise TimeoutError(f'等待文件锁超时：{lp.name}')
                            time.sleep(delay)
                            delay = min(delay * 1.5, 0.2)
                except ImportError:
                    pass

            _lock_depth[dkey] = 1
            yield
        finally:
            if _lock_depth.get(dkey, 0) <= 1:
                _lock_depth.pop(dkey, None)
            else:
                _lock_depth[dkey] -= 1
            if locked and fp is not None:
                try:
                    if os.name == 'nt':
                        import msvcrt
                        fp.seek(0)
                        msvcrt.locking(fp.fileno(), msvcrt.LK_UNLCK, 1)
                    else:
                        import fcntl
                        fcntl.flock(fp.fileno(), fcntl.LOCK_UN)
                except OSError:
                    pass
            if fp is not None:
                try:
                    fp.close()
                except OSError:
                    pass


class JsonStore:
    """线程安全、跨进程安全、带 (mtime_ns, size) 缓存与原子读-改-写的 JSON 存储。"""

    def __init__(self, path_or_fn, default_factory, *, backup: bool = True,
                 snapshot_dir=None, snapshot_keep: int = 30, indent=2,
                 error_cls=RuntimeError, lock_dir=None, lock_timeout: float = 30.0):
        self._path_or_fn = path_or_fn
        self._default_factory = default_factory
        self._backup = backup
        self._snapshot_dir = snapshot_dir
        self._snapshot_keep = snapshot_keep
        self._indent = indent
        self._error_cls = error_cls
        self._lock_dir = lock_dir
        self._lock_timeout = lock_timeout
        self._rlock = threading.RLock()
        self._cache = {}  # norm_path -> (mtime_ns, size, data)

    def path(self) -> Path:
        p = self._path_or_fn() if callable(self._path_or_fn) else self._path_or_fn
        return Path(p)

    def _snap_dir(self):
        if self._snapshot_dir is None:
            return None
        d = self._snapshot_dir() if callable(self._snapshot_dir) else self._snapshot_dir
        return Path(d) if d else None

    def _lock_path(self, path: Path) -> Path:
        if self._lock_dir is not None:
            d = self._lock_dir() if callable(self._lock_dir) else self._lock_dir
            base = Path(d)
        else:
            base = path.parent / 'locks'
        h = hashlib.sha1(canonical_path(path).encode('utf-8')).hexdigest()[:16]
        return base / f'store-{h}.lock'

    def invalidate(self, path=None):
        with self._rlock:
            if path is None:
                self._cache.clear()
            else:
                self._cache.pop(os.path.normcase(os.path.abspath(str(path))), None)

    def _snapshot(self, path: Path):
        sdir = self._snap_dir()
        if not sdir:
            return
        try:
            sdir.mkdir(parents=True, exist_ok=True)
            dest = sdir / f'{path.stem}-{time.strftime("%Y%m%d")}{path.suffix}'
            if not dest.exists():
                shutil.copy2(path, dest)
                for old in sorted(sdir.glob(f'{path.stem}-*{path.suffix}'))[:-self._snapshot_keep]:
                    old.unlink(missing_ok=True)
        except OSError:
            _log.warning('保存 %s 的每日快照失败', path.name, exc_info=True)

    def _read_disk(self, path: Path):
        expected_type = type(self._default_factory())
        bak = path.with_name(path.name + '.bak')
        target = path
        if not target.exists():
            if self._backup and bak.exists():
                _log.warning('%s 不见了，改用上一版副本', path.name)
                target = bak
            else:
                return copy.deepcopy(self._default_factory()), None
        err = None
        for i in range(8):
            try:
                st = target.stat()
                data = json.loads(target.read_text(encoding='utf-8'))
                if not isinstance(data, expected_type):
                    raise ValueError(f'顶层格式异常（期望 {expected_type.__name__}，实际 {type(data).__name__}）')
                sig = (st.st_mtime_ns, st.st_size) if target == path else None
                return data, sig
            except (OSError, ValueError) as e:
                err = e
                time.sleep(0.08 * (i + 1))
        if self._backup and target == path and bak.exists():
            _log.warning('读不出 %s：%r，改用上一版副本', path.name, err)
            try:
                data = json.loads(bak.read_text(encoding='utf-8'))
                if isinstance(data, expected_type):
                    return data, None
            except (OSError, ValueError):
                pass
        sdir = self._snap_dir()
        hint = f'；数据没有丢，每日备份在 {sdir}' if sdir else ''
        raise self._error_cls(f'读不出「{path.name}」（{err}）。请关闭其他打开的猛人学习后重试{hint}')

    def read(self):
        """读取 JSON，命中 (mtime_ns, size) 缓存时直接返回深拷贝。"""
        path = self.path()
        key = os.path.normcase(os.path.abspath(str(path)))
        with self._rlock:
            cached = self._cache.get(key)
            if cached is not None:
                try:
                    st = path.stat()
                    if (st.st_mtime_ns, st.st_size) == (cached[0], cached[1]):
                        return copy.deepcopy(cached[2])
                except OSError:
                    self._cache.pop(key, None)
            data, sig = self._read_disk(path)
            if sig is not None:
                self._cache[key] = (sig[0], sig[1], copy.deepcopy(data))
            else:
                self._cache.pop(key, None)
            return data

    def _write_unlocked(self, path: Path, data):
        path.parent.mkdir(parents=True, exist_ok=True)
        if self._backup and path.exists():
            self._snapshot(path)
            try:
                shutil.copy2(path, path.with_name(path.name + '.bak'))
            except OSError:
                pass
        text = json.dumps(data, ensure_ascii=False, indent=self._indent)
        atomic_write_text(path, text)
        key = os.path.normcase(os.path.abspath(str(path)))
        try:
            st = path.stat()
            self._cache[key] = (st.st_mtime_ns, st.st_size, copy.deepcopy(data))
        except OSError:
            self._cache.pop(key, None)

    def write(self, data):
        """加进程内锁和跨进程文件锁原子写入。"""
        path = self.path()
        with self._rlock:
            with file_lock(self._lock_path(path), timeout=self._lock_timeout):
                self._write_unlocked(path, data)

    def mutate(self, fn):
        """原子读-改-写：在跨进程文件锁内读取最新数据，调用 fn(cur) 得到新数据并原子落盘。"""
        path = self.path()
        with self._rlock:
            with file_lock(self._lock_path(path), timeout=self._lock_timeout):
                cur, _sig = self._read_disk(path)
                new_data = fn(cur)
                self._write_unlocked(path, new_data)
                return copy.deepcopy(new_data)
