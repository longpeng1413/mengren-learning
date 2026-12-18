"""设置与目录。
- 设置、老师档案、媒体库、播放进度（都很小）：%APPDATA%\\猛人学习\\（1.6 以前叫「猛人字幕」，第一次启动时自动搬过来）
- 缓存和日志（会变大，可以随时删除）：默认放在软件所在文件夹，
  「缓存（可随时删除）」和「日志（可随时删除）」；也可以在设置里换到别的位置（重启后生效）。"""
import copy
import logging
import os
import threading
import time
import uuid
from pathlib import Path

from . import paths, store

APP_NAME = paths.APP_NAME
OLD_APP_NAME = paths.OLD_APP_NAME  # 1.6 以前的名字
_APPDATA = Path(os.environ.get('APPDATA') or Path.home())
DATA_DIR = paths.data_dir()
OLD_DATA_DIR = paths.old_data_dir()
_DATA_DIR_INITIAL = DATA_DIR


def _migrate_data_dir():
    """改名后第一次启动：把旧名字下的设置、老师档案、媒体库、播放进度整个搬过来。"""
    paths.migrate_data_dir()


_migrate_data_dir()
SETTINGS_FILE = paths.settings_file()
POSITIONS_FILE = paths.positions_file()
TEACHERS_FILE = paths.teachers_file()
LIBRARY_FILE = paths.library_file()
CACHE_NAME = paths.CACHE_NAME
LOG_NAME = paths.LOG_NAME
# 旧版本放在 C 盘的位置（启动时会清掉）
OLD_CACHE_DIR = paths.old_cache_dir()
OLD_LOG_DIR = paths.old_log_dir()
OLD_WEBVIEW_DIR = paths.old_webview_dir()


def app_dir() -> Path:
    """软件所在文件夹（打包后是 exe 所在文件夹，开发时是项目文件夹）。"""
    return paths.app_dir()


def _writable(d: Path) -> bool:
    return paths._writable(d)


def default_storage_root() -> Path:
    return paths.default_storage_root()


def _storage_root() -> Path:
    return paths.storage_root()


STORAGE_ROOT = _storage_root()
CACHE_DIR = STORAGE_ROOT / CACHE_NAME
LOG_DIR = STORAGE_ROOT / LOG_NAME
_CACHE_DIR_INITIAL = CACHE_DIR
_LOG_DIR_INITIAL = LOG_DIR


def resource_dir() -> Path:
    """打包成 exe 后，web 等资源在 PyInstaller 的解包目录里。"""
    return paths.resource_dir()


# 能做翻译、校对、总结和对话的 AI 服务（顺序即界面里的顺序）
# chatgpt = 官方「用 ChatGPT 登录」（Sign in with ChatGPT，2026-11-10 起推荐）；codex = 旧方式（借 Codex 命令行的登录，留作备用）
CHAT_PROVIDERS = ['chatgpt', 'codex', 'claude', 'gemini', 'deepseek', 'ark', 'siliconflow', 'openai']
ASR_PROVIDERS = ['local', 'doubao', 'gemini', 'openai', 'siliconflow']

# 每一项 AI 工作单独选服务、模型、思考强度（2026-11-10 用户要求「所有 AI 工作都能自由选模型和推理强度」）。
# (工作, 界面上的名字, 没单独设服务时沿用的旧设置项)。设置存在 ai_tasks[工作] = {provider, model, effort}，空 = 沿用。
AI_TASKS = [
    ('correct', 'AI 校对', 'correct'),
    ('translate', '翻译（英文课）', 'translate'),
    ('cue_translate', '字幕单句重译', 'translate'),
    ('summary', '课程重点', 'chat'),
    ('review', '查漏补缺', 'chat'),
    ('terms', '找新术语', 'chat'),
    ('chat', '课程里的 AI 对话', 'chat'),
    ('book', '书籍整理（分章、每章笔记、全书总览）', 'chat'),
    ('book_chat', '书的 AI 对话', 'chat'),
    ('mentor', '老师对话、圆桌讨论', 'chat'),
    ('distill', '老师蒸馏、主题蒸馏', 'chat'),
]
TASK_SLOT = {k: slot for k, _n, slot in AI_TASKS}
# 思考强度：空 = 用模型自己的默认；这几家的接口能设（ChatGPT 两种登录发 reasoning.effort，OpenAI 发 reasoning_effort，Gemini 发 generationConfig.thinkingConfig.thinkingLevel）
EFFORTS = ['', 'none', 'low', 'medium', 'high', 'xhigh', 'max']
EFFORT_PROVIDERS = ('chatgpt', 'codex', 'openai', 'gemini')

