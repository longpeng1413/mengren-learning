"""截图认字：PP-OCRv6 small（RapidOCR 3.10，Apache-2.0；2026-11-11 用户让实测后定的）。

**在单独的进程里认字**（严格隔离 onnxruntime.dll，避免与 sherpa-onnx 冲突）：
- 常驻按需模式：`猛人学习.exe --ocr-worker --serve`（stdin/stdout JSONL 协议），3 分钟空闲自动退出，
  主进程异常时自动拉起重试一次，连续截图翻译免除每次 1.5–3s 冷启动；
- 单次兼容模式：`猛人学习.exe --ocr-worker 图片 结果.json`。
"""
import json
import os
import queue
import subprocess
import sys
import threading
import time
from pathlib import Path

IDLE_TIMEOUT = 180.0


def _engine():
    from rapidocr import RapidOCR
    from rapidocr.utils.typings import LangDet, LangRec, ModelType, OCRVersion
    return RapidOCR(params={'Det.ocr_version': OCRVersion.PPOCRV6, 'Det.model_type': ModelType.SMALL, 'Det.lang_type': LangDet.CH,
                            'Rec.ocr_version': OCRVersion.PPOCRV6, 'Rec.model_type': ModelType.SMALL, 'Rec.lang_type': LangRec.CH,
                            'Global.log_level': 'error'})


def ensure_models():
    """打包前调用：模型不在就下载（RapidOCR 建引擎时自己下），返回模型文件夹。"""
    _engine()
    import rapidocr
    return Path(rapidocr.__file__).parent / 'models'


def _run_ocr(eng, src: str) -> dict:
    t = time.time()
    out = eng(str(src))
    lines = []
    for txt, box, score in zip(out.txts or (), out.boxes if out.boxes is not None else (), out.scores or ()):
        txt = str(txt).strip()
        if not txt:
            continue
        xs, ys = [float(p[0]) for p in box], [float(p[1]) for p in box]
        lines.append({'text': txt, 'box': [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))], 'score': round(float(score), 3)})
    return {'lines': lines, 'sec': round(time.time() - t, 2)}


def worker(src, dst):
    """单次认字小进程：图片 → {lines: [{text, box: [左, 上, 右, 下], score}]} 或 {error}。"""
    for name in ('stdout', 'stderr'):  # 打包后的窗口程序没有控制台：认字库要写日志时别出错
        if getattr(sys, name) is None:
            setattr(sys, name, open(os.devnull, 'w', encoding='utf-8'))
    try:
        res = _run_ocr(_engine(), str(src))
    except Exception as e:  # noqa: BLE001  出错写进结果，交给调用方退回 Windows 认字
        res = {'error': f'{type(e).__name__}: {e}'[:500]}
    Path(dst).write_text(json.dumps(res, ensure_ascii=False), encoding='utf-8')
    return 0 if 'lines' in res else 1


def _win_pipe_handle(proto_in):
    """若 proto_in 是 Windows 匿名/命名管道，返回 (fd, handle)；否则返回 None。"""
    if os.name != 'nt':
        return None
    try:
        import ctypes
        import msvcrt
        from ctypes import wintypes
        fd = proto_in.fileno()
        h = msvcrt.get_osfhandle(fd)
        k32 = ctypes.windll.kernel32
        k32.GetFileType.argtypes = [wintypes.HANDLE]
        k32.GetFileType.restype = wintypes.DWORD
        if k32.GetFileType(wintypes.HANDLE(h)) != 3:  # FILE_TYPE_PIPE
            return None
        return fd, h
    except Exception:
        return None


