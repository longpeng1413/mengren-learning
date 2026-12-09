"""SQLite 可重建本地元数据索引（缓存于 CACHE_DIR/index.db）。

严格只做派生缓存：
- 视频旁 .猛人学习.json 始终是唯一真源；
- index.db 损坏、schema 升级或被删除时自动重建，绝不报错阻断主流程；
- 采用 WAL 模式 + 线程局部连接 + 写锁保护，消除媒体库 N+1 读盘放大与全 Vault os.walk。
"""
import atexit
import os
import sqlite3
import threading
import time
import weakref
from pathlib import Path

from . import paths
from .log import log

SCHEMA_VERSION = 1

_local = threading.local()
_write_lock = threading.RLock()
_conns_lock = threading.Lock()
_epoch = 0
_all_conns = {}  # tid -> (weakref.ref(thread), conn, conn_lock)


def db_path() -> Path:
    return paths.cache_dir() / 'index.db'


def _key(p) -> str:
    return os.path.normcase(os.path.abspath(str(p or '')))


def _close_conn(conn, lock=None):
    def _do():
        try:
            conn.close()
        except Exception:
            pass
    if lock is not None:
        with lock:
            _do()
    else:
        _do()


def _reap_dead_conns_unlocked() -> list:
    dead = []
    for tid, (tref, conn, lock) in list(_all_conns.items()):
        t = tref()
        if t is None or not t.is_alive():
            _all_conns.pop(tid, None)
            dead.append((conn, lock))
    return dead


def close_all() -> None:
    """关闭所有已打开的 SQLite 连接（清理缓存或测试删除临时目录前调用）。"""
    global _epoch
    with _conns_lock:
        _epoch += 1
        items = [(conn, lock) for _, conn, lock in _all_conns.values()]
        _all_conns.clear()
    for conn, lock in items:
        _close_conn(conn, lock)
    if getattr(_local, 'conn', None) is not None:
        _local.conn = None
        _local.conn_lock = None
        _local.db_path = None
        _local.epoch = -1


def _unlink_db_files(p: Path) -> None:
    for suffix in ('', '-wal', '-shm'):
        target = p.with_name(p.name + suffix) if suffix else p
        try:
            target.unlink(missing_ok=True)
        except OSError:
            pass


def _init_schema(conn: sqlite3.Connection) -> None:
    with _write_lock:
        conn.execute('PRAGMA journal_mode=WAL')
        conn.execute('PRAGMA synchronous=NORMAL')
        conn.execute('PRAGMA busy_timeout=5000')
        cur_ver = conn.execute('PRAGMA user_version').fetchone()[0]
        if cur_ver != SCHEMA_VERSION:
            conn.executescript(
                '''
                DROP TABLE IF EXISTS media_index;
                DROP TABLE IF EXISTS note_index;
                CREATE TABLE media_index (
                    path_key TEXT PRIMARY KEY,
                    media_path TEXT NOT NULL,
                    media_mtime_ns INTEGER NOT NULL DEFAULT 0,
                    sidecar_path TEXT NOT NULL DEFAULT '',
                    sidecar_mtime_ns INTEGER NOT NULL DEFAULT 0,
                    sidecar_size INTEGER NOT NULL DEFAULT -1,
                    rev INTEGER NOT NULL DEFAULT 0,
                    env_sig TEXT NOT NULL DEFAULT '',
                    status_json TEXT NOT NULL
                );
                CREATE TABLE note_index (
                    media_key TEXT PRIMARY KEY,
                    vault_root TEXT NOT NULL,
                    note_path TEXT NOT NULL,
                    note_mtime_ns INTEGER NOT NULL DEFAULT 0,
                    updated_at REAL NOT NULL DEFAULT 0
                );
                '''
            )
            conn.execute(f'PRAGMA user_version = {SCHEMA_VERSION}')
            conn.commit()
        else:
            conn.execute(
                '''
                CREATE TABLE IF NOT EXISTS media_index (
                    path_key TEXT PRIMARY KEY,
                    media_path TEXT NOT NULL,
                    media_mtime_ns INTEGER NOT NULL DEFAULT 0,
                    sidecar_path TEXT NOT NULL DEFAULT '',
                    sidecar_mtime_ns INTEGER NOT NULL DEFAULT 0,
                    sidecar_size INTEGER NOT NULL DEFAULT -1,
                    rev INTEGER NOT NULL DEFAULT 0,
                    env_sig TEXT NOT NULL DEFAULT '',
                    status_json TEXT NOT NULL
                )
                '''
            )
            conn.execute(
                '''
                CREATE TABLE IF NOT EXISTS note_index (
                    media_key TEXT PRIMARY KEY,
                    vault_root TEXT NOT NULL,
                    note_path TEXT NOT NULL,
                    note_mtime_ns INTEGER NOT NULL DEFAULT 0,
                    updated_at REAL NOT NULL DEFAULT 0
                )
                '''
            )
            conn.commit()


