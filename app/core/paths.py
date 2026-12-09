"""统一动态路径容器与 Windows 转存（虚拟化）探测。

解决测试或 CLI 动态改写 APPDATA / LOCALAPPDATA / DATA_DIR 时静态常量分离的隐患，
并合并 appdata.py 与 cli.py 重复的转存探测逻辑。
"""
import json
import os
import shutil
import sys
import threading
import uuid
from pathlib import Path

APP_NAME = '猛人学习'
OLD_APP_NAME = '猛人字幕'
CACHE_NAME = '缓存（可随时删除）'
LOG_NAME = '日志（可随时删除）'

# 轻量扩展名常量，供 library.py 等按需使用，避免顶层导入重型 book.py
BOOK_LIB_EXT = {'.pdf', '.docx', '.doc', '.epub', '.mobi', '.azw3', '.azw', '.pptx', '.ppt'}
BOOK_DOC_EXT = BOOK_LIB_EXT | {'.txt', '.md'}

_overrides = {}
_root_lock = threading.Lock()
_cached_storage_root = None


def format_ts(sec) -> str:
    """将秒数格式化为 mm:ss 或 h:mm:ss（轻量公共函数，避免 doc.py 顶层导入 llm.py）。"""
    sec = int(max(0, sec))
    h, m, s = sec // 3600, sec % 3600 // 60, sec % 60
    return f'{h}:{m:02d}:{s:02d}' if h else f'{m:02d}:{s:02d}'


def unc_of(path) -> str:
    r"""C:\Users\x\AppData\Roaming -> \\localhost\C$\Users\x\AppData\Roaming"""
    p = str(path or '')
    if os.name == 'nt' and len(p) >= 2 and p[1] == ':' and p[0].isalpha():
        return '\\\\localhost\\' + p[0].upper() + '$' + p[2:]
    return p


def packages_dir() -> Path:
    return Path(os.environ.get('LOCALAPPDATA') or Path.home()) / 'Packages'


def virtual_dirs(app_name: str = APP_NAME) -> list:
    """Packages 下面所有转存的数据文件夹。"""
    base = packages_dir()
    if not base.is_dir():
        return []
    try:
        return [p for p in base.glob(f'*/LocalCache/Roaming/{app_name}') if p.is_dir()]
    except OSError:
        return []


def is_virtualized(target_dir=None, prefix: str = '.转存探测', app_name: str = APP_NAME) -> bool:
    """探测当前进程写 target_dir（默认 DATA_DIR）是否会被 Windows 转存到 Packages 私有目录。"""
    if os.name != 'nt' or not packages_dir().is_dir():
        return False
    d = Path(target_dir) if target_dir is not None else data_dir()
    probe = d / f'{prefix}-{os.getpid()}'
    try:
        d.mkdir(parents=True, exist_ok=True)
        probe.write_text('1', encoding='utf-8')
    except OSError:
        return False
    try:
        return any((v / probe.name).exists() for v in virtual_dirs(app_name))
    finally:
        probe.unlink(missing_ok=True)


def use_real_appdata(app_name: str = APP_NAME):
    r"""被打包应用（如 Claude 桌面版）启动时，写 %APPDATA% 可能被 Windows 转存。
    检测到转存时改用 \\localhost\C$\… 访问真实位置并刷新路径。
    返回：None（没被转存）/ 改用的路径 / 'unreachable'（访问不到真实位置）。"""
    if os.name != 'nt':
        return None
    appdata = os.environ.get('APPDATA') or ''
    if not appdata or appdata.startswith('\\\\') or not packages_dir().is_dir():
        return None
    if not is_virtualized(Path(appdata) / app_name, prefix='.转存探测-cli', app_name=app_name):
        return None
    real = unc_of(appdata)
    if not Path(real).is_dir():
        return 'unreachable'
    os.environ['APPDATA'] = real
    refresh()
    return real