def serve(idle_timeout: float = IDLE_TIMEOUT, stdin=None, stdout=None, engine_factory=None) -> int:
    """常驻按需子进程入口：通过 stdin/stdout JSONL 协议逐张识别图片，空闲超时自动退出。"""
    if sys.stderr is None:
        sys.stderr = open(os.devnull, 'w', encoding='utf-8')
    proto_in = stdin or sys.stdin
    if proto_in is None:
        return 0

    owns_proto_out = False
    if stdout is not None:
        proto_out = stdout
    else:
        proto_out = None
        try:
            proto_fd = os.dup(1)
            proto_out = os.fdopen(proto_fd, 'w', encoding='utf-8', buffering=1)
            owns_proto_out = True
            # 彻底重定向底层 OS fd=1 到 stderr/devnull，防止 C++ (onnxruntime/opencv) 写 stdout 破坏 JSONL
            try:
                err_fd = sys.stderr.fileno()
                os.dup2(err_fd, 1)
            except Exception:
                devnull_fd = os.open(os.devnull, os.O_WRONLY)
                try:
                    os.dup2(devnull_fd, 1)
                finally:
                    os.close(devnull_fd)
            sys.stdout = sys.stderr
        except OSError:
            if proto_out is not None and owns_proto_out:
                try:
                    proto_out.close()
                except Exception:
                    pass
            owns_proto_out = False
            if sys.stdout is None:
                return 0
            proto_out = sys.stdout
            sys.stdout = sys.stderr

    eng_fn = engine_factory or _engine
    eng_box = [None]
    timeout_val = float(idle_timeout) if idle_timeout and idle_timeout > 0 else None
    win_pipe = _win_pipe_handle(proto_in) if stdin is None else None
    in_buf = bytearray()
    last_active = time.monotonic()

    if win_pipe is not None:
        import ctypes
        from ctypes import wintypes
        in_fd, in_handle = win_pipe
        k32 = ctypes.windll.kernel32
        k32.PeekNamedPipe.argtypes = [
            wintypes.HANDLE, ctypes.c_void_p, wintypes.DWORD,
            ctypes.POINTER(wintypes.DWORD), ctypes.POINTER(wintypes.DWORD), ctypes.POINTER(wintypes.DWORD),
        ]
        k32.PeekNamedPipe.restype = wintypes.BOOL

    def next_line():
        if win_pipe is not None:
            while True:
                nl = in_buf.find(b'\n')
                if nl >= 0:
                    line_bytes = bytes(in_buf[:nl + 1])
                    del in_buf[:nl + 1]
                    return line_bytes.decode('utf-8', errors='replace')
                avail = wintypes.DWORD(0)
                ok = k32.PeekNamedPipe(wintypes.HANDLE(in_handle), None, 0, None, ctypes.byref(avail), None)
                if not ok:
                    if in_buf:
                        rest = bytes(in_buf).decode('utf-8', errors='replace')
                        in_buf.clear()
                        return rest
                    return None
                if avail.value > 0:
                    try:
                        chunk = os.read(in_fd, min(int(avail.value), 65536))
                    except OSError:
                        chunk = b''
                    if not chunk:
                        if in_buf:
                            rest = bytes(in_buf).decode('utf-8', errors='replace')
                            in_buf.clear()
                            return rest
                        return None
                    in_buf.extend(chunk)
                    continue
                if timeout_val is not None and time.monotonic() - last_active >= timeout_val:
                    return None
                time.sleep(0.02)
        if os.name != 'nt' and stdin is None:
            try:
                import select
                posix_fd = proto_in.fileno()
                while True:
                    nl = in_buf.find(b'\n')
                    if nl >= 0:
                        line_bytes = bytes(in_buf[:nl + 1])
                        del in_buf[:nl + 1]
                        return line_bytes.decode('utf-8', errors='replace')
                    left = None if timeout_val is None else (timeout_val - (time.monotonic() - last_active))
                    if left is not None and left <= 0:
                        return None
                    rlist, _, _ = select.select([posix_fd], [], [], left)
                    if not rlist:
                        return None
                    try:
                        chunk = os.read(posix_fd, 65536)
                    except OSError:
                        chunk = b''
                    if not chunk:
                        if in_buf:
                            rest = bytes(in_buf).decode('utf-8', errors='replace')
                            in_buf.clear()
                            return rest
                        return None
                    in_buf.extend(chunk)
            except Exception:
                pass
        raw = proto_in.readline()
        return raw if raw else None

    def write_resp(obj: dict):
        proto_out.write(json.dumps(obj, ensure_ascii=False) + '\n')
        proto_out.flush()

    try:
        while True:
            raw = next_line()
            if raw is None:
                break
            last_active = time.monotonic()
            line = raw.strip()
            if not line:
                continue
            try:
                req = json.loads(line)
            except ValueError as e:
                write_resp({'error': f'invalid json: {e}'})
                continue
            cmd = req.get('cmd')
            if cmd == 'quit':
                write_resp({'ok': True, 'bye': True})
                break
            if cmd == 'ping':
                write_resp({'ok': True, 'pong': True})
                continue
            img = req.get('img') or req.get('path')
            if not img:
                write_resp({'error': 'missing img'})
                continue
            try:
                if eng_box[0] is None:
                    eng_box[0] = eng_fn()
                write_resp(_run_ocr(eng_box[0], str(img)))
            except Exception as e:  # noqa: BLE001
                write_resp({'error': f'{type(e).__name__}: {e}'[:500]})
            last_active = time.monotonic()
    finally:
        if owns_proto_out:
            try:
                proto_out.flush()
                proto_out.close()
            except Exception:
                pass
    return 0


