"""日志：软件所在文件夹\\日志（可随时删除）\\app.log（最多 4 个文件，每个 2MB）。
打包后的窗口程序没有控制台（sys.stdout/stderr 是 None），这里把它们也接到日志里，
否则 print 或打印错误堆栈时会再出错。程序崩溃时的堆栈写在 crash.log。"""
import faulthandler
import logging
import re
import sys
import threading
from logging.handlers import RotatingFileHandler

from . import paths

log = logging.getLogger('mengren')
_crash_file = None

_KNOWN_SECRETS = ()
_SECRET_LOCK = threading.Lock()
_mask_guard = threading.local()

_KEY_PATTERNS = (
    re.compile(r'sk-ant-[A-Za-z0-9_-]{12,}'),
    re.compile(r'sk-proj-[A-Za-z0-9_-]{12,}'),
    re.compile(r'sk-[A-Za-z0-9_-]{16,}'),
    re.compile(r'AIza[0-9A-Za-z_-]{20,}'),
    re.compile(r'(?i)(Bearer\s+)([A-Za-z0-9._\-]{20,})'),
    re.compile(r'(?i)((?:access_token|refresh_token|api_key|x-goog-api-key)\s*[:=]\s*["\']?)([A-Za-z0-9._\-]{12,})'),
)


def _mask_val(val: str) -> str:
    s = str(val or '')
    if len(s) > 8:
        return '••••' + s[-4:]
    return '••••' if s else ''


def invalidate_secret_cache() -> None:
    with _SECRET_LOCK:
        global _KNOWN_SECRETS
        _KNOWN_SECRETS = ()


def update_known_secrets(settings_obj) -> None:
    """由 config.load/save/update/set_oauth 主动同步推送内存脱敏集合（绝不在日志热路径读盘）。"""
    global _KNOWN_SECRETS
    if not isinstance(settings_obj, dict):
        return
    found = []
    try:
        for p in (settings_obj.get('providers') or {}).values():
            if not isinstance(p, dict):
                continue
            for k in ('key', 'access_token'):
                val = p.get(k)
                if isinstance(val, str) and len(val) >= 6:
                    found.append(val)
            for a in p.get('more_keys') or []:
                if isinstance(a, dict) and isinstance(a.get('key'), str) and len(a['key']) >= 6:
                    found.append(a['key'])
            oauth = p.get('oauth')
            if isinstance(oauth, dict):
                for ok in ('access', 'refresh', 'id_token'):
                    ov = oauth.get(ok)
                    if isinstance(ov, str) and len(ov) >= 8:
                        found.append(ov)
    except Exception:
        return
    vals = tuple(sorted(set(found), key=len, reverse=True))
    with _SECRET_LOCK:
        _KNOWN_SECRETS = vals


def _known_secrets() -> tuple:
    with _SECRET_LOCK:
        return _KNOWN_SECRETS


def mask_secrets(text: str, extra_secrets=()) -> str:
    """对文本中的已知配置密钥和常见 API Key/Token 模式打码脱敏（带线程重入守卫）。"""
    if not text:
        return text
    if getattr(_mask_guard, 'active', False):
        return str(text)
    _mask_guard.active = True
    try:
        s = str(text)
        secrets_list = list(extra_secrets or ()) + list(_known_secrets())
        for sec in secrets_list:
            if isinstance(sec, str) and len(sec) >= 6 and sec in s:
                s = s.replace(sec, _mask_val(sec))
        for pat in _KEY_PATTERNS:
            if pat.groups >= 2:
                s = pat.sub(lambda m: m.group(1) + _mask_val(m.group(2)), s)
            else:
                s = pat.sub(lambda m: _mask_val(m.group(0)), s)
        return s
    finally:
        _mask_guard.active = False


class SecretMaskFilter(logging.Filter):
    """日志过滤器：在记录进入 handler 前自动对消息和参数做密钥脱敏。"""

    def __init__(self, extra_secrets=()):
        super().__init__()
        self.extra_secrets = tuple(extra_secrets or ())

    def filter(self, record: logging.LogRecord) -> bool:
        if getattr(_mask_guard, 'active', False):
            return True
        try:
            msg = record.getMessage()
            masked = mask_secrets(msg, self.extra_secrets)
            if masked != msg:
                record.msg = masked
                record.args = ()
            record._mr_msg_masked = True
        except Exception:
            pass
        return True