# 2026-12 最新 Gemini 付费主力方案 A（前端设置页「一键套用 Gemini 推荐方案」使用，不自动改写用户配置）
GEMINI_PLAN_A = {
    'correct': {'provider': 'gemini', 'model': 'gemini-4-hydrogen', 'effort': 'low'},
    'translate': {'provider': 'gemini', 'model': 'gemini-3.8-flash', 'effort': 'low'},
    'cue_translate': {'provider': 'gemini', 'model': 'gemini-3.5-flash-lite', 'effort': 'low'},
    'summary': {'provider': 'gemini', 'model': 'gemini-4-carbon', 'effort': 'high'},
    'review': {'provider': 'gemini', 'model': 'gemini-4-carbon', 'effort': 'high'},
    'terms': {'provider': 'gemini', 'model': 'gemini-4-hydrogen', 'effort': 'medium'},
    'chat': {'provider': 'gemini', 'model': 'gemini-4-neon', 'effort': 'high'},
    'book': {'provider': 'gemini', 'model': 'gemini-4-carbon', 'effort': 'high'},
    'book_chat': {'provider': 'gemini', 'model': 'gemini-4-neon', 'effort': 'high'},
    'mentor': {'provider': 'gemini', 'model': 'gemini-4-neon', 'effort': 'high'},
    'distill': {'provider': 'gemini', 'model': 'gemini-4-carbon', 'effort': 'high'},
}

DEFAULTS = {
    'providers': {
        # host_id：这台电脑的固定编号（官方登录要求同一台电脑每次登录都用同一个）；oauth 里有 client_id（OpenAI 发给「猛人学习」的应用编号）
        'chatgpt': {'oauth': {}, 'chat_model': '', 'use_proxy': True, 'host_id': ''},
        'codex': {'oauth': {}, 'chat_model': '', 'use_proxy': True},
        'claude': {'key': '', 'chat_model': 'claude-opus-5-5', 'use_proxy': True},
        'gemini': {'key': '', 'chat_model': 'gemini-flash-latest', 'asr_model': 'gemini-4-hydrogen', 'use_proxy': True},
        'deepseek': {'key': '', 'base_url': 'https://api.deepseek.com/v1', 'chat_model': 'deepseek-flash', 'use_proxy': False},
        'ark': {'key': '', 'base_url': 'https://ark.cn-beijing.volces.com/api/v3', 'chat_model': '', 'use_proxy': False},
        'siliconflow': {'key': '', 'base_url': 'https://api.siliconflow.cn/v1', 'asr_model': 'Qwen/Qwen3-ASR-1.7B',
                        'chat_model': '', 'use_proxy': False},
        'openai': {'key': '', 'base_url': 'https://api.openai.com/v1', 'asr_model': 'whisper-1', 'chat_model': 'gpt-5-mini', 'use_proxy': True},
        # 豆包可以填几个账号（2026-10-14）：key / app_id / access_token 是主账号（name 是它的名字），
        # more_keys 是备用账号 [{id, name, key}]；spent 记哪个账号的哪种模型额度用完了 {"账号id|模型": "日期"}。
        # 模型不让选了：按 asr.DOUBAO_ORDER 自动换，model 只是识别时临时填进去的。对象存储（TOS）不再需要。
        'doubao': {'key': '', 'app_id': '', 'access_token': '', 'name': '', 'more_keys': [], 'spent': {},
                   'base_url': 'https://openspeech.bytedance.com/api/v3',
                   'model': 'stream2', 'pick': '', 'pick_account': '', 'enable_ddc': False, 'stream_speed': 8, 'use_proxy': False},
        # 有道智云文本翻译（2026-11-11，截图编辑的「翻译」用，和猛人截图同一个接口）：app_id = 应用ID，key = 应用密钥
        'youdao': {'app_id': '', 'key': '', 'use_proxy': False},
    },
    'shot_translate': 'auto',  # 截图翻译用哪个：auto 填了有道就先用有道、出错再用 AI / youdao 只用有道 / ai 只用「翻译」那一项的 AI
    'cue_translate': 'auto',   # 字幕单句重译用哪个：auto 填了有道就先用有道、出错再用 AI / youdao 只用有道 / ai 跟随「翻译（英文课）」设置
    'proxy': '',
    'asr_en': 'openai',
    'asr_en_model': '',
    'asr_zh': 'local',  # 2026-11-10 用户定：默认本机识别（免费，不丢句首的字、断句好），术语多的文件夹（峰级）在媒体库里设成豆包
    'asr_zh_model': '',
    'translate': 'deepseek',
    'correct': 'deepseek',
    'chat': 'deepseek',
    'vision': 'codex',
    'ai_tasks': {k: {'provider': '', 'model': '', 'effort': ''} for k, _n, _s in AI_TASKS},
    'migrations': [],  # 做过的一次性设置调整（见 migrate()），做过就不再做，用户之后自己改的不会被改回去
    'summary_template': '',
    'auto_correct': True,
    'theme': 'dark',
    'accent': '#e8b04a',
    'font_size': 17,
    'line_height': 1.6,
    'cue_gap': 9,
    'cue_width': 0,
    'font_family': 'yahei',
    'cue_tools': 'row',  # 每句右边四个按钮：row 一排（右边空白加宽）/ grid 2×2 方块（空白不加宽）；2026-11-09 用户要能自己选
    # 书的整理笔记、原文文字版的文字设置（2026-10-29 用户要求「像字幕一样能设」；和字幕分开记）
    'text_styles': {},  # 各内容区的文字设置；首次从当前字幕设置取值，之后分别保存
    'book_font_size': 15,
    'book_line_height': 1.8,
    'book_gap': 8,
    'book_width': 0,
    'book_font_family': 'yahei',
    'split': 0.5,
    'sidebar': True,
    'lib_w': 270,
    'ai_dock': 'bottom',
    'ai_hidden': False,
    'video_hidden': False,  # 课程界面隐藏视频（缩成一条，2026-11-02）
    'subs_hidden': False,  # 课程界面隐藏字幕栏
    'ai_w': 440,
    'video_h': 0.55,
    'follow': True,
    'show_tr': True,
    'print_ts_summary': False,  # 打印 / 导出 PDF 课程重点时带不带出处时间（2026-11-02：软件里点时间能跳转，纸上没用，默认不带）
    'print_ts_subs': True,  # 打印 / 导出 PDF 字幕时带不带每句的时间（默认带）
    'tts_engine': 'edge',  # 朗读：edge 在线 / baidu 百度 / system 系统声音（2026-10-21）
    'tts_voice': 'zh-CN-XiaoxiaoNeural',
    'tts_voice_en': 'en-US-AriaNeural',  # 英文句子用的 Edge 声音（2026-10-29，外文书朗读原文）
    'tts_sys_voice': '',
    'tts_rate': 1.0,
    'tts_hl': 'yellow',
    'overlay': False,
    'last_lang': 'zh',
    'last_teacher': '',
    'storage_dir': '',
    'obsidian': {'vault': '', 'folder': '猛人学习', 'teacher_subfolder': True, 'name_pattern': '{title}',
                 'book_folder': '猛人学习/书籍', 'book_dir_pattern': '《{title}》{author}'},
    'book_rules_file': '',
    'auto_review': True,
    'close_to_tray': True,  # 点右上角 × 时收到右下角托盘，不退出
    'update_auto': True,  # 打开软件时自动检查更新（每天最多一次，2026-11-02）
    'update_checked': '',  # 上次自动检查更新的日期
    'recent': [],
}

