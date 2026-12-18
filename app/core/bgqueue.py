"""后台整理队列（2026-10-17，用户要求「一键整理时能切到别的课继续校对」）。

界面上点「一键整理」（或在媒体库右键「排进后台整理」）后交给这里，一节一节地整理；用户可以照常打开别的课听课、校对。
整理规则还是 workflow.process（和命令行同一套）：每一步直接写进那节课的字幕文件，「正在整理」标记和保存冲突的提醒都是现成的。
一次只整理一节：不同时打满 AI 和豆包（额度、并发都有限）。

支持队列持久化到 DATA_DIR/bgqueue.json：
- 软件重启后自动加载未完成队列，但默认进入暂停态（paused=True），绝不在重启后自动偷跑 API 额度；
- 用户可通过 bg_resume / bg_pause 控制续跑或暂停。
"""
import os
import threading
import time
import uuid
from pathlib import Path

from . import events, paths, store, workflow
from .log import log

KEEP_FINISHED = 20  # 做完的最多留几条给界面看

_lock = threading.RLock()
_cond = threading.Condition(_lock)
_items = []
_thread = None
_paused = False
_manual_pause = False
_loaded_path = None

_QUEUE_STORE = store.JsonStore(
    lambda: paths.data_dir() / 'bgqueue.json',
    dict,
    backup=False,
    indent=1,
    lock_dir=lambda: paths.locks_dir(),
)


def _key(path):
    return os.path.normcase(os.path.abspath(str(path)))


def _serialize_item(it: dict) -> dict:
    return {
        'id': it['id'],
        'path': it['path'],
        'title': it['title'],
        'steps': list(it['steps']) if it.get('steps') else None,
        'redo': list(it.get('redo') or ()),
        'lang': it.get('lang'),
        'provider': it.get('provider'),
        'options': dict(it.get('options') or {}),
        'batch': it.get('batch'),
        'status': 'waiting',
        'progress': float(it.get('progress') or 0.0),
        'message': '已恢复队列（暂停中，点击继续整理）',
        'added': float(it.get('added') or time.time()),
    }


def _persist_unlocked() -> None:
    """将未完成的排队/运行条目持久化到 bgqueue.json。"""
    active = [_serialize_item(x) for x in _items if x['status'] in ('waiting', 'running')]
    try:
        if not active:
            p = paths.data_dir() / 'bgqueue.json'
            if p.exists():
                _QUEUE_STORE.write({'items': []})
        else:
            _QUEUE_STORE.write({'items': active})
    except Exception:
        log.warning('保存后台整理队列失败', exc_info=True)


def _load_from_disk_unlocked() -> None:
    global _paused, _manual_pause, _loaded_path
    p_str = os.path.normcase(os.path.abspath(str(paths.data_dir() / 'bgqueue.json')))
    _loaded_path = p_str
    for x in _items:
        if x.get('status') in ('waiting', 'running') and x.get('cancel') is not None:
            x['cancel'].set()
    _items.clear()
    _paused = False
    _manual_pause = False
    try:
        raw = _QUEUE_STORE.read()
    except Exception:
        log.warning('读取后台整理队列失败，跳过恢复', exc_info=True)
        return
    saved = raw.get('items') if isinstance(raw, dict) else None
    if not isinstance(saved, list) or not saved:
        return
    restored = []
    for row in saved:
        if not isinstance(row, dict) or not row.get('path'):
            continue
        restored.append({
            'id': str(row.get('id') or uuid.uuid4().hex[:10]),
            'path': str(row['path']),
            'title': str(row.get('title') or Path(row['path']).stem),
            'steps': list(row['steps']) if row.get('steps') else None,
            'redo': list(row.get('redo') or ()),
            'lang': row.get('lang'),
            'provider': row.get('provider'),
            'options': dict(row.get('options') or {}),
            'batch': row.get('batch'),
            'status': 'waiting',
            'progress': 0.0,
            'message': str(row.get('message') or '已恢复队列（暂停中）'),
            'task': None,
            'error': '',
            'added': float(row.get('added') or time.time()),
            'finished': None,
            'cancel': threading.Event(),
        })
    if restored:
        _items.extend(restored)
        _paused = True  # 重启恢复默认暂停，绝不偷跑 API 额度
        log.info('恢复未完成的后台整理队列：%d 节（默认暂停，等待继续）', len(restored))


def _ensure_loaded() -> None:
    p_str = os.path.normcase(os.path.abspath(str(paths.data_dir() / 'bgqueue.json')))
    if _loaded_path != p_str:
        _load_from_disk_unlocked()


def reload_from_disk() -> None:
    """强制从磁盘重新加载队列（用于重启恢复与测试）。"""
    with _cond:
        _load_from_disk_unlocked()
        _cond.notify_all()


def _emit_changed(immediate: bool = False) -> None:
    events.emit('bgqueue.changed', {'items': items(), 'paused': is_paused()}, key='bgqueue', immediate=immediate)


def is_paused() -> bool:
    with _cond:
        _ensure_loaded()
        return bool(_paused)


