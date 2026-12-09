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


def serve(idle_timeout: float = IDLE_TIMEOUT, stdin=None, stdout=None, engine_factory=None) -> int:
    """常驻按需子进程入口：通过 stdin/stdout JSONL 协议逐张识别图片，空闲超时自动退出。"""
    proto_in = stdin or sys.stdin
    proto_out = stdout or sys.stdout
    # 重定向 sys.stdout，防止第三方库 print 污染 JSONL 协议流
    if stdout is None:
        sys.stdout = sys.stderr if sys.stderr is not None else open(os.devnull, 'w', encoding='utf-8')
    if sys.stderr is None:
        sys.stderr = open(os.devnull, 'w', encoding='utf-8')

    eng_fn = engine_factory or _engine
    eng_box = [None]
    stop_ev = threading.Event()
    timer_lock = threading.Lock()
    timer_box = [None]

    def reset_timer():
        if idle_timeout <= 0:
            return
        with timer_lock:
            if timer_box[0] is not None:
                timer_box[0].cancel()
            t = threading.Timer(float(idle_timeout), _on_idle)
            t.daemon = True
            timer_box[0] = t
            t.start()

    def _on_idle():
        stop_ev.set()
        try:
            proto_in.close()
        except Exception:
            pass

    def write_resp(obj: dict):
        proto_out.write(json.dumps(obj, ensure_ascii=False) + '\n')
        proto_out.flush()

    reset_timer()
    try:
        while not stop_ev.is_set():
            try:
                raw = proto_in.readline()
            except Exception:
                break
            if not raw:
                break
            line = raw.strip()
            if not line:
                continue
            reset_timer()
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
    finally:
        with timer_lock:
            if timer_box[0] is not None:
                timer_box[0].cancel()
                timer_box[0] = None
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
                proc.stderr.read()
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