PROVIDER_NAMES = {'chatgpt': 'ChatGPT（官方登录）', 'codex': 'ChatGPT（旧登录方式）', 'claude': 'Claude', 'gemini': 'Gemini', 'deepseek': 'DeepSeek',
                  'ark': '豆包大模型（火山方舟）', 'siliconflow': '硅基流动', 'openai': 'OpenAI', 'doubao': '豆包语音（火山引擎）',
                  'local': '本机识别（免费）', 'youdao': '有道翻译'}
_lock = threading.RLock()


def merge_dict(base, extra):
    out = copy.deepcopy(base)
    if not isinstance(extra, dict):
        return out
    for k, v in extra.items():
        if k in out and isinstance(out[k], dict) and isinstance(v, dict):
            out[k] = copy.deepcopy(v) if not out[k] else merge_dict(out[k], v)  # 空字典（如登录凭证）整体保留
        elif k in out:
            out[k] = v
    return out


_merge = merge_dict


from .errors import AppError  # noqa: E402


class DataError(AppError):
    """设置、老师档案、媒体库文件读不出来。不能当成空的继续用，否则一保存就把真数据冲掉。"""
    default_code = 'data'
    strict_code = True


_log = logging.getLogger('mengren')
SNAPSHOT_DIR = DATA_DIR / 'backups' / '数据'
SNAPSHOT_KEEP = 30  # 每个文件留最近 30 天的每日快照

