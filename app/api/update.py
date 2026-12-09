"""软件内检查更新、下载与自动替换接口。"""
import sys
import threading
import time

from core import config


def do_check_update(api, b):
    from core import update
    current = update.test_version() or api._version
    if '--fake-ai' in sys.argv:
        r = {'current': current, 'latest': '99.0.0', 'newer': True, 'url': update.RELEASES + '/latest',
             'notes': '## 99.0.0\n\n- 测试用的更新说明', 'date': '2099-01-01', 'asset': {'name': 'fake.zip', 'size': 33 * 1048576}}
    else:
        if b.get('auto'):
            config.update({'update_checked': time.strftime('%Y-%m-%d')})
        r = update.fetch_latest(current, config.load().get('proxy') or None)
    api._update = r
    ok, why = (True, '') if '--fake-ai' in sys.argv else update.can_update()
    if r.get('newer') and not r.get('asset'):
        ok, why = False, '发布页上没有找到更新包，请去下载页手动下载'
    return {k: r.get(k) for k in ('current', 'latest', 'newer', 'url', 'notes', 'date')} | {
        'size': (r.get('asset') or {}).get('size') or 0, 'can_auto': ok, 'why': why}


def do_update_download(api, b):
    from core import jobs, update
    info = api._update
    if not (info and info.get('newer')):
        raise ValueError('请先检查更新')
    api._update_plan = None

    def run(job):
        if '--fake-ai' in sys.argv:
            for i in range(1, 6):
                if job.cancel.is_set():
                    raise update.UpdateError('已停止下载')
                job.report(i / 5 * 0.95, f'正在下载新版本 {i * 6.6:.1f} / 33.0 MB')
                time.sleep(0.2)
            api._update_plan = {'fake': True, 'version': info['latest']}
        else:
            api._update_plan = update.prepare(info, job, config.load().get('proxy') or None)
        return {'version': info['latest']}
    return {'job': jobs.start('update', run).id}


def do_update_cancel(api, b):
    from core import jobs
    job = jobs.get(b.get('id'))
    if job:
        job.cancel.set()
    return {}


def do_update_apply(api, b):
    from core import update
    plan = api._update_plan
    if not plan:
        raise ValueError('新版本还没下载好')
    if plan.get('fake'):
        return {'fake': True}
    update.launch(plan)
    if api._exit_for_update:
        threading.Timer(0.3, api._exit_for_update).start()
    return {}


def do_update_result(api, b):
    from core import update
    return {'result': update.last_result()}
