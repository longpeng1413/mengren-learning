"""受控后端事件推送底座（严格不引入本地 HTTP/WebSocket）。

使用独立后台派发线程将 jobs 进度/流式条目与 bgqueue 状态变更按 150ms 节流合并（coalescing），
通过 window.evaluate_js 异步推送至 window.__mrEmit && window.__mrEmit(...)。
具备防死锁护栏：绝不在 UI 线程调用、closing 置位立即停推、异常静默降级、保留现有轮询完全兼容。
"""
import json
import threading
import time

THROTTLE_SEC = 0.15

_lock = threading.RLock()
_cond = threading.Condition(_lock)
_window = None
_closing = False
_stop = False
_thread = None
_pending = {}  # (topic, key) -> {'topic': str, 'data': dict}


def attach(window) -> None:
    global _window, _closing, _stop
    with _cond:
        _window = window
        _closing = False
        _stop = False
        _ensure_worker()


def detach() -> None:
    global _window
    with _cond:
        _window = None
        _pending.clear()
        _cond.notify_all()


def mark_closing() -> None:
    global _closing
    with _cond:
        _closing = True
        _pending.clear()
        _cond.notify_all()


def stop() -> None:
    global _stop, _closing, _window
    with _cond:
        _closing = True
        _stop = True
        _window = None
        _pending.clear()
        _cond.notify_all()


def _ensure_worker() -> None:
    global _thread
    if _thread is None or not _thread.is_alive():
        _thread = threading.Thread(target=_loop, daemon=True, name='event-dispatch')
        _thread.start()


_INCREMENTAL_TOPICS = frozenset({'job.items', 'bg.items'})


def _merge_payload(topic: str, old_data: dict, new_data: dict) -> dict:
    if topic not in _INCREMENTAL_TOPICS:
        return dict(new_data or {})
    merged = dict(old_data or {})
    for k, v in (new_data or {}).items():
        if k == 'items' and isinstance(merged.get('items'), list) and isinstance(v, list):
            merged['items'] = merged['items'] + v
        else:
            merged[k] = v
    return merged


def emit(topic: str, data: dict = None, *, key: str = None, immediate: bool = False) -> None:
    """提交一个推送事件；默认按 THROTTLE_SEC 在后台线程合并派发。"""
    payload = dict(data or {})
    with _cond:
        if _closing or _stop or _window is None:
            return
        slot = (str(topic), str(key or ''))
        cur = _pending.get(slot)
        if cur is None:
            _pending[slot] = {'topic': str(topic), 'data': payload, 'at': time.monotonic(), 'immediate': bool(immediate)}
        else:
            cur['data'] = _merge_payload(str(topic), cur['data'], payload)
            if immediate:
                cur['immediate'] = True
        _ensure_worker()
        _cond.notify_all()


def _dispatch_one(win, event_obj: dict) -> None:
    try:
        js = f'window.__mrEmit && window.__mrEmit({json.dumps(event_obj, ensure_ascii=False)})'
        win.evaluate_js(js)
    except Exception:
        # 窗口已关闭、页面未就绪或 evaluate_js 不可用时静默降级（原有轮询兜底）
        pass


def _loop() -> None:
    while True:
        batch = []
        win = None
        with _cond:
            if _stop:
                return
            if not _pending or _closing or _window is None:
                _cond.wait(timeout=1.0)
                continue
            now = time.monotonic()
            has_imm = any(v['immediate'] for v in _pending.values())
            if not has_imm:
                earliest = min(v['at'] for v in _pending.values())
                left = THROTTLE_SEC - (now - earliest)
                if left > 0:
                    _cond.wait(timeout=left)
                    continue
            if _closing or _window is None:
                _pending.clear()
                continue
            win = _window
            batch = [{'topic': v['topic'], 'data': v['data'], 'ts': time.time()} for v in _pending.values()]
            _pending.clear()
        for ev in batch:
            if _closing or _stop:
                break
            _dispatch_one(win, ev)