SETTINGS_STORE = store.JsonStore(
    lambda: SETTINGS_FILE, dict, backup=True,
    snapshot_dir=lambda: SNAPSHOT_DIR, snapshot_keep=SNAPSHOT_KEEP,
    indent=2, error_cls=DataError, lock_dir=lambda: DATA_DIR / 'locks',
)
POSITIONS_STORE = store.JsonStore(
    lambda: POSITIONS_FILE, dict, backup=False,
    indent=None, error_cls=DataError, lock_dir=lambda: DATA_DIR / 'locks',
)
TEACHERS_STORE = store.JsonStore(
    lambda: TEACHERS_FILE, list, backup=True,
    snapshot_dir=lambda: SNAPSHOT_DIR, snapshot_keep=SNAPSHOT_KEEP,
    indent=2, error_cls=DataError, lock_dir=lambda: DATA_DIR / 'locks',
)
LIBRARY_STORE = store.JsonStore(
    lambda: LIBRARY_FILE, dict, backup=True,
    snapshot_dir=lambda: SNAPSHOT_DIR, snapshot_keep=SNAPSHOT_KEEP,
    indent=2, error_cls=DataError, lock_dir=lambda: DATA_DIR / 'locks',
)


def _store_for(path):
    p = Path(path)
    if p == Path(SETTINGS_FILE):
        return SETTINGS_STORE
    if p == Path(POSITIONS_FILE):
        return POSITIONS_STORE
    if p == Path(TEACHERS_FILE):
        return TEACHERS_STORE
    if p == Path(LIBRARY_FILE):
        return LIBRARY_STORE
    return None


def _read_json(path, default):
    """文件不存在才返回 default。读失败（被杀毒软件或另一个窗口占用、写到一半）先重试，再用上一版副本 .bak，
    都不行就报错，绝不悄悄当成空的。"""
    st = _store_for(path)
    if st is not None:
        return st.read()
    return store.JsonStore(
        Path(path), lambda: copy.deepcopy(default), backup=True,
        snapshot_dir=lambda: SNAPSHOT_DIR, snapshot_keep=SNAPSHOT_KEEP,
        error_cls=DataError, lock_dir=lambda: DATA_DIR / 'locks',
    ).read()


def _snapshot(path: Path):
    """每天第一次写某个文件前，把旧内容另存一份快照。"""
    SETTINGS_STORE._snapshot(Path(path))


def _write_json(path, data, indent=2):
    """先写唯一临时文件再原子替换；替换前把上一版留成 .bak，并留每日快照。被占用时重试。"""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    p = Path(path)
    st = _store_for(p)
    if st is not None:
        st.write(data)
        return
    store.JsonStore(
        p, dict, backup=(p != POSITIONS_FILE),
        snapshot_dir=lambda: SNAPSHOT_DIR, snapshot_keep=SNAPSHOT_KEEP,
        indent=indent, error_cls=DataError, lock_dir=lambda: DATA_DIR / 'locks',
    ).write(data)


TEXT_AREAS = ('course_library', 'book_library', 'teacher_list', 'summary', 'course_chat',
              'book_source', 'book_toc', 'book_note', 'book_chat', 'mentor', 'distill', 'prompts')


def text_styles(settings: dict) -> dict:
    """缺少分区设置的旧电脑，以这台电脑当前字幕的文字设置作为起点。"""
    base = {k: settings[src] for k, src in (
        ('font_size', 'font_size'), ('line_height', 'line_height'), ('gap', 'cue_gap'),
        ('width', 'cue_width'), ('font_family', 'font_family'))}
    saved = settings.get('text_styles') or {}
    return {area: dict(base, **(saved.get(area) or {})) for area in TEXT_AREAS}


def _sync_log_secrets(settings_obj) -> None:
    try:
        from . import log as _log_mod
        _log_mod.update_known_secrets(settings_obj)
    except Exception:
        pass


def load() -> dict:
    settings = _merge(DEFAULTS, SETTINGS_STORE.read())
    settings['text_styles'] = text_styles(settings)
    _sync_log_secrets(settings)
    return settings


def save(settings: dict) -> None:
    """保存整份设置。只想改几项请用 update()。
    保险：传进来的设置里没有的项，从现有文件补回（两层），防止只存一项就把密钥、登录、Obsidian 位置全部冲掉。"""
    def _apply(cur):
        out = copy.deepcopy(settings)
        if isinstance(cur, dict):
            for k, v in cur.items():
                if k not in out:
                    out[k] = v
                elif isinstance(v, dict) and isinstance(out[k], dict):
                    for kk, vv in v.items():
                        out[k].setdefault(kk, vv)
        return out
    saved = SETTINGS_STORE.mutate(_apply)
    _sync_log_secrets(saved)


def mask(key: str) -> str:
    return ('••••' + key[-4:]) if key and len(key) > 8 else ('••••' if key else '')


