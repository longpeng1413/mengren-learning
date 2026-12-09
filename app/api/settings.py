"""设置、账号登录、老师档案、导入导出、存储目录、缓存与日志接口。"""
import copy
import json
import os
import time
from pathlib import Path

from core import config, paths
from core.log import log


def do_settings(api, b):
    from core import asr, llm
    if b.get('settings'):
        config.update(b['settings'])
    s = config.load()
    return {'settings': config.public(s), 'provider_names': config.PROVIDER_NAMES, 'chat_providers': config.CHAT_PROVIDERS,
            'teachers': config.load_teachers(), 'default_template': llm.DEFAULT_TEMPLATE,
            'doubao_models': {k: {'name': v['name'], 'short': v['short'], 'note': v['note'], 'kind': v['kind']} for k, v in asr.DOUBAO_MODELS.items()},
            'doubao_order': list(asr.DOUBAO_ORDER),
            'ai_tasks': [{'id': k, 'name': n, 'slot': slot} for k, n, slot in config.AI_TASKS],
            'efforts': config.EFFORTS, 'effort_providers': list(config.EFFORT_PROVIDERS),
            'gemini_plan_a': copy.deepcopy(config.GEMINI_PLAN_A)}


def do_recent(api, b):
    return {'items': [r for r in config.load().get('recent', []) if os.path.isfile(r.get('path', ''))]}


def do_models(api, b):
    from core import llm
    name = b.get('provider')
    if name not in config.CHAT_PROVIDERS:
        raise ValueError('未知的服务')
    return {'models': llm.list_models(config.load(), name)}


def do_test(api, b):
    from core import asr, llm, youdao
    s = config.load()
    name = b.get('provider')
    if name not in s['providers']:
        raise ValueError('未知的服务')
    if b.get('kind') == 'chat':
        reply = llm.complete(s, name, [{'role': 'user', 'content': '只回复两个字：你好'}])
        return {'message': '连接正常：' + reply.strip()[:20]}
    if name == 'youdao':
        return {'message': '连接正常：Good morning → ' + youdao.translate_many(s, ['Good morning'])[0]}
    return {'message': asr.test_provider(s, name)}


def do_teacher_save(api, b):
    t = config.save_teacher(b.get('teacher') or {})
    return {'teacher': t, 'teachers': config.load_teachers()}


def do_teacher_delete(api, b):
    config.delete_teacher(b.get('id'))
    return {'teachers': config.load_teachers()}


def do_codex_login(api, b):
    from core import codex_auth
    return {'url': codex_auth.start()}


def do_codex_finish(api, b):
    from core import codex_auth
    return codex_auth.finish(b.get('url') or '')


def do_codex_logout(api, b):
    from core import codex_auth
    codex_auth.logout()
    return {}


def do_chatgpt_login(api, b):
    from core import chatgpt_auth
    return {'url': chatgpt_auth.start()}


def _switch_to_chatgpt():
    s = config.load()
    patch, n = {}, 0

    def swap(name):
        return name == 'codex' or (name and name != 'chatgpt' and not config.has_login(s, name))

    for slot in ('chat', 'correct', 'translate'):
        if swap(s.get(slot)):
            patch[slot] = 'chatgpt'
            n += 1
    tasks = copy.deepcopy(s['ai_tasks'])
    for t in tasks.values():
        if swap(t.get('provider')):
            if t['provider'] != 'codex':
                t['model'] = ''
            t['provider'] = 'chatgpt'
            n += 1
    tasks, _names = config.recommended_tasks(dict(s, ai_tasks=tasks, **patch))
    patch['ai_tasks'] = tasks
    if not s['providers']['chatgpt'].get('chat_model') and s['providers']['codex'].get('chat_model'):
        patch['providers'] = {'chatgpt': {'chat_model': s['providers']['codex']['chat_model']}}
    config.update(patch)
    return n


def do_chatgpt_finish(api, b):
    from core import chatgpt_auth
    r = chatgpt_auth.finish(b.get('url') or '')
    if r.get('status') == 'done':
        r['switched'] = _switch_to_chatgpt()
    return r


def do_chatgpt_logout(api, b):
    from core import chatgpt_auth
    chatgpt_auth.logout()
    return {}


def do_export_settings(api, b):
    import webview
    r = b.get('dest') or api._window.create_file_dialog(webview.FileDialog.SAVE, save_filename='猛人学习设置.json', file_types=('设置文件 (*.json)',))
    if not r:
        return {'path': None}
    dest = r if isinstance(r, str) else r[0]
    if not dest.lower().endswith('.json'):
        dest += '.json'
    s = config.load()
    s.pop('storage_dir', None)
    s.pop('recent', None)
    s['providers']['chatgpt'].update(oauth={}, host_id='')
    if not b.get('keys'):
        for p in s['providers'].values():
            for k in config.SECRETS:
                if k in p:
                    p[k] = ''
            if 'oauth' in p:
                p['oauth'] = {}
            for a in p.get('more_keys') or []:
                a['key'] = ''
    data = {'app': config.APP_NAME, 'kind': 'settings-export', 'version': api._version,
            'exported': time.strftime('%Y-%m-%d %H:%M:%S'), 'with_keys': bool(b.get('keys')),
            'settings': s, 'teachers': config.load_teachers()}
    if b.get('library'):
        data['library'] = config.load_library()
    Path(dest).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding='utf-8')
    log.info('导出设置到 %s（%s密钥）', dest, '含' if b.get('keys') else '不含')
    return {'path': dest}