def pause() -> bool:
    global _paused, _manual_pause
    with _cond:
        _ensure_loaded()
        was = _paused
        _paused = True
        _manual_pause = True
        _cond.notify_all()
    _emit_changed(immediate=True)
    return not was


def resume() -> bool:
    global _paused, _manual_pause
    with _cond:
        _ensure_loaded()
        was = _paused
        _paused = False
        _manual_pause = False
        if any(x['status'] == 'waiting' for x in _items):
            _ensure_worker()
        _cond.notify_all()
    _emit_changed(immediate=True)
    return was


def _reset_pause_if_empty_unlocked() -> None:
    global _paused, _manual_pause
    if not any(x['status'] in ('waiting', 'running') for x in _items):
        _paused = False
        _manual_pause = False


def add(path, steps=None, redo=(), lang=None, provider=None, options=None, batch=None, resume=None):
    """排进队列。steps=None：按一键整理默认的步骤，只做还没做完的（和命令行一样）。返回这一条。"""
    global _paused, _manual_pause
    with _cond:
        _ensure_loaded()
        if queued(path, locked=True):
            raise ValueError('这节课已经在后台整理了')
        had_active = any(x['status'] in ('waiting', 'running') for x in _items)
        if resume is True or (resume is None and _paused and not _manual_pause and not had_active):
            _paused = False
            _manual_pause = False
        it = {'id': uuid.uuid4().hex[:10], 'path': str(path), 'title': Path(path).stem, 'steps': list(steps) if steps else None,
              'redo': list(redo or ()), 'lang': lang, 'provider': provider, 'options': dict(options or {}), 'batch': batch,
              'status': 'waiting', 'progress': 0.0, 'message': '排队中', 'task': None, 'error': '',
              'added': time.time(), 'finished': None, 'cancel': threading.Event()}
        _items.append(it)
        _trim()
        _persist_unlocked()
        if not _paused:
            _ensure_worker()
        _cond.notify_all()
        pub = _public(it)
    _emit_changed(immediate=True)
    return pub


def add_many(specs: list, resume=None) -> list:
    """批量排进队列：仅落盘一次、广播一次，避免几百节课循环入队造成 fsync 与事件风暴。"""
    global _paused, _manual_pause
    added = []
    with _cond:
        _ensure_loaded()
        had_active = any(x['status'] in ('waiting', 'running') for x in _items)
        for sp in specs or ():
            if not isinstance(sp, dict) or not sp.get('path'):
                continue
            path = sp['path']
            if queued(path, locked=True):
                continue
            steps = sp.get('steps')
            it = {
                'id': uuid.uuid4().hex[:10],
                'path': str(path),
                'title': Path(path).stem,
                'steps': list(steps) if steps else None,
                'redo': list(sp.get('redo') or ()),
                'lang': sp.get('lang'),
                'provider': sp.get('provider'),
                'options': dict(sp.get('options') or {}),
                'batch': sp.get('batch'),
                'status': 'waiting',
                'progress': 0.0,
                'message': '排队中',
                'task': None,
                'error': '',
                'added': time.time(),
                'finished': None,
                'cancel': threading.Event(),
            }
            _items.append(it)
            added.append(_public(it))
        if added:
            if resume is True or (resume is None and _paused and not _manual_pause and not had_active):
                _paused = False
                _manual_pause = False
            _trim()
            _persist_unlocked()
            if not _paused:
                _ensure_worker()
            _cond.notify_all()
    if added:
        _emit_changed(immediate=True)
    return added


def queued(path, locked=False):
    """这节课已经排着或正在整理"""
    if not locked:
        with _cond:
            _ensure_loaded()
            return queued(path, True)
    return any(_key(x['path']) == _key(path) and x['status'] in ('waiting', 'running') for x in _items)


def _trim():
    done = [x for x in _items if x['status'] not in ('waiting', 'running')]
    for x in done[:max(0, len(done) - KEEP_FINISHED)]:
        _items.remove(x)


def _ensure_worker():
    global _thread
    with _cond:
        if _thread is None or not _thread.is_alive():
            _thread = threading.Thread(target=_loop, daemon=True, name='bg-organize')
            _thread.start()


def _loop():
    while True:
        with _cond:
            _ensure_loaded()
            if _paused:
                _cond.wait(timeout=5)
                continue
            it = next((x for x in _items if x['status'] == 'waiting'), None)
            if not it:
                _cond.wait(timeout=5)
                continue
            it['status'], it['message'] = 'running', '开始整理…'
        _emit_changed(immediate=True)
        _run(it)


def _new_live() -> dict:
    return {'seq': 0, 'cues': [], 'cues_active': False, 'summary': '', 'summary_active': False}