SECRETS = ('key', 'access_token')  # 豆包备用账号的密钥在 more_keys 里，public() / update() 单独处理


def public(settings: dict) -> dict:
    """给界面看的设置：密钥只显示后四位，登录凭证只给账号信息。"""
    out = copy.deepcopy(settings)
    for name, p in out['providers'].items():
        if name in ('codex', 'chatgpt'):
            o = p.pop('oauth', {}) or {}
            p['has_key'] = bool(o.get('refresh'))
            p['account'] = {'email': o.get('email', ''), 'plan': o.get('plan', '')} if o.get('refresh') else None
            continue
        if name == 'youdao':
            p['has_key'] = bool(p.get('app_id') and p.get('key'))
        else:
            p['has_key'] = bool(p.get('key') or (p.get('app_id') and p.get('access_token'))
                                or any(isinstance(a, dict) and a.get('key') for a in p.get('more_keys') or []))
        for k in SECRETS:
            if k in p:
                p[k] = mask(p.get(k, ''))
        if 'more_keys' in p:
            p['more_keys'] = [dict(a, key=mask(a.get('key', ''))) for a in p['more_keys'] if isinstance(a, dict)]
    return out


def _merge_more_keys(old, new):
    """豆包备用账号：界面交回 [{id, name, key}]，key 是掩码或空表示不改，没交回的就是删掉了。"""
    before = {a.get('id'): a for a in old or [] if isinstance(a, dict)}
    out = []
    for a in new or []:
        if not isinstance(a, dict):
            continue
        aid = str(a.get('id') or '').strip() or uuid.uuid4().hex[:8]
        key = str(a.get('key') or '').strip()
        if not key or key.startswith('••••'):
            key = (before.get(aid) or {}).get('key', '')
        out.append({'id': aid, 'name': str(a.get('name') or '').strip(), 'key': key})
    return out


def _drop_spent(p, old):
    """豆包换了密钥（等于换了账号）：以前记的「用完了」作废。"""
    ids = set()
    if (p.get('key'), p.get('app_id'), p.get('access_token')) != (old.get('key'), old.get('app_id'), old.get('access_token')):
        ids.add('main')
    keys = {a['id']: a['key'] for a in old.get('more_keys') or [] if isinstance(a, dict) and a.get('id')}
    now = {a['id'] for a in p.get('more_keys') or []}
    ids |= {a['id'] for a in p.get('more_keys') or [] if keys.get(a['id']) != a['key']} | (set(keys) - now)
    if ids and p.get('spent'):
        p['spent'] = {k: v for k, v in p['spent'].items() if k.split('|')[0] not in ids}


def update(patch: dict) -> dict:
    """合并界面提交的设置。密钥字段：None 表示清除，空字符串或掩码表示不变。登录凭证不能从界面改。"""
    def _apply(raw):
        current = _merge(DEFAULTS, raw if isinstance(raw, dict) else {})
        current['text_styles'] = text_styles(current)
        for name, p in (patch.get('providers') or {}).items():
            if name not in current['providers'] or not isinstance(p, dict):
                continue
            old = copy.deepcopy(current['providers'][name])
            for k, v in p.items():
                if k in ('has_key', 'oauth', 'account') or k not in DEFAULTS['providers'][name]:
                    continue
                if k == 'more_keys':
                    current['providers'][name][k] = _merge_more_keys(old.get(k), v)
                    continue
                if k in SECRETS:
                    if v is None:
                        current['providers'][name][k] = ''
                    elif isinstance(v, str) and v.strip() and not v.startswith('••••'):
                        current['providers'][name][k] = v.strip()
                    continue
                current['providers'][name][k] = v.strip() if isinstance(v, str) else v
            if name == 'doubao' and 'spent' not in p:
                _drop_spent(current['providers'][name], old)
        for k, v in patch.items():
            if k == 'providers' or k not in DEFAULTS:
                continue
            current[k] = _merge(current[k] if k == 'text_styles' else DEFAULTS[k], v) if isinstance(DEFAULTS[k], dict) else v
        return current
    out = SETTINGS_STORE.mutate(_apply)
    _sync_log_secrets(out)
    return out


def set_oauth(name: str, oauth: dict) -> None:
    def _apply(raw):
        s = _merge(DEFAULTS, raw if isinstance(raw, dict) else {})
        s['text_styles'] = text_styles(s)
        s['providers'][name]['oauth'] = oauth or {}
        return s
    out = SETTINGS_STORE.mutate(_apply)
    _sync_log_secrets(out)


