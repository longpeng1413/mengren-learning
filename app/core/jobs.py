"""后台任务（识别、翻译、格式转换），界面轮询进度（同时通过 events.py 节流推送）。"""
import threading
import time
import uuid

from . import events
from .log import log

JOB_TTL = 600.0         # 已完成任务保留 10 分钟后自动回收
JOB_MAX_FINISHED = 100  # 最多保留多少个已完成任务
POLL_GRACE = 30.0       # 刚被前端轮询过的终态任务保留宽限时间，避免轮询途中误删


class Job:
    def __init__(self, kind):
        now = time.monotonic()
        self.id = uuid.uuid4().hex[:12]
        self.kind = kind
        self.status = 'running'
        self.progress = 0.0
        self.message = ''
        self.error = None
        self.items = []      # 陆续产出的结果（字幕段、译文）
        self.result = None
        self.extra = None
        self.cancel = threading.Event()
        self.lock = threading.Lock()
        self.created_at = now
        self.finished_at = None
        self.last_polled_at = now

    def report(self, fraction, message=None, extra=None):
        with self.lock:
            self.progress = max(self.progress, min(1.0, float(fraction)))
            if message:
                self.message = message
            if extra is not None:
                self.extra = extra
            payload = {
                'id': self.id,
                'kind': self.kind,
                'status': self.status,
                'progress': round(self.progress, 4),
                'message': self.message,
            }
        events.emit('job.progress', payload, key=self.id)

    def push(self, items):
        items = list(items or ())
        if not items:
            return
        with self.lock:
            self.items.extend(items)
            total = len(self.items)
        events.emit('job.items', {'id': self.id, 'kind': self.kind, 'items': items, 'total': total}, key=self.id)

    def snapshot(self, since=0):
        with self.lock:
            self.last_polled_at = time.monotonic()
            return {'id': self.id, 'kind': self.kind, 'status': self.status, 'progress': round(self.progress, 4),
                    'message': self.message, 'error': self.error, 'items': self.items[since:], 'total': len(self.items),
                    'result': self.result if self.status == 'done' else None, 'extra': self.extra}


_jobs = {}
_lock = threading.Lock()


def prune(ttl=JOB_TTL, max_finished=JOB_MAX_FINISHED, poll_grace=POLL_GRACE) -> int:
    """清理已完成且超过 TTL 或超出上限的旧任务，防止长驻托盘内存泄漏。"""
    now = time.monotonic()
    removed = 0
    with _lock:
        finished = []
        for jid, j in list(_jobs.items()):
            with j.lock:
                if j.status == 'running' or j.finished_at is None:
                    continue
                fin_at = j.finished_at
                polled_at = j.last_polled_at
            if now - max(polled_at, fin_at) < poll_grace:
                continue
            if now - fin_at >= ttl:
                _jobs.pop(jid, None)
                removed += 1
            else:
                finished.append((fin_at, jid))
        if len(finished) > max_finished:
            finished.sort()
            for _, jid in finished[:-max_finished]:
                _jobs.pop(jid, None)
                removed += 1
    return removed


def start(kind, fn):
    prune()
    job = Job(kind)
    with _lock:
        _jobs[job.id] = job

    def run():
        t0 = time.time()
        log.info('任务开始：%s %s', kind, job.id)
        try:
            result = fn(job)
            with job.lock:
                if job.cancel.is_set():
                    job.status = 'cancelled'
                else:
                    job.result = result
                    job.progress = 1.0
                    job.status = 'done'
                job.finished_at = time.monotonic()
                snap = {'id': job.id, 'kind': job.kind, 'status': job.status, 'progress': round(job.progress, 4),
                        'message': job.message, 'error': job.error, 'total': len(job.items)}
        except Exception as e:  # 把错误原样告诉界面
            with job.lock:
                if job.cancel.is_set():
                    job.status = 'cancelled'
                else:
                    job.status = 'error'
                    job.error = str(e) or e.__class__.__name__
                job.finished_at = time.monotonic()
                snap = {'id': job.id, 'kind': job.kind, 'status': job.status, 'progress': round(job.progress, 4),
                        'message': job.message, 'error': job.error, 'total': len(job.items)}
            if job.status == 'error':
                log.exception('任务出错：%s %s', kind, job.id)
        events.emit('job.status', snap, key=job.id, immediate=True)
        log.info('任务结束：%s %s %s，用时 %.1f 秒', kind, job.id, job.status, time.time() - t0)
        prune()
    threading.Thread(target=run, daemon=True, name=f'job-{kind}').start()
    return job


def get(job_id):
    with _lock:
        j = _jobs.get(job_id)
    if j is not None:
        with j.lock:
            j.last_polled_at = time.monotonic()
    return j