def do_import_settings(api, b):
    import webview
    r = [b['path']] if b.get('path') else api._window.create_file_dialog(webview.FileDialog.OPEN, file_types=('设置文件 (*.json)', '所有文件 (*.*)'))
    if not r:
        return {'imported': False}
    try:
        data = json.loads(Path(r[0]).read_text(encoding='utf-8-sig'))
    except (OSError, ValueError):
        raise ValueError('读不出这个文件，请选择从猛人学习导出的设置文件')
    if not isinstance(data, dict) or data.get('app') not in (config.APP_NAME, config.OLD_APP_NAME) or not isinstance(data.get('settings'), dict):
        raise ValueError('这不是猛人学习导出的设置文件')
    cur = config.load()
    new = config.merge_dict(config.DEFAULTS, data['settings'])
    new['storage_dir'] = cur.get('storage_dir', '')
    new['recent'] = cur.get('recent', [])
    new['providers']['chatgpt']['oauth'] = cur['providers']['chatgpt'].get('oauth') or {}
    new['providers']['chatgpt']['host_id'] = cur['providers']['chatgpt'].get('host_id', '')
    for name, p in new['providers'].items():
        for k in list(config.SECRETS) + ['oauth']:
            if k in p and not p[k] and cur['providers'].get(name, {}).get(k):
                p[k] = cur['providers'][name][k]
        had = {a.get('id'): a.get('key') for a in cur['providers'].get(name, {}).get('more_keys') or [] if isinstance(a, dict)}
        for a in p.get('more_keys') or []:
            if isinstance(a, dict) and not a.get('key') and had.get(a.get('id')):
                a['key'] = had[a.get('id')]
    config.save(new)
    n_t = 0
    for t in data.get('teachers') or []:
        if isinstance(t, dict) and t.get('id'):
            config.save_teacher(t)
            n_t += 1
    n_f = 0
    if isinstance(data.get('library'), dict):
        lib = config.load_library()
        known = {os.path.normcase(f['path']) for f in lib['folders']}
        for f in data['library'].get('folders') or []:
            if isinstance(f, dict) and f.get('path') and os.path.normcase(f['path']) not in known:
                lib['folders'].append(f)
                n_f += 1
        for p in data['library'].get('files') or []:
            if p not in lib['files']:
                lib['files'].append(p)
        config.save_library(lib)
    log.info('从 %s 导入设置：%d 位老师，%d 个媒体库文件夹', r[0], n_t, n_f)
    return {'imported': True, 'teachers': n_t, 'folders': n_f, 'with_keys': bool(data.get('with_keys'))}


def do_set_storage(api, b):
    path = str(b.get('path') or '').strip()
    if b.get('pick'):
        import webview
        r = api._window.create_file_dialog(webview.FileDialog.FOLDER, directory=str(config.STORAGE_ROOT))
        if not r:
            return {'changed': False}
        path = r[0]
    if path:
        probe = Path(path) / config.CACHE_NAME
        try:
            probe.mkdir(parents=True, exist_ok=True)
            (probe / '.write-test').write_text('ok', encoding='utf-8')
            (probe / '.write-test').unlink()
        except OSError:
            raise ValueError('这个位置不能写入，请换一个文件夹')
    config.update({'storage_dir': path})
    log.info('缓存和日志位置改为：%s', path or '软件所在文件夹')
    return {'changed': True, 'root': path or str(config.default_storage_root())}


def do_cache_clear(api, b):
    from core import cache
    return {'freed': cache.cleanup(clear_all=True), **cache.info()}


def do_open_dir(api, b):
    target = {'log': paths.log_dir(), 'data': config.DATA_DIR, 'cache': config.CACHE_DIR}.get(b.get('which'), paths.log_dir())
    target.mkdir(parents=True, exist_ok=True)
    os.startfile(str(target))
    return {}


def do_about(api, b):
    from core import cache
    s = config.load()
    bundled, api._bundled = api._bundled, None
    return {'version': api._version, 'bundled': bool(bundled), 'log_dir': str(paths.log_dir()), 'data_dir': str(config.DATA_DIR),
            'cache_dir': str(config.CACHE_DIR), 'storage_root': str(config.STORAGE_ROOT),
            'storage_custom': s.get('storage_dir') or '', 'storage_default': str(config.default_storage_root()), **cache.info()}


def do_log(api, b):
    level = {'error': 40, 'warn': 30}.get(b.get('level'), 20)
    log.log(level, '[界面] %s', str(b.get('message') or '')[:4000])
    return {}