def _run(it):
    def report(d):
        with _cond:
            it['progress'] = float(d.get('progress') or 0)
            it['message'] = d.get('message') or it['message']
        _emit_changed(immediate=False)

    def on_items(items):
        raw_items = list(items or ())
        if not raw_items:
            return
        wrapped = []
        with _cond:
            live = it.setdefault('_live', _new_live())
            for x in raw_items:
                live['seq'] += 1
                wrapped.append({'seq': live['seq'], 'item': x})
                if isinstance(x, str):
                    live['summary_active'] = True
                    live['summary'] += x
                elif isinstance(x, dict):
                    kind = x.get('kind')
                    if kind == 'text' and isinstance(x.get('text'), str):
                        live['summary_active'] = True
                        live['summary'] += x['text']
                    elif kind == 'reset':
                        live['cues'].clear()
                        live['cues_active'] = True
                    elif kind == 'cue':
                        live['cues'].append({'start': x['start'], 'end': x['end'], 'text': x['text'], 'tr': ''})
                        live['cues_active'] = True
                    elif kind == 'stage_saved':
                        if x.get('stage') == 'transcribe':
                            live['cues'].clear()
                            live['cues_active'] = False
                        elif x.get('stage') == 'summary':
                            live['summary'] = ''
                            live['summary_active'] = False
            item_id, item_path = it['id'], it['path']
        events.emit('bg.items', {'id': item_id, 'path': item_path, 'items': wrapped}, key=item_id)

    try:
        with _cond:
            path, steps, redo = it['path'], list(it['steps']) if it['steps'] else None, list(it['redo'])
            lang, provider, options, cancel_ev = it['lang'], it['provider'], dict(it['options']), it['cancel']
            it['_live'] = _new_live()
        t = workflow.process(path, steps=steps, redo=redo, lang=lang, provider=provider,
                             caller='gui', check_library=False, cancel=cancel_ev,
                             on_progress=report, on_items=on_items, local_priority=0, **options)
        b = workflow.brief(t)
        status = {'completed': 'done', 'cancelled': 'cancelled'}.get(t.get('status'), 'failed')
        err = ''
        if status == 'failed':
            err = (b.get('message') or '没有完成') + (f'（{b["stage"]}）' if b.get('stage') else '')
        with _cond:
            it['task'] = b
            it['status'] = status
            if err:
                it['error'] = err
            if status == 'failed' and b.get('error_code') == 'quota' and it.get('batch'):
                it['batch_stopped'] = _stop_batch(it['batch'])
    except Exception as e:  # noqa: BLE001  兜底：一节出错不影响后面排着的
        log.exception('后台整理 %s 出错', it['path'])
        with _cond:
            it['status'], it['error'] = 'failed', str(e)
    with _cond:
        it.pop('_live', None)
        it['progress'], it['finished'] = 1.0, time.time()
        it['message'] = {'done': '整理完了', 'cancelled': '已停止'}.get(it['status'], '没有完成')
        _trim()
        _reset_pause_if_empty_unlocked()
        _persist_unlocked()
        _cond.notify_all()
    _emit_changed(immediate=True)


def _stop_batch(batch):
    """额度用完：同一批剩下排着的都不整理了。返回停了几条。"""
    n = 0
    with _cond:
        for x in _items:
            if x.get('batch') == batch and x['status'] == 'waiting':
                x['status'], x['message'], x['finished'] = 'cancelled', '额度用完，这一批停下了', time.time()
                n += 1
    if n:
        log.info('后台整理：额度用完，同一批剩下的 %s 节停下了', n)
    return n


def _public(it):
    return {k: v for k, v in it.items() if k != 'cancel' and not k.startswith('_')}


def live_snapshot(path):
    """返回指定课程在后台队列中的实时识别/重点流快照；没有在跑或未产生实时流时返回 None。"""
    if not path:
        return None
    want = _key(path)
    with _cond:
        _ensure_loaded()
        for x in _items:
            if x['status'] == 'running' and _key(x['path']) == want:
                live = x.get('_live')
                if not live or (not live.get('cues_active') and not live.get('summary_active')):
                    return None
                return {
                    'id': x['id'],
                    'path': x['path'],
                    'seq': int(live.get('seq') or 0),
                    'cues_active': bool(live.get('cues_active')),
                    'cues': list(live.get('cues') or ()),
                    'summary_active': bool(live.get('summary_active')),
                    'summary': str(live.get('summary') or ''),
                }
    return None


def items():
    """给界面看的队列：排队中、正在整理、最近做完的。"""
    with _cond:
        _ensure_loaded()
        return [_public(x) for x in _items]


def cancel(item_id=None):
    """停下一条（排队中的直接去掉，正在整理的做完手上这一步就停，已经做完的步骤保留）；不给 id 就全部停。返回停了几条。"""
    n = 0
    with _cond:
        _ensure_loaded()
        for x in _items:
            if (item_id is None or x['id'] == item_id) and x['status'] in ('waiting', 'running'):
                if x['status'] == 'waiting':
                    x['status'], x['message'], x['finished'] = 'cancelled', '已取消', time.time()
                x['cancel'].set()
                n += 1
        if n:
            _trim()
            _reset_pause_if_empty_unlocked()
            _persist_unlocked()
            _cond.notify_all()
    if n:
        _emit_changed(immediate=True)
    return n


def clear_finished():
    with _cond:
        _ensure_loaded()
        _items[:] = [x for x in _items if x['status'] in ('waiting', 'running')]
        _reset_pause_if_empty_unlocked()
    _emit_changed(immediate=True)


def busy():
    with _cond:
        _ensure_loaded()
        return any(x['status'] in ('waiting', 'running') for x in _items)