def update_doubao_spent(key: str, day: str) -> None:
    """原子记录豆包某账号某模型额度已用完。"""
    def _apply(raw):
        s = _merge(DEFAULTS, raw if isinstance(raw, dict) else {})
        s['text_styles'] = text_styles(s)
        spent = dict(s['providers']['doubao'].get('spent') or {})
        spent[key] = day
        s['providers']['doubao']['spent'] = spent
        return s
    SETTINGS_STORE.mutate(_apply)


def task_ai(settings: dict, task: str):
    """某一项 AI 工作用哪个服务、哪个模型、什么思考强度 → (服务, 模型, 思考强度)。
    没单独设服务时沿用旧的几项设置（对话 / 校对 / 翻译）；没单独设模型时用那个服务自己选的模型；
    思考强度只对 EFFORT_PROVIDERS 有效，其他服务一律空（用默认）。"""
    t = (settings.get('ai_tasks') or {}).get(task) or {}
    if task == 'cue_translate' and not t.get('provider'):
        return task_ai(settings, 'translate')
    name = t.get('provider') or settings.get(TASK_SLOT.get(task, 'chat')) or ''
    p = (settings.get('providers') or {}).get(name) or {}
    model = t.get('model') or p.get('chat_model') or ''
    effort = t.get('effort') if name in EFFORT_PROVIDERS and t.get('effort') in EFFORTS else ''
    return name, model, effort


# 推荐用的模型（2026-11-11 用户：把台式机上调好的设置做成默认，笔记本更新后不用自己改）。
# 这几项用 ChatGPT（两种登录）或 OpenAI 时默认 GPT-6.1 Terra；其余（课程重点、查漏补缺、书籍整理、老师对话、蒸馏）留空 = 服务默认（Sol）。
# 2026-11 实测：校对、翻译、找新术语、对话用 Terra 和 Sol 差不多、额度省一半左右；课程重点用 Terra 会漏写老师自述和原话。
# 翻译：填了 OpenAI 的 API Key 就用 OpenAI（按用量付费，一节 30 分钟的英文课几分钱，不占 ChatGPT 会员额度），没填用 ChatGPT。
TERRA = 'gpt-6.1-terra'
TERRA_TASKS = ('correct', 'translate', 'terms', 'chat', 'book_chat')
TERRA_PROVIDERS = ('chatgpt', 'codex', 'openai')


def has_login(s: dict, name: str) -> bool:
    """这个 AI 服务能不能用：两种 ChatGPT 登录看有没有续期令牌，有道看应用ID和密钥，其他看有没有填 API Key。"""
    p = (s.get('providers') or {}).get(name) or {}
    if name in ('codex', 'chatgpt'):
        return bool((p.get('oauth') or {}).get('refresh'))
    if name == 'youdao':
        return bool(p.get('app_id') and p.get('key'))
    return bool(p.get('key'))


def recommended_tasks(s: dict) -> tuple:
    """按推荐补上还没选模型的工作 → (完整的 ai_tasks, 改了哪几项的名字)。只补模型是空的：用户自己选过模型的不动。"""
    tasks = copy.deepcopy(s.get('ai_tasks') or {})
    names = {k: n for k, n, _s in AI_TASKS}
    did = []
    for task in TERRA_TASKS:
        t = dict(tasks.get(task) or {'provider': '', 'model': '', 'effort': ''})
        if t.get('model') or t.get('provider') == 'youdao':
            continue
        name = t.get('provider') or s.get(TASK_SLOT[task]) or ''
        if task == 'translate' and has_login(s, 'openai') and (name in ('chatgpt', 'codex') or not has_login(s, name)):
            t['provider'] = name = 'openai'
        if name not in TERRA_PROVIDERS:
            continue
        t['model'] = TERRA
        tasks[task] = t
        did.append(names[task])
    return tasks, did