def _open_conn(p: Path):
    with _write_lock:
        p.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(p), timeout=5.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        try:
            _init_schema(conn)
        except Exception:
            _close_conn(conn)
            raise
        cur_t = threading.current_thread()
        tid = threading.get_ident()
        conn_lock = threading.Lock()
        with _conns_lock:
            ep = _epoch
            dead = _reap_dead_conns_unlocked()
            old = _all_conns.pop(tid, None)
            if old is not None:
                dead.append((old[1], old[2]))
            _all_conns[tid] = (weakref.ref(cur_t), conn, conn_lock)
        for c, lk in dead:
            _close_conn(c, lk)
    return conn, conn_lock, ep


def _conn_and_lock():
    p = db_path()
    p_str = str(p)
    conn = getattr(_local, 'conn', None)
    conn_lock = getattr(_local, 'conn_lock', None)
    cur_path = getattr(_local, 'db_path', None)
    cur_epoch = getattr(_local, 'epoch', -1)
    if conn is not None and conn_lock is not None and cur_path == p_str and cur_epoch == _epoch:
        if p.exists():
            return conn, conn_lock
        # 外部删掉了 index.db（例如清空缓存）：丢弃旧句柄重建
        _close_conn(conn, conn_lock)
        _local.conn = None
        _local.conn_lock = None
    elif conn is not None:
        _close_conn(conn, conn_lock)
        _local.conn = None
        _local.conn_lock = None
    try:
        conn, conn_lock, ep = _open_conn(p)
    except (sqlite3.DatabaseError, OSError):
        log.warning('index.db 异常，自动重建：%s', p, exc_info=True)
        with _write_lock:
            close_all()
            _unlink_db_files(p)
        conn, conn_lock, ep = _open_conn(p)
    _local.conn = conn
    _local.conn_lock = conn_lock
    _local.db_path = p_str
    _local.epoch = ep
    return conn, conn_lock


def _conn() -> sqlite3.Connection:
    return _conn_and_lock()[0]


def _rebuild_and_retry(fn):
    p = db_path()
    with _write_lock:
        close_all()
        _unlink_db_files(p)
    return fn()


def _exec_with_retry(fn, fallback, log_msg='', write: bool = False):
    def _call():
        if write:
            with _write_lock:
                c, clk = _conn_and_lock()
                with clk:
                    return fn(c)
        c, clk = _conn_and_lock()
        with clk:
            return fn(c)

    for attempt in range(4):
        try:
            return _call()
        except sqlite3.ProgrammingError as e:
            if 'closed database' in str(e).lower():
                _local.conn = None
                _local.conn_lock = None
                _local.epoch = -1
                if attempt < 3:
                    continue
                return fallback
            log.warning('index.db SQL 异常：%s', e)
            return fallback
        except (sqlite3.DatabaseError, OSError):
            if log_msg:
                log.warning(log_msg, exc_info=True)
            try:
                return _rebuild_and_retry(_call)
            except Exception:
                return fallback
    return fallback


def reset() -> None:
    """删除并重建索引库。"""
    with _write_lock:
        p = db_path()
        close_all()
        _unlink_db_files(p)