def app_dir() -> Path:
    """软件所在文件夹（打包后是 exe 所在文件夹，开发时是项目文件夹）。"""
    if getattr(sys, 'frozen', False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parents[2]


def resource_dir() -> Path:
    """打包成 exe 后，web 等资源在 PyInstaller 的解包目录里。"""
    base = getattr(sys, '_MEIPASS', None)
    return Path(base) if base else Path(__file__).resolve().parent.parent


def default_storage_root() -> Path:
    return app_dir()


def _appdata_base() -> Path:
    return Path(os.environ.get('APPDATA') or Path.home())


def _config_mod():
    return sys.modules.get('core.config') or sys.modules.get('app.core.config')


def data_dir() -> Path:
    if 'data_dir' in _overrides:
        return Path(_overrides['data_dir'])
    cfg = _config_mod()
    if cfg is not None and getattr(cfg, '_DATA_DIR_INITIAL', None) is not None:
        cur = getattr(cfg, 'DATA_DIR', None)
        if cur is not None and Path(cur) != cfg._DATA_DIR_INITIAL:
            return Path(cur)
    return _appdata_base() / APP_NAME


def old_data_dir() -> Path:
    return _appdata_base() / OLD_APP_NAME


def migrate_data_dir() -> None:
    """改名后第一次启动：把旧名字下的设置、老师档案、媒体库、播放进度整个搬过来。"""
    d = data_dir()
    old = old_data_dir()
    if d.exists() or not old.is_dir():
        return
    try:
        os.replace(old, d)
    except OSError:
        try:
            shutil.copytree(old, d)
        except OSError:
            pass


def settings_file() -> Path:
    return data_dir() / 'settings.json'


def positions_file() -> Path:
    return data_dir() / 'positions.json'


def teachers_file() -> Path:
    return data_dir() / 'teachers.json'


def library_file() -> Path:
    return data_dir() / 'library.json'


def snapshot_dir() -> Path:
    return data_dir() / 'backups' / '数据'


def locks_dir() -> Path:
    return data_dir() / 'locks'


def tasks_dir() -> Path:
    return data_dir() / 'tasks'


def mentors_dir() -> Path:
    return data_dir() / 'mentors'


def round_dir() -> Path:
    return data_dir() / 'roundtables'


def topic_dir() -> Path:
    return data_dir() / 'topics'


def _writable(d: Path) -> bool:
    probe = None
    try:
        d.mkdir(parents=True, exist_ok=True)
        probe = d / f'.write-test-{os.getpid()}-{uuid.uuid4().hex[:8]}'
        probe.write_text('ok', encoding='utf-8')
        return True
    except OSError:
        return False
    finally:
        if probe is not None:
            try:
                probe.unlink(missing_ok=True)
            except OSError:
                pass


def storage_root() -> Path:
    global _cached_storage_root
    if 'storage_root' in _overrides:
        return Path(_overrides['storage_root'])
    with _root_lock:
        if _cached_storage_root is not None:
            return _cached_storage_root
        try:
            custom = (json.loads(settings_file().read_text(encoding='utf-8')) or {}).get('storage_dir')
        except (OSError, ValueError, AttributeError):
            custom = None
        chosen = None
        for root in ([Path(custom)] if custom else []) + [default_storage_root()]:
            if _writable(root / CACHE_NAME):
                chosen = root
                break
        if chosen is None:
            chosen = Path(os.environ.get('LOCALAPPDATA') or Path.home()) / APP_NAME
        _cached_storage_root = chosen
        return chosen


def cache_dir() -> Path:
    if 'cache_dir' in _overrides:
        return Path(_overrides['cache_dir'])
    cfg = _config_mod()
    if cfg is not None and getattr(cfg, '_CACHE_DIR_INITIAL', None) is not None:
        cur = getattr(cfg, 'CACHE_DIR', None)
        if cur is not None and Path(cur) != cfg._CACHE_DIR_INITIAL:
            return Path(cur)
    return storage_root() / CACHE_NAME


def log_dir() -> Path:
    if 'log_dir' in _overrides:
        return Path(_overrides['log_dir'])
    cfg = _config_mod()
    if cfg is not None and getattr(cfg, '_LOG_DIR_INITIAL', None) is not None:
        cur = getattr(cfg, 'LOG_DIR', None)
        if cur is not None and Path(cur) != cfg._LOG_DIR_INITIAL:
            return Path(cur)
    return storage_root() / LOG_NAME


def ocr_dir() -> Path:
    return cache_dir() / 'ocr'


def old_cache_dir() -> Path:
    return Path(os.environ.get('LOCALAPPDATA') or Path.home()) / OLD_APP_NAME / 'cache'


def old_log_dir() -> Path:
    return data_dir() / 'logs'


def old_webview_dir() -> Path:
    return data_dir() / 'webview'


def set_overrides(**kw) -> None:
    """测试或 CLI 覆写路径并同步刷新模块常量。"""
    global _cached_storage_root
    with _root_lock:
        for k, v in kw.items():
            if v is None:
                _overrides.pop(k, None)
            else:
                _overrides[k] = Path(v)
        _cached_storage_root = None
    refresh()


def refresh() -> None:
    """重新计算路径并同步更新已加载模块中的静态路径常量，保证向后兼容。"""
    global _cached_storage_root
    with _root_lock:
        _cached_storage_root = None
    d = data_dir()
    od = old_data_dir()
    sr = storage_root()
    cd = cache_dir()
    ld = log_dir()
    ocd = old_cache_dir()
    old = old_log_dir()
    owd = old_webview_dir()

    cfg = _config_mod()
    if cfg is not None:
        cfg.DATA_DIR = d
        cfg.OLD_DATA_DIR = od
        cfg.SETTINGS_FILE = d / 'settings.json'
        cfg.POSITIONS_FILE = d / 'positions.json'
        cfg.TEACHERS_FILE = d / 'teachers.json'
        cfg.LIBRARY_FILE = d / 'library.json'
        cfg.SNAPSHOT_DIR = d / 'backups' / '数据'
        cfg.STORAGE_ROOT = sr
        cfg.CACHE_DIR = cd
        cfg.LOG_DIR = ld
        cfg.OLD_CACHE_DIR = ocd
        cfg.OLD_LOG_DIR = old
        cfg.OLD_WEBVIEW_DIR = owd
        cfg._DATA_DIR_INITIAL = d
        cfg._CACHE_DIR_INITIAL = cd
        cfg._LOG_DIR_INITIAL = ld

    mod_updates = {
        'core.doc': {'DATA_DIR': d},
        'core.tasks': {'TASKS_DIR': d / 'tasks', 'BUSY_DIR': d / 'locks'},
        'core.mentor': {'MENTOR_DIR': d / 'mentors'},
        'core.roundtable': {'ROUND_DIR': d / 'roundtables', 'TOPIC_DIR': d / 'topics'},
        'core.ocr': {'OCR_DIR': cd / 'ocr'},
        'core.log': {'LOG_DIR': ld},
        'core.cache': {'CACHE_DIR': cd, 'LOG_DIR': ld, 'OLD_CACHE_DIR': ocd, 'OLD_LOG_DIR': old, 'OLD_WEBVIEW_DIR': owd},
        'core.media': {'CACHE_DIR': cd},
        'core.frames': {'CACHE_DIR': cd},
        'core.book': {'CACHE_DIR': cd},
        'core.asr': {'CACHE_DIR': cd},
    }
    for mname, attrs in mod_updates.items():
        for prefix in ('', 'app.'):
            m = sys.modules.get(prefix + mname)
            if m is not None:
                for k, v in attrs.items():
                    setattr(m, k, v)