def migrate() -> list:
    """一次性的设置调整，每项只做一次（记在 migrations 里）。返回这次做了哪些（写日志用）。
    - ai_校对_terra（2026-11-10 实测）：AI 校对用 ChatGPT 的，校对单独改用 GPT-6.1 Terra（效果接近 Sol，用量约一半，整节一批时约 1/6）；
    - 识别_本机（2026-11-10 用户定）：中文识别默认改成本机识别；
    - 推荐模型（2026-11-11 用户定）：校对、翻译、找新术语、两种对话没选过模型的按 recommended_tasks 补上 Terra。"""
    s = load()
    done = list(s.get('migrations') or [])
    patch, did = {}, []
    if '分区文字设置' not in done:
        patch['text_styles'] = s['text_styles']
        done.append('分区文字设置')
        did.append('各内容区文字设置以当前字幕为默认，之后分别保存')
    if 'ai_校对_terra' not in done:
        if s.get('correct') in ('codex', 'chatgpt') and not (s['ai_tasks'].get('correct') or {}).get('model'):
            tasks = copy.deepcopy(s['ai_tasks'])  # update() 拿默认值合并整块，要传完整的，不然别的工作的设置会被冲掉
            tasks['correct'] = dict(tasks.get('correct') or {}, model='gpt-6.1-terra')
            patch['ai_tasks'] = tasks
            did.append('AI 校对改用 gpt-6.1-terra')
        done.append('ai_校对_terra')
    if '识别_本机' not in done:
        if s.get('asr_zh') != 'local':
            patch['asr_zh'] = 'local'
            did.append('中文识别默认改成本机识别')
        done.append('识别_本机')
    if '推荐模型' not in done:
        tasks, names = recommended_tasks(dict(s, ai_tasks=patch.get('ai_tasks', s['ai_tasks'])))
        if names:
            patch['ai_tasks'] = tasks
            did.append('、'.join(names) + ' 改用 ' + TERRA)
        done.append('推荐模型')
    if done != list(s.get('migrations') or []):
        patch['migrations'] = done
        update(patch)
    return did


def add_recent(path: str, title: str) -> None:
    def _apply(raw):
        s = _merge(DEFAULTS, raw if isinstance(raw, dict) else {})
        s['text_styles'] = text_styles(s)
        items = [r for r in s.get('recent', []) if r.get('path') != path]
        items.insert(0, {'path': path, 'title': title})
        s['recent'] = items[:15]
        return s
    SETTINGS_STORE.mutate(_apply)


# ------------------------------------------------------------------ 播放进度 ----
_pos_lock = threading.Lock()
_pos_flush_lock = threading.Lock()
_pos_pending = {}  # lower_abs_path -> {'t': ..., 'd': ..., 'at': ...}
_pos_flushing = {}
_pos_timer = None
POS_FLUSH_DELAY = 3.5


def _merge_positions_dict(data: dict, pending: dict) -> dict:
    out = dict(data) if isinstance(data, dict) else {}
    if pending:
        out.update(pending)
    if len(out) > 2000:
        out = dict(sorted(out.items(), key=lambda kv: kv[1].get('at', 0))[-2000:])
    return out


def flush_positions() -> None:
    """将防抖缓冲区中的播放进度原子合并落盘（独立刷盘锁串行化）。"""
    global _pos_timer
    with _pos_flush_lock:
        with _pos_lock:
            if _pos_timer is not None:
                _pos_timer.cancel()
                _pos_timer = None
            pending = dict(_pos_pending)
            _pos_pending.clear()
            _pos_flushing.clear()
            _pos_flushing.update(pending)
        if not pending:
            return
        try:
            POSITIONS_STORE.mutate(lambda raw: _merge_positions_dict(raw, pending))
        except Exception:
            with _pos_lock:
                for k, v in pending.items():
                    _pos_pending.setdefault(k, v)
                _pos_flushing.clear()
            raise
        with _pos_lock:
            _pos_flushing.clear()


def get_positions() -> dict:
    data = POSITIONS_STORE.read()
    out = data if isinstance(data, dict) else {}
    with _pos_lock:
        if _pos_flushing or _pos_pending:
            out = dict(out)
            out.update(_pos_flushing)
            out.update(_pos_pending)
    return out


def get_position(path: str) -> float:
    try:
        return float(get_positions().get(os.path.abspath(path).lower(), {}).get('t', 0))
    except (ValueError, AttributeError, TypeError):
        return 0.0


def set_position(path: str, t: float, duration: float = 0) -> None:
    """记住每个视频播放到哪里（最多记 2000 个）。内存合并 + 3.5 秒防抖落盘。"""
    global _pos_timer
    key = os.path.abspath(path).lower()
    rec = {'t': round(max(0.0, t), 2), 'd': round(duration or 0, 1), 'at': int(time.time())}
    with _pos_lock:
        _pos_pending[key] = rec
        if _pos_timer is not None:
            _pos_timer.cancel()
        _pos_timer = threading.Timer(POS_FLUSH_DELAY, lambda: _safe_flush_positions())
        _pos_timer.daemon = True
        _pos_timer.start()


def _safe_flush_positions() -> None:
    try:
        flush_positions()
    except Exception:
        _log.warning('防抖保存播放进度失败', exc_info=True)