class _MaskingFormatter(logging.Formatter):
    """确保包含 exc_info 堆栈在内的整条日志文本都被密钥脱敏（避免与 Filter 重复扫描）。"""

    def __init__(self, fmt=None, extra_secrets=()):
        super().__init__(fmt)
        self.extra_secrets = tuple(extra_secrets or ())

    def formatException(self, ei) -> str:
        return mask_secrets(super().formatException(ei), self.extra_secrets)

    def formatStack(self, stack_info) -> str:
        return mask_secrets(super().formatStack(stack_info), self.extra_secrets)

    def format(self, record: logging.LogRecord) -> str:
        if getattr(_mask_guard, 'active', False):
            return super().format(record)
        if getattr(record, '_mr_msg_masked', False):
            if record.exc_text:
                record.exc_text = mask_secrets(record.exc_text, self.extra_secrets)
            return super().format(record)
        return mask_secrets(super().format(record), self.extra_secrets)


class _ToLog:
    def __init__(self, level):
        self.level = level
        self._buf = ''
        self._lock = threading.Lock()

    def write(self, text):
        s = str(text)
        lines = []
        with self._lock:
            self._buf += s
            while '\n' in self._buf:
                line, self._buf = self._buf.split('\n', 1)
                if line.strip():
                    lines.append(line.rstrip())
        for line in lines:
            log.log(self.level, line)
        return len(s)

    def flush(self):
        with self._lock:
            rest = self._buf
            self._buf = ''
        if rest.strip():
            log.log(self.level, rest.rstrip())

    def isatty(self):
        return False


def setup(debug=False):
    global _crash_file
    ld = paths.log_dir()
    ld.mkdir(parents=True, exist_ok=True)
    handler = RotatingFileHandler(ld / 'app.log', maxBytes=2 * 1024 * 1024, backupCount=3, encoding='utf-8')
    handler.setFormatter(_MaskingFormatter('%(asctime)s %(levelname)-5s [%(threadName)s] %(message)s'))
    handler.addFilter(SecretMaskFilter())
    root = logging.getLogger()
    root.handlers[:] = [handler]
    root.setLevel(logging.DEBUG if debug else logging.INFO)
    for noisy in ('urllib3', 'httpx', 'httpcore', 'anthropic', 'websocket', 'pywebview'):
        logging.getLogger(noisy).setLevel(logging.WARNING)
    if sys.stdout is None or getattr(sys, 'frozen', False):
        sys.stdout = _ToLog(logging.INFO)
    if sys.stderr is None or getattr(sys, 'frozen', False):
        sys.stderr = _ToLog(logging.ERROR)
    try:
        crash = ld / 'crash.log'
        # 在 faulthandler 打开 crash.log 之前截断，避免运行中与 faulthandler 句柄冲突
        if crash.exists() and crash.stat().st_size > 1024 ** 2:
            crash.write_bytes(crash.read_bytes()[-512 * 1024:])
        _crash_file = open(crash, 'a', encoding='utf-8')
        faulthandler.enable(_crash_file, all_threads=True)
    except OSError:
        pass

    def excepthook(exc_type, exc, tb):
        log.critical('未处理的错误', exc_info=(exc_type, exc, tb))
    sys.excepthook = excepthook
    threading.excepthook = lambda a: log.critical('线程 %s 出错', a.thread.name if a.thread else '?',
                                                  exc_info=(a.exc_type, a.exc_value, a.exc_traceback))
    return log


def dump_threads(reason=''):
    """把所有线程当前在做什么写进日志，用来查卡死。"""
    import traceback
    frames = sys._current_frames()
    lines = [f'==== 线程快照 {reason} ====']
    for t in threading.enumerate():
        f = frames.get(t.ident)
        if f:
            lines.append(f'--- {t.name}')
            lines.extend(x.rstrip() for x in traceback.format_stack(f))
    log.warning('\n'.join(lines))
