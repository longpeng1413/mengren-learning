"""后台整理队列接口（含暂停 / 续跑）。"""
import os
import uuid

from core.log import log


def _step_args(b, need_steps=True):
    from api.media import step_args
    return step_args(b, need_steps=need_steps)


def _rule_job(rule):
    opts = {'allow_no_teacher': True}
    opts.update({k: rule[k] for k in ('doubao_model', 'doubao_account', 'asr_model') if rule.get(k)})
    return (rule.get('provider') or None), opts


def _bg_state(extra=None):
    from core import bgqueue
    out = {'items': bgqueue.items(), 'paused': bgqueue.is_paused()}
    if extra:
        out.update(extra)
    return out


def do_bg_add(api, b):
    from core import bgqueue, library, workflow
    path, steps, redo, more = _step_args(b, need_steps=False)
    rule = None if steps else library.folder_rule(path)
    if rule and workflow.kind_of(path) != 'book':
        provider, opts = _rule_job(rule)
        it = bgqueue.add(path, rule['steps'], (), rule['lang'], provider, opts, resume=b.get('resume'))
    else:
        it = bgqueue.add(path, steps or None, redo if steps else (), b.get('lang'), b.get('provider'), more, resume=b.get('resume'))
    return _bg_state({'item': it})


def do_folder_rule(api, b):
    from core import library, workflow
    folder = os.path.abspath(str(b.get('path') or ''))
    files = library.scan(folder)
    books = sum(1 for p in files if workflow.kind_of(p) == 'book')
    return dict(library.folder_settings(folder), lessons=len(files) - books, books=books)


def do_bg_add_folder(api, b):
    from core import bgqueue, library, workflow
    folder = os.path.abspath(str(b.get('path') or ''))
    if not os.path.isdir(folder):
        raise ValueError('找不到这个文件夹：' + folder)
    steps = [str(x) for x in b.get('steps') or []]
    bad = [x for x in steps if x not in workflow.VIDEO_STAGES]
    if bad or not steps:
        raise ValueError('不认识的步骤：' + '、'.join(bad) if bad else '没有勾选要做的步骤')
    rule = {'steps': steps, 'lang': 'en' if b.get('lang') == 'en' else 'zh',
            'provider': str(b.get('provider') or ''), 'asr_model': str(b.get('asr_model') or ''),
            'doubao_model': str(b.get('doubao_model') or ''), 'doubao_account': str(b.get('doubao_account') or '')}
    changes = {'rule': rule, 'no_summary': 'summary' not in steps}
    if 'teacher' in b and (b.get('teacher') or '') != library.folder_settings(folder)['teacher']:
        changes['teacher'] = b.get('teacher') or ''
    if 'asr' in b and b.get('asr') in ('', 'local', 'doubao', 'gemini', 'openai', 'siliconflow'):
        changes['asr'] = b.get('asr') or ''
    if 'asr_model' in b:
        changes['asr_model'] = str(b.get('asr_model') or '')
    library.set_folder(folder, **changes)
    provider, opts = _rule_job(rule)
    facts_opts = dict(opts, lang=rule['lang'])
    batch = uuid.uuid4().hex[:10]
    n = {'added': 0, 'done': 0, 'busy': 0, 'books': 0, 'errors': 0}

    # 预先准备一次扫描环境与 SQLite 索引缓存，避免几百节课 N+1 读盘
    scan_env = library.prepare_scan_env()
    idx_map = {}
    try:
        from core import index as idx_mod
        idx_map = idx_mod.load_all_media()
    except Exception:
        idx_map = {}

    to_add = []
    for path in library.scan(folder):
        if workflow.kind_of(path) == 'book':
            n['books'] += 1
        elif bgqueue.queued(path):
            n['busy'] += 1
        else:
            try:
                cached_doc = library.cached_wf_doc(path, idx_map)
                todo = workflow.todo_for(path, steps, facts_opts, env=scan_env, doc=cached_doc)
                if todo:
                    to_add.append({
                        'path': path, 'steps': steps, 'redo': (),
                        'lang': rule['lang'], 'provider': provider, 'options': opts, 'batch': batch,
                    })
                else:
                    n['done'] += 1
            except Exception:  # noqa: BLE001
                log.exception('整个文件夹排队：%s', path)
                n['errors'] += 1
                continue
    if to_add:
        added = bgqueue.add_many(to_add, resume=b.get('resume'))
        n['added'] = len(added)
        n['busy'] += len(to_add) - len(added)
    log.info('整个文件夹排进后台整理：%s %s', folder, n)
    return _bg_state(n)


def do_bg_list(api, b):
    return _bg_state()


def do_bg_cancel(api, b):
    from core import bgqueue
    return _bg_state({'stopped': bgqueue.cancel(b.get('id') or None)})


def do_bg_clear(api, b):
    from core import bgqueue
    bgqueue.clear_finished()
    return _bg_state()


def do_bg_pause(api, b):
    from core import bgqueue
    bgqueue.pause()
    return _bg_state()


def do_bg_resume(api, b):
    from core import bgqueue
    bgqueue.resume()
    return _bg_state()


def do_bg_live(api, b):
    from core import bgqueue
    p = str(b.get('path') or '').strip()
    return {'live': bgqueue.live_snapshot(p) if p else None}