def move_paths(old: str, new: str) -> None:
    """文件或文件夹在软件里改了名：播放进度、最近打开里的路径跟着改（文件夹的话，里面所有文件都改）。"""
    flush_positions()
    o, n = os.path.abspath(old), os.path.abspath(new)
    ol = o.lower()

    def moved(p):
        pl = os.path.abspath(p).lower()
        if pl == ol:
            return n
        if pl.startswith(ol.rstrip('\\/') + os.sep):
            return n + os.path.abspath(p)[len(o):]
        return None

    def _move_pos(raw):
        data = raw if isinstance(raw, dict) else {}
        changed = {}
        for k, v in list(data.items()):
            m = moved(k)
            if m:
                changed[m.lower()] = v
                del data[k]
        if changed:
            data.update(changed)
        return data
    POSITIONS_STORE.mutate(_move_pos)

    def _move_recent(raw):
        s = _merge(DEFAULTS, raw if isinstance(raw, dict) else {})
        s['text_styles'] = text_styles(s)
        items = s.get('recent', [])
        if any(moved(r.get('path') or '') for r in items):
            s['recent'] = [dict(r, path=moved(r.get('path') or '') or r.get('path')) for r in items]
        return s
    SETTINGS_STORE.mutate(_move_recent)


# ------------------------------------------------------------------ 老师档案 ----
def load_teachers() -> list:
    data = TEACHERS_STORE.read()
    return [t for t in data if isinstance(t, dict) and t.get('id')] if isinstance(data, list) else []


def save_teacher(t: dict) -> dict:
    saved = {}

    def _apply(raw):
        items = [x for x in raw if isinstance(x, dict) and x.get('id')] if isinstance(raw, list) else []
        rec = {
            'id': t.get('id') or uuid.uuid4().hex[:10],
            'name': str(t.get('name') or '').strip() or '未命名老师',
            'about': str(t.get('about') or '').strip(),
            'terms': str(t.get('terms') or '').strip(),
            'notes': str(t.get('notes') or '').strip(),
            'lang': t.get('lang') if t.get('lang') in ('zh', 'en') else 'zh',
            'folder': str(t.get('folder') or '').strip().strip('/\\'),
            'template': str(t.get('template') or '').strip(),
            'terms_file': str(t.get('terms_file') or '').strip(),
            'display': str(t.get('display') or '').strip(),
        }
        saved.update(rec)
        items = [x for x in items if x['id'] != rec['id']] + [rec]
        items.sort(key=lambda x: x['name'])
        return items
    TEACHERS_STORE.mutate(_apply)
    return saved


def delete_teacher(tid: str) -> None:
    def _apply(raw):
        items = [x for x in raw if isinstance(x, dict) and x.get('id')] if isinstance(raw, list) else []
        return [x for x in items if x['id'] != tid]
    TEACHERS_STORE.mutate(_apply)


def get_teacher(tid: str, resolve=True):
    """resolve=True 时，把关联的术语表文件读进来（每次都读最新的），用于识别、校对和 AI。"""
    t = next((t for t in load_teachers() if t['id'] == tid), None) if tid else None
    return resolve_teacher(t) if (t and resolve) else t


def read_text_file(path) -> str:
    raw = Path(path).read_bytes()
    for enc in ('utf-8-sig', 'gb18030'):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    raise ValueError('读不出这个文件的文字，请用 UTF-8 编码保存后再试')


def resolve_teacher(t: dict) -> dict:
    """老师档案关联了 Obsidian 里的术语表文件时：
    从文件里读出术语和识别错误对照，加在档案里手写的术语后面；整份文件作为「术语说明」给 AI 参考。"""
    path = (t or {}).get('terms_file')
    if not path:
        return t
    from .llm import terms_from_markdown
    out = dict(t)
    try:
        text = read_text_file(path)
    except (OSError, ValueError):
        out['terms_file_error'] = '找不到或读不出关联的术语表文件：' + path
        return out
    extracted = terms_from_markdown(text)
    out['terms'] = '\n'.join(x for x in (t.get('terms', ''), extracted) if x.strip())
    out['notes'] = '\n\n'.join(x for x in (text.strip(), t.get('notes', '')) if x.strip())
    out['terms_from_file'] = extracted
    return out


# ------------------------------------------------------------------ 媒体库 ----
def load_library() -> dict:
    data = LIBRARY_STORE.read()
    if not isinstance(data, dict):
        data = {}
    data.setdefault('folders', [])
    data.setdefault('files', [])
    return data


def save_library(data: dict) -> None:
    LIBRARY_STORE.write(data)


def mutate_library(fn):
    """原子读-改-写 library.json。"""
    def _wrap(raw):
        data = raw if isinstance(raw, dict) else {}
        data.setdefault('folders', [])
        data.setdefault('files', [])
        return fn(data)
    return LIBRARY_STORE.mutate(_wrap)