def _cmd(src, dst):
    if getattr(sys, 'frozen', False):
        return [sys.executable, '--ocr-worker', str(src), str(dst)]
    return [sys.executable, str(Path(__file__).resolve().parents[1] / 'main.py'), '--ocr-worker', str(src), str(dst)]


def _serve_cmd():
    if getattr(sys, 'frozen', False):
        return [sys.executable, '--ocr-worker', '--serve']
    return [sys.executable, str(Path(__file__).resolve().parents[1] / 'main.py'), '--ocr-worker', '--serve']


class _WorkerClient:
    """主进程常驻 PP-OCRv6 子进程客户端（线程安全，异常退出自动拉起重试一次）。"""

    def __init__(self, cmd_fn=None):
        self._lock = threading.Lock()
        self._proc = None
        self._out_q = None
        self._cmd_fn = cmd_fn or _serve_cmd

    def _spawn(self):
        from .media import NO_WINDOW
        env = dict(os.environ, PYTHONIOENCODING='utf-8')
        proc = subprocess.Popen(
            self._cmd_fn(),
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding='utf-8',
            errors='replace',
            creationflags=NO_WINDOW,
            env=env,
        )
        out_q = queue.Queue()

        def _read_stdout():
            try:
                for ln in proc.stdout:
                    out_q.put(ln)
            except Exception:
                pass
            finally:
                out_q.put(None)

        def _drain_stderr():
            try:
                for _ in proc.stderr:
                    pass
            except Exception:
                pass

        threading.Thread(target=_read_stdout, daemon=True, name='ppocr-stdout').start()
        threading.Thread(target=_drain_stderr, daemon=True, name='ppocr-stderr').start()
        self._proc = proc
        self._out_q = out_q

    def _kill_locked(self):
        proc = self._proc
        self._proc = None
        self._out_q = None
        if proc is None:
            return
        try:
            if proc.poll() is None:
                try:
                    proc.stdin.write(json.dumps({'cmd': 'quit'}) + '\n')
                    proc.stdin.flush()
                    proc.wait(timeout=1.5)
                except Exception:
                    proc.kill()
                    proc.wait(timeout=2)
        except Exception:
            pass
        for s in (proc.stdin, proc.stdout, proc.stderr):
            try:
                if s is not None:
                    s.close()
            except Exception:
                pass

    def _request_once(self, img_path: Path, timeout: float) -> list:
        if self._proc is None or self._proc.poll() is not None:
            self._kill_locked()
            self._spawn()
        proc, out_q = self._proc, self._out_q
        proc.stdin.write(json.dumps({'img': str(img_path)}, ensure_ascii=False) + '\n')
        proc.stdin.flush()
        try:
            raw = out_q.get(timeout=timeout)
        except queue.Empty:
            self._kill_locked()
            raise RuntimeError('认字进程超时')
        if raw is None:
            self._kill_locked()
            raise RuntimeError('认字进程意外退出')
        res = json.loads(raw)
        if 'error' in res:
            raise RuntimeError(res['error'])
        return res['lines']

    def recognize(self, img_path: Path, timeout: float = 120) -> list:
        with self._lock:
            last_err = None
            for attempt in range(2):
                try:
                    return self._request_once(img_path, timeout)
                except (OSError, BrokenPipeError, RuntimeError, ValueError) as e:
                    last_err = e
                    # 业务识别报错（非进程通信崩溃）不无意义重启，直接抛出
                    if isinstance(e, RuntimeError) and str(e) not in ('认字进程意外退出', '认字进程超时'):
                        raise
                    self._kill_locked()
                    if attempt == 0:
                        continue
                    raise
            raise last_err

    def shutdown(self) -> None:
        with self._lock:
            self._kill_locked()


_client = _WorkerClient()


def recognize(img_path: Path, timeout=120):
    """通过常驻按需 PP-OCRv6 子进程认字 → [{text, box}]。失败抛 RuntimeError（调用方退回 Windows 认字）。"""
    return _client.recognize(Path(img_path), timeout=timeout)


def shutdown() -> None:
    """主进程退出时优雅关闭常驻认字子进程。"""
    _client.shutdown()