def load_all_media() -> dict:
    """一次 SQL 拉取全部媒体元数据缓存 → {path_key: dict}。"""
    def _run(c):
        rows = c.execute(
            'SELECT path_key, media_path, media_mtime_ns, sidecar_path, sidecar_mtime_ns, sidecar_size, rev, env_sig, status_json '
            'FROM media_index'
        ).fetchall()
        return {
            r['path_key']: {
                'path_key': r['path_key'],
                'media_path': r['media_path'],
                'media_mtime_ns': r['media_mtime_ns'],
                'sidecar_path': r['sidecar_path'],
                'sidecar_mtime_ns': r['sidecar_mtime_ns'],
                'sidecar_size': r['sidecar_size'],
                'rev': r['rev'],
                'env_sig': r['env_sig'],
                'status_json': r['status_json'],
            }
            for r in rows
        }
    return _exec_with_retry(_run, {}, '读取 media_index 失败，自动重建')


def get_media(media_path: str):
    k = _key(media_path)

    def _run(c):
        r = c.execute(
            'SELECT path_key, media_path, media_mtime_ns, sidecar_path, sidecar_mtime_ns, sidecar_size, rev, env_sig, status_json '
            'FROM media_index WHERE path_key = ?',
            (k,),
        ).fetchone()
        return dict(r) if r else None
    return _exec_with_retry(_run, None)


def upsert_media_batch(rows: list) -> None:
    if not rows:
        return
    params = [
        (
            r['path_key'],
            r['media_path'],
            int(r.get('media_mtime_ns') or 0),
            r.get('sidecar_path') or '',
            int(r.get('sidecar_mtime_ns') or 0),
            int(r.get('sidecar_size') if r.get('sidecar_size') is not None else -1),
            int(r.get('rev') or 0),
            r.get('env_sig') or '',
            r['status_json'],
        )
        for r in rows
    ]

    def _run(c):
        c.executemany(
            '''
            INSERT INTO media_index (path_key, media_path, media_mtime_ns, sidecar_path, sidecar_mtime_ns, sidecar_size, rev, env_sig, status_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(path_key) DO UPDATE SET
                media_path = excluded.media_path,
                media_mtime_ns = excluded.media_mtime_ns,
                sidecar_path = excluded.sidecar_path,
                sidecar_mtime_ns = excluded.sidecar_mtime_ns,
                sidecar_size = excluded.sidecar_size,
                rev = excluded.rev,
                env_sig = excluded.env_sig,
                status_json = excluded.status_json
            ''',
            params,
        )
        c.commit()
    _exec_with_retry(_run, None, '写入 media_index 失败，自动重建', write=True)


def invalidate_media(media_path: str) -> None:
    if not media_path:
        return
    k = _key(media_path)

    def _run(c):
        c.execute('DELETE FROM media_index WHERE path_key = ?', (k,))
        c.commit()
    _exec_with_retry(_run, None, write=True)


def get_note(mkey: str, vault_root: str):
    vk = _key(vault_root)

    def _run(c):
        r = c.execute(
            'SELECT vault_root, note_path, note_mtime_ns FROM note_index WHERE media_key = ?',
            (str(mkey),),
        ).fetchone()
        if not r or _key(r['vault_root']) != vk:
            return None
        return r['note_path'], int(r['note_mtime_ns'] or 0)
    return _exec_with_retry(_run, None)


def put_note(mkey: str, vault_root: str, note_path: str, note_mtime_ns: int = 0) -> None:
    def _run(c):
        c.execute(
            '''
            INSERT INTO note_index (media_key, vault_root, note_path, note_mtime_ns, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(media_key) DO UPDATE SET
                vault_root = excluded.vault_root,
                note_path = excluded.note_path,
                note_mtime_ns = excluded.note_mtime_ns,
                updated_at = excluded.updated_at
            ''',
            (str(mkey), str(vault_root), str(note_path), int(note_mtime_ns or 0), time.time()),
        )
        c.commit()
    _exec_with_retry(_run, None, write=True)


def delete_note(mkey: str) -> None:
    def _run(c):
        c.execute('DELETE FROM note_index WHERE media_key = ?', (str(mkey),))
        c.commit()
    _exec_with_retry(_run, None, write=True)


atexit.register(close_all)
