"""本机识别（免费，不联网）：sherpa-onnx（2026-11-10 加入，2026-12 新增 Qwen3-ASR 0.6B 热词版与英文 Parakeet TDT 0.6B v2）。

- 中文 / 多语默认：Qwen3-ASR 0.6B int8（约 838 MB，高精度中英混说 + 原生支持注入老师术语表热词）；
- 中文 / 多语轻量：SenseVoice Small int8（2024-07-17 官方原版，约 230 MB，带字级时间，不支持热词）；
- 英文专用：NVIDIA Parakeet TDT 0.6B v2 int8（约 650 MB，带原生标点、大小写与词级时间戳）。
- 模型：先找自己的（%LOCALAPPDATA%\\猛人学习\\本机识别模型\\），其次只读复用猛人输入法（%APPDATA%\\Qingjian\\voice-model\\）
  或猛人快传（%APPDATA%\\com.personal.lantransfer\\…）已下好的同款模型（不重复下载、不写不删外部目录）；
  都没有时自动下载（国内高速镜像 + .part 断点续传 + SHA-256 校验，7 天没续上的半截下载由 cache.cleanup 删掉）。
- 长录音：SenseVoice / Parakeet 每段 ≤20 秒；Qwen3-ASR 每段 5～12 秒按静音停顿切开，跳过无人声静音段并拦截热词背诵幻觉，
  段内多句按标点切分并吸附到真实换气停顿上对齐句级时间戳。
- 进程里同一时间只加载一份模型，整理完 3 分钟没再用就释放内存。"""
import hashlib
import os
import re
import shutil
import tarfile
import threading
import time
import wave
from pathlib import Path

from .log import log

FOLDER = 'sensevoice-int8-2024-07-17'
QWEN_FOLDER = 'qwen3-asr-0.6b-int8-2026-03-25'
FILES = [('model.int8.onnx', 239233841, 'c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51'),
         ('tokens.txt', 315894, 'f449eb28dc567533d7fa59be34e2abca8784f771850c78a47fb731a31429a1dc')]
URL = 'https://github.com/longpeng1413/mengren-kuaichuan/releases/download/asr-model-sensevoice-2024-07-17/'
OWN_ROOT = Path(os.environ.get('LOCALAPPDATA') or Path.home()) / '猛人学习' / '本机识别模型'
SHURUFA_ROOT = Path(os.environ.get('APPDATA') or Path.home()) / 'Qingjian' / 'voice-model'
KUAICHUAN_ROOT = Path(os.environ.get('APPDATA') or Path.home()) / 'com.personal.lantransfer' / 'lan_transfer' / 'asr_model'
KUAICHUAN = KUAICHUAN_ROOT / FOLDER
GITHUB_MIRRORS = (
    'https://cdn.gh-proxy.org/',
    'https://gh-proxy.org/',
    'https://hk.gh-proxy.org/',
)
VERIFIED = '.verified'
PART_KEEP = 7 * 86400
SR = 16000
MAX_S, LO_S, WIN = 20.0, 10.0, 0.1
QWEN_PAUSE_MIN_S = 7.0
QWEN_PAUSE_MS = 900
QWEN_TAIL_GUARD_MS = 200
QWEN_LO_S, QWEN_MAX_S = 12.0, 18.0
EDGE_SILENCE_GUARD_MS = 140
HOTWORD_LIMIT, HOTWORD_MAX_CHARS = 16, 160
PROMPT_EDGE_PARTICLES = frozenset('的地得了着过和与及或是把被给对从向将让叫就也都还又再才在')
PAUSE_DANGLING_SUFFIXES = (
    '关于', '如果', '因为', '虽然', '而且', '并且', '或者', '以及', '根据', '针对', '对于', '按照', '除了', '不仅',
)
TIGHT_GLUE_SUFFIXES = ('的', '地', '得', '和', '与', '在', '把', '被')
_ORPHAN_LEADING_PUNCT = frozenset('。，、；：？！.,;:?!…—')
JOIN_GAP = 0.3   # 切开处停顿短于这么多秒，算一句话中间
LONG = 60        # 中文一句超过这么多字，在逗号处再切
LONG_EN = 180    # 英文一句超过这么多字符，在逗号处再切
IDLE = 180       # 模型 3 分钟没用就释放内存
FILLER = re.compile(r'(^|[，。？！、；：])\s*(?:嗯|额)+\s*[，。、]?')  # 「嗯」「额」只去单独成词的（「额度」不能动）
UH = re.compile(r'呃+[，、]?')  # 「呃」不会是有意义的字，哪里都去掉
# 英文缩写与常见小数、文件扩展名/域名不作为句末断句点
_EN_ABBR = re.compile(r'(?:^|\s)(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|U\.S|U\.K|a\.m|p\.m|No|Fig|Inc|Ltd|Co)\.$', re.I)
_EN_DOT_EXT_WORDS = 'md|txt|pdf|doc|docx|json|yaml|yml|toml|xml|csv|html|css|js|ts|jsx|tsx|py|go|rs|java|cpp|c|h|sh|bat|cmd|exe|dll|zip|tar|gz|bz2|png|jpg|jpeg|svg|mp3|mp4|wav|com|org|net|io|ai|dev|app|gov|edu|cn|co|uk'
_EN_DOT_EXT = re.compile(rf'^(?:{_EN_DOT_EXT_WORDS})\b', re.I)
_EN_DOT_JOIN = re.compile(rf'([A-Za-z0-9])\.\s+({_EN_DOT_EXT_WORDS})\b', re.I)
# 模型在说话中间的停顿处也会打句号：以这些明显没说完的词结尾、和下一句挨得近（< 1.5 秒）、合起来不太长的，接回一句。
UNFINISHED = ('所以', '然后', '但是', '而且', '因为', '如果', '就是', '还是', '比较', '一个', '这个', '那个', '一些', '叫做')
JOIN_NEAR = 1.5

MODELS = {
    'qwen3_asr': {
        'id': 'qwen3_asr',
        'name': 'Qwen3-ASR 0.6B（中文/多语 · 支持热词）',
        'short': 'Qwen3-ASR',
        'lang': 'multi',
        'supports_hotwords': True,
        'folder': QWEN_FOLDER,
        'kind': 'tar_bz2',
        'preserve_subdirs': True,
        'archive_name': 'sherpa-onnx-qwen3-asr-0.6B-int8-2026-03-25.tar.bz2',
        'archive_url': 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-qwen3-asr-0.6B-int8-2026-03-25.tar.bz2',
        'archive_size': 878702423,
        'archive_sha256': '393f8a14e2f5fb96746aaab342997a40641001fbd5bf9592a080a8329178ee96',
        'required_files': (
            'conv_frontend.onnx',
            'encoder.int8.onnx',
            'decoder.int8.onnx',
            'tokenizer/vocab.json',
            'tokenizer/merges.txt',
            'tokenizer/tokenizer_config.json',
        ),
        'min_sizes': {
            'conv_frontend.onnx': 100 * 1024,
            'encoder.int8.onnx': 50 * 1024 * 1024,
            'decoder.int8.onnx': 100 * 1024 * 1024,
            'tokenizer/vocab.json': 100 * 1024,
            'tokenizer/merges.txt': 100 * 1024,
            'tokenizer/tokenizer_config.json': 256,
        },
        'download_mb': 838,
    },
    'sensevoice': {
        'id': 'sensevoice',
        'name': 'SenseVoice Small（中英多语 · 轻量）',
        'short': 'SenseVoice',
        'lang': 'multi',
        'supports_hotwords': False,
        'folder': FOLDER,
        'kind': 'files',
        'download_mb': round(sum(s for _n, s, _h in FILES) / 1048576),
    },
    'parakeet_en': {
        'id': 'parakeet_en',
        'name': 'Parakeet TDT 0.6B v2（英文专用）',
        'short': 'Parakeet 英文',
        'lang': 'en',
        'supports_hotwords': False,
        'folder': 'parakeet-tdt-0.6b-v2-int8',
        'kind': 'tar_bz2',
        'preserve_subdirs': False,
        'archive_name': 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2',
        'archive_url': 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2',
        'required_files': ('encoder.int8.onnx', 'decoder.int8.onnx', 'joiner.int8.onnx', 'tokens.txt'),
        'min_sizes': {
            'encoder.int8.onnx': 100 * 1024 * 1024,
            'decoder.int8.onnx': 1024 * 1024,
            'joiner.int8.onnx': 100 * 1024,
            'tokens.txt': 1024,
        },
        'download_mb': 460,
    },
}

MODEL_ALIASES = {
    'qwen3-asr-0.6b': 'qwen3_asr',
    'qwen3-asr': 'qwen3_asr',
}


from .errors import AppError


class LocalAsrError(AppError):
    default_code = 'service'


class Cancelled(LocalAsrError):
    default_code = 'cancelled'
    strict_code = True


def norm_model_id(chosen: str = '') -> str:
    c = str(chosen or '').strip()
    return MODEL_ALIASES.get(c.lower(), c)


def default_model_for(language: str, chosen: str = '') -> str:
    c = norm_model_id(chosen)
    if c in MODELS:
        return c
    return 'parakeet_en' if language == 'en' else 'qwen3_asr'


def own_dir(model_id: str = 'qwen3_asr') -> Path:
    mid = norm_model_id(model_id)
    mid = mid if mid in MODELS else 'qwen3_asr'
    return OWN_ROOT / MODELS[mid]['folder']


def _sizes_ok(d: Path) -> bool:
    return all((d / n).is_file() and (d / n).stat().st_size == size for n, size, _ in FILES)


def _sha_ok(d: Path) -> bool:
    for n, _size, sha in FILES:
        h = hashlib.sha256()
        with open(d / n, 'rb') as f:
            for chunk in iter(lambda: f.read(1 << 20), b''):
                h.update(chunk)
        if h.hexdigest() != sha:
            return False
    return True


def _archive_model_ok(d: Path, mid: str) -> bool:
    cfg = MODELS[mid]
    try:
        for fn in cfg['required_files']:
            p = d / fn
            if not p.is_file() or p.stat().st_size < cfg['min_sizes'][fn]:
                return False
        if not (d / VERIFIED).exists() and d == own_dir(mid):
            (d / VERIFIED).write_text('1', encoding='utf-8')
        return True
    except OSError:
        return False


def _parakeet_ok(d: Path) -> bool:
    return _archive_model_ok(d, 'parakeet_en')


def _qwen_ok(d: Path) -> bool:
    return _archive_model_ok(d, 'qwen3_asr')


_found = {}  # 这次运行里已经核对过的文件夹 → 能不能用（核对外部目录的哈希要一秒多，不用每次都算）


def find_model(model_id: str = ''):
    """能用的模型文件夹（自己的优先，其次只读借用猛人输入法 / 猛人快传已下好的）；没有返回 None。
    不传 model_id 时优先找 Qwen3-ASR，没有时回退找 SenseVoice（兼容无参测试与旧调用）。"""
    raw = norm_model_id(model_id)
    if not raw:
        return find_model('qwen3_asr') or find_model('sensevoice')
    mid = raw if raw in MODELS else 'qwen3_asr'
    if mid == 'parakeet_en':
        extra = [Path(os.environ['MENGREN_ASR_EN_MODEL_DIR'])] if os.environ.get('MENGREN_ASR_EN_MODEL_DIR') else []
        for d in [own_dir('parakeet_en')] + extra:
            if _parakeet_ok(d):
                return d
        return None
    if mid == 'qwen3_asr':
        extra = [Path(os.environ['MENGREN_ASR_QWEN_MODEL_DIR'])] if os.environ.get('MENGREN_ASR_QWEN_MODEL_DIR') else []
        folder = MODELS['qwen3_asr']['folder']
        for d in [own_dir('qwen3_asr'), SHURUFA_ROOT / folder, KUAICHUAN_ROOT / folder] + extra:
            if _qwen_ok(d):
                return d
        return None
    extra = [Path(os.environ['MENGREN_ASR_MODEL_DIR'])] if os.environ.get('MENGREN_ASR_MODEL_DIR') else []
    for d in [own_dir('sensevoice'), KUAICHUAN, SHURUFA_ROOT / FOLDER] + extra:
        if _check(d):
            return d
    return None


def _check(d: Path) -> bool:
    try:
        if not _sizes_ok(d):
            _found.pop(str(d), None)
            return False
        if _found.get(str(d)) or (d / VERIFIED).exists():
            return True
        ok = _sha_ok(d)
        _found[str(d)] = ok
        if ok and d == own_dir('sensevoice'):
            (d / VERIFIED).write_text('1', encoding='utf-8')
        return ok
    except OSError:
        return False


def _where_of(mid: str, d: Path | None, own: Path) -> str:
    if not d:
        return ''
    if d == own:
        return 'own'
    folder = MODELS[mid]['folder']
    if d == SHURUFA_ROOT / folder:
        return 'shurufa'
    kc = KUAICHUAN if mid == 'sensevoice' else (KUAICHUAN_ROOT / folder)
    if d == kc:
        return 'kuaichuan'
    return 'extra'


def _model_status(mid: str) -> dict:
    cfg = MODELS[mid]
    d = find_model(mid)
    own = own_dir(mid)
    size = sum(f.stat().st_size for f in own.rglob('*') if f.is_file() and not f.name.endswith('.part')) if own.exists() else 0
    return {
        'id': mid,
        'name': cfg['name'],
        'short': cfg['short'],
        'lang': cfg['lang'],
        'supports_hotwords': bool(cfg.get('supports_hotwords')),
        'ready': bool(d),
        'where': _where_of(mid, d, own),
        'path': str(d or own),
        'own_size': size,
        'download_mb': cfg['download_mb'],
        'loaded': _rec['r'] is not None and _rec.get('model_id') == mid,
    }


def status(model_id=None) -> dict:
    """设置里显示：模型在哪、占多大（只算自己的）、正在不在内存里。"""
    mid = norm_model_id(model_id) if model_id else ''
    if mid and mid in MODELS:
        return _model_status(mid)
    primary = 'qwen3_asr' if (find_model('qwen3_asr') or not find_model('sensevoice')) else 'sensevoice'
    base = dict(_model_status(primary))
    base['loaded'] = _rec['r'] is not None
    base['models'] = {k: _model_status(k) for k in MODELS}
    return base


def _candidate_routes(url: str, proxy: str):
    routes = []
    if proxy:
        routes.append((url, {'http': proxy, 'https': proxy}))
    if url.startswith('https://github.com/'):
        for m in GITHUB_MIRRORS:
            routes.append((m + url, {'http': None, 'https': None}))
    routes.append((url, None))
    return routes


def _download_file(url: str, part: Path, cancel, proxy: str, on_bytes, label: str):
    import requests
    routes = _candidate_routes(url, proxy)
    last = None
    for idx, (target_url, px) in enumerate(routes):
        allow_slow_switch = idx + 1 < len(routes)
        have = part.stat().st_size if part.exists() else 0
        try:
            headers = {'User-Agent': 'mengren-learning', 'Range': f'bytes={have}-'} if have else {'User-Agent': 'mengren-learning'}
            with requests.get(target_url, stream=True, timeout=(10, 30), proxies=px, headers=headers) as r:
                if r.status_code == 416:  # 已经下完了
                    return have
                if r.status_code not in (200, 206):
                    last = f'HTTP {r.status_code}'
                    continue
                if r.status_code == 200:
                    have = 0
                got = have
                total = int(r.headers.get('Content-Length') or 0) + (have if r.status_code == 206 else 0)
                win_t, win_b = time.monotonic(), got
                with open(part, 'ab' if have else 'wb') as f:
                    for chunk in r.iter_content(512 * 1024):
                        if cancel is not None and cancel.is_set():
                            raise Cancelled('已停止下载')
                        if not chunk:
                            continue
                        f.write(chunk)
                        got += len(chunk)
                        on_bytes(got, total)
                        if allow_slow_switch:
                            now = time.monotonic()
                            if now - win_t >= 12.0:
                                speed = (got - win_b) / max(now - win_t, 0.1)
                                win_t, win_b = now, got
                                if speed < 150 * 1024:
                                    raise requests.RequestException(f'当前线路较慢（{speed / 1024:.0f} KB/s），自动切换下一高速源')
            return got
        except requests.RequestException as e:
            last = e
    raise LocalAsrError(f'下载{label}失败（{str(last)[:80]}）。可以稍后再试（会接着下），或在「设置 → 网络代理」里填上代理地址')


def _strip_archive_root(member_name: str) -> str:
    norm = member_name.replace('\\', '/').strip('/')
    parts = [p for p in norm.split('/') if p and p != '.']
    if len(parts) < 2 or any(p == '..' for p in parts):
        return ''
    return '/'.join(parts[1:])


def download(progress=lambda f, m=None: None, cancel=None, proxy='', model_id: str = 'qwen3_asr'):
    """下载模型到自己的文件夹：断点续传、校验。已经有能用的就直接返回。"""
    mid = norm_model_id(model_id)
    mid = mid if mid in MODELS else 'qwen3_asr'
    existing = find_model(mid)
    if existing:
        return existing
    d = own_dir(mid)
    d.mkdir(parents=True, exist_ok=True)
    cfg = MODELS[mid]
    if cfg.get('kind') == 'tar_bz2':
        label = f"{cfg['short']} 模型"
        part = d / (cfg['archive_name'] + '.part')
        est_total = cfg.get('archive_size') or (cfg['download_mb'] * 1048576)
        if cfg.get('archive_size') and part.exists() and part.stat().st_size > cfg['archive_size']:
            part.unlink(missing_ok=True)

        def on_bytes(got, total):
            denom = total or est_total
            progress(min(0.9, got / max(denom, 1) * 0.9), f'正在下载 {label} {got / 1048576:.0f} / ~{denom / 1048576:.0f} MB')

        _download_file(cfg['archive_url'], part, cancel, proxy, on_bytes, label)
        if cfg.get('archive_size') and part.stat().st_size != cfg['archive_size']:
            raise LocalAsrError(f'下载的 {label} 还不完整，请再点一次（会从断点继续）')
        if cfg.get('archive_sha256'):
            progress(0.91, f'正在核对 {label} 完整性…')
            h = hashlib.sha256()
            with open(part, 'rb') as f:
                for chunk in iter(lambda: f.read(1 << 20), b''):
                    if cancel is not None and cancel.is_set():
                        raise Cancelled('已停止下载')
                    h.update(chunk)
            if h.hexdigest() != cfg['archive_sha256']:
                part.unlink(missing_ok=True)
                raise LocalAsrError(f'下载的 {label} 校验不对（可能下载时损坏），已清理，请再试一次')
        progress(0.93, f'正在解压 {label}…')
        req = set(cfg['required_files'])
        preserve = bool(cfg.get('preserve_subdirs'))
        try:
            with tarfile.open(part, 'r:bz2') as tf:
                for member in tf.getmembers():
                    if cancel is not None and cancel.is_set():
                        raise Cancelled('已停止下载')
                    if not member.isfile():
                        continue
                    rel = _strip_archive_root(member.name) if preserve else Path(member.name).name
                    if not rel or rel not in req:
                        continue
                    src = tf.extractfile(member)
                    if src is None:
                        continue
                    out_path = d / rel
                    out_path.parent.mkdir(parents=True, exist_ok=True)
                    with src, open(out_path, 'wb') as dst:
                        while True:
                            buf = src.read(1 << 20)
                            if not buf:
                                break
                            dst.write(buf)
        except Cancelled:
            raise
        except Exception as e:
            part.unlink(missing_ok=True)
            raise LocalAsrError(f'解压 {label} 失败（{str(e)[:80]}），请重试')
        if not _archive_model_ok(d, mid):
            part.unlink(missing_ok=True)
            raise LocalAsrError(f'下载的 {label} 不完整，已清理，请再试一次')
        part.unlink(missing_ok=True)
        progress(1.0, f'{label} 准备好了')
        log.info('%s下载好了：%s', label, d)
        return d

    total = sum(size for _n, size, _h in FILES)
    done_before = 0
    for name, size, sha in FILES:
        dest, part = d / name, d / (name + '.part')
        if dest.is_file() and dest.stat().st_size == size:
            done_before += size
            continue
        _download_file(
            URL + name, part, cancel, proxy,
            lambda got, _t, db=done_before: progress((db + got) / total, f'正在下载本机识别模型 {(db + got) / 1048576:.0f} / {total / 1048576:.0f} MB'),
            '本机识别模型',
        )
        h = hashlib.sha256()
        with open(part, 'rb') as f:
            for chunk in iter(lambda: f.read(1 << 20), b''):
                h.update(chunk)
        if part.stat().st_size != size or h.hexdigest() != sha:
            part.unlink(missing_ok=True)
            raise LocalAsrError('下载的本机识别模型校验不对（可能下载时坏了），已经删掉，请再试一次')
        os.replace(part, dest)
        done_before += size
    (d / VERIFIED).write_text('1', encoding='utf-8')
    log.info('本机识别模型下载好了：%s', d)
    return d


def delete(model_id: str = 'sensevoice'):
    """删掉自己下载的模型（不动猛人输入法和猛人快传的）。先放掉内存里那份。"""
    mid = norm_model_id(model_id)
    mid = mid if mid in MODELS else 'sensevoice'
    if _rec.get('model_id') == mid:
        release()
    d = own_dir(mid)
    if d.exists():
        shutil.rmtree(d, ignore_errors=True)


def selftest(tmp_dir: Path, model_id: str = 'qwen3_asr') -> dict:
    """「测试本机识别」：生成 2 秒的测试音，真识别一次（看引擎、运行库、模型都能用）。返回 {seconds}。"""
    from . import media
    mid = norm_model_id(model_id)
    mid = mid if mid in MODELS else 'qwen3_asr'
    d = find_model(mid)
    if not d:
        raise LocalAsrError(f'还没有「{MODELS[mid]["short"]}」模型，先点「现在下载」')
    tmp_dir.mkdir(parents=True, exist_ok=True)
    wav = tmp_dir / f'local-asr-test-{mid}-{os.getpid()}.wav'
    try:
        media.run([media.tool('ffmpeg'), '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=2', '-ac', '1',
                   '-ar', str(SR), '-c:a', 'pcm_s16le', str(wav)], timeout=60)
        t0 = time.time()
        transcribe(wav, 'en' if mid == 'parakeet_en' else 'zh', model_dir=d, model_id=mid,
                   hotwords=['测试热词'] if MODELS[mid].get('supports_hotwords') else None)
        return {'seconds': round(time.time() - t0, 1)}
    finally:
        wav.unlink(missing_ok=True)


def cleanup(now=None):
    """删掉 7 天没续上的半截下载（软件启动、命令行整理前由 cache.cleanup 调用）。"""
    now = now or time.time()
    n = 0
    for f in OWN_ROOT.glob('*/*.part') if OWN_ROOT.exists() else []:
        try:
            if now - f.stat().st_mtime > PART_KEEP:
                f.unlink()
                n += 1
        except OSError:
            pass
    return n


# ------------------------------------------------------------------ 识别 ----
_rec = {'r': None, 'lang': '', 'model_id': '', 'used': 0.0, 'timer': None, 'active': 0}
_rec_lock = threading.Lock()
_infer_lock = threading.Lock()  # 共享识别器推理互斥锁，防止 transcribe 与 split_point 并发互撞
_sched_cond = threading.Condition()
_sched_owner = None
_sched_owner_prio = -1
_sched_fg_waiters = 0


def _recognizer(model_dir: Path, language: str, model_id: str = 'qwen3_asr'):
    """加载本机识别模型：同一时间内存只留一份；换模型或 SenseVoice 换语言时重新加载。"""
    import sherpa_onnx
    mid = norm_model_id(model_id)
    mid = mid if mid in MODELS else 'qwen3_asr'
    lang = language if language in ('zh', 'en') else 'auto'
    with _rec_lock:
        need = (_rec['r'] is None or _rec.get('model_id') != mid or (mid == 'sensevoice' and _rec['lang'] != lang))
        if need:
            max_th = 8 if mid == 'qwen3_asr' else 4
            threads = max(1, min(max_th, (os.cpu_count() or 2) // 2))
            if mid == 'qwen3_asr':
                _rec['r'] = sherpa_onnx.OfflineRecognizer.from_qwen3_asr(
                    conv_frontend=str(model_dir / 'conv_frontend.onnx'),
                    encoder=str(model_dir / 'encoder.int8.onnx'),
                    decoder=str(model_dir / 'decoder.int8.onnx'),
                    tokenizer=str(model_dir / 'tokenizer'),
                    num_threads=threads,
                    provider='cpu',
                    max_total_len=1024,
                    max_new_tokens=256,
                    temperature=1e-6,
                    top_p=0.8,
                    seed=42,
                    debug=False,
                )
            elif mid == 'parakeet_en':
                _rec['r'] = sherpa_onnx.OfflineRecognizer.from_transducer(
                    encoder=str(model_dir / 'encoder.int8.onnx'),
                    decoder=str(model_dir / 'decoder.int8.onnx'),
                    joiner=str(model_dir / 'joiner.int8.onnx'),
                    tokens=str(model_dir / 'tokens.txt'),
                    num_threads=threads,
                    provider='cpu',
                    decoding_method='greedy_search',
                    model_type='nemo_transducer',
                    debug=False,
                )
            else:
                _rec['r'] = sherpa_onnx.OfflineRecognizer.from_sense_voice(
                    model=str(model_dir / 'model.int8.onnx'), tokens=str(model_dir / 'tokens.txt'), num_threads=threads,
                    use_itn=True, language=lang, debug=False)
            _rec['lang'] = lang
            _rec['model_id'] = mid
            log.info('本机识别模型加载好了（%s，%s，%d 个线程）', mid, lang, threads)
        _rec['used'] = time.time()
        return _rec['r']


def _acquire_rec_use():
    with _rec_lock:
        _rec['active'] += 1
        _rec['used'] = time.time()
        if _rec.get('timer') is not None:
            _rec['timer'].cancel()
            _rec['timer'] = None


def _release_rec_use():
    need_idle = False
    with _rec_lock:
        _rec['active'] = max(0, int(_rec.get('active') or 0) - 1)
        _rec['used'] = time.time()
        need_idle = (_rec['active'] == 0 and _rec['r'] is not None)
    if need_idle:
        _idle_release()


def _sched_acquire(token, prio, cancel, progress=None, wait_msg=''):
    """任务级本机识别排班：前台（prio>0）优先，后台（prio==0）自动让路。"""
    global _sched_owner, _sched_owner_prio, _sched_fg_waiters
    is_fg = prio > 0
    notified = False
    while True:
        should_notify = False
        with _sched_cond:
            if is_fg:
                _sched_fg_waiters += 1
            try:
                while _sched_owner is not None or (not is_fg and _sched_fg_waiters > 0):
                    if cancel is not None and cancel.is_set():
                        raise Cancelled('已取消')
                    if not notified and progress is not None and wait_msg:
                        notified = True
                        should_notify = True
                        break
                    _sched_cond.wait(timeout=0.25)
                if not should_notify:
                    if cancel is not None and cancel.is_set():
                        raise Cancelled('已取消')
                    _sched_owner = token
                    _sched_owner_prio = prio
                    return
            finally:
                if is_fg:
                    _sched_fg_waiters = max(0, _sched_fg_waiters - 1)
        if should_notify and progress is not None:
            progress(0.0, wait_msg)


def _sched_release(token):
    global _sched_owner, _sched_owner_prio
    with _sched_cond:
        if _sched_owner is token:
            _sched_owner = None
            _sched_owner_prio = -1
            _sched_cond.notify_all()


def _sched_should_yield(prio: int) -> bool:
    with _sched_cond:
        return prio == 0 and _sched_fg_waiters > 0


def release():
    with _rec_lock:
        if _rec.get('timer') is not None:
            _rec['timer'].cancel()
            _rec['timer'] = None
        if _rec['r'] is not None:
            _rec['r'] = None
            _rec['model_id'] = ''
            log.info('本机识别模型已从内存释放')


def _idle_release():
    """整理完 3 分钟没再用就释放内存（一批课连着识别时不反复加载）。"""
    def check():
        with _rec_lock:
            if _rec.get('active', 0) == 0 and _rec['r'] is not None and time.time() - _rec['used'] >= IDLE:
                _rec['r'] = None
                _rec['model_id'] = ''
                _rec['timer'] = None
                log.info('本机识别模型已从内存释放')
    with _rec_lock:
        if _rec.get('timer') is not None:
            _rec['timer'].cancel()
        t = threading.Timer(IDLE + 1, check)
        t.daemon = True
        _rec['timer'] = t
        t.start()


def _read_wav(path: Path):
    import numpy as np
    with wave.open(str(path)) as w:
        if w.getframerate() != SR or w.getnchannels() != 1 or w.getsampwidth() != 2:
            raise LocalAsrError('本机识别要 16k 单声道音频')
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0


def chunks(x):
    """切段：每段不超过 20 秒，在第 10～20 秒里最安静的 0.1 秒处切开。返回 [(开始, 结束, 切口停顿秒数)]。"""
    import numpy as np
    out, pos, n = [], 0, int(WIN * SR)
    while pos < len(x):
        if len(x) - pos <= MAX_S * SR:
            out.append((pos, len(x), 9.0))
            break
        a, b = pos + int(LO_S * SR), pos + int(MAX_S * SR)
        seg = x[a:b]
        k = len(seg) // n
        energy = (seg[:k * n].reshape(k, n) ** 2).mean(axis=1)
        i = int(energy.argmin())
        # 「安静」以这一段最安静处为准（不超过两成分位的 1.5 倍），算出切口所在那段停顿有多长
        quiet = min(max(float(energy[i]) * 4, 1e-7), float(np.percentile(energy, 20)) * 1.5)
        left = right = i
        while left > 0 and energy[left - 1] <= quiet:
            left -= 1
        while right < k - 1 and energy[right + 1] <= quiet:
            right += 1
        cut = a + ((left + right) // 2) * n + n // 2  # 切在停顿正中间，前后的字都不容易被切掉
        out.append((pos, cut, (right - left + 1) * WIN))
        pos = cut
    return out


def _norm_sentence_spaces(text: str) -> str:
    """规范化单句空格：去掉英文标点前的多余空格，贴合文件扩展名/域名中间的点号空格，保留正常单词间空格。"""
    t = re.sub(r'\s+', ' ', str(text or '')).strip()
    t = re.sub(r'\s+([,.!?;:，。！？；：])', r'\1', t)
    return _EN_DOT_JOIN.sub(r'\1.\2', t)


def _sentences(toks, ts, offset, end, language: str = 'zh'):
    """一段里的字/词 → [[开始, 结束, 文字]]：按句末标点（含英文句号）切，过长的在逗号处再切。"""
    out, cur, st = [], '', None
    limit = LONG_EN if language == 'en' else LONG
    for i, (tk, t) in enumerate(zip(toks, ts)):
        piece = str(tk).replace('▁', ' ')
        st = offset + t if st is None else st
        cur += piece
        s = piece.rstrip()
        stop = bool(s) and s[-1] in '。！？!?'
        if not stop and s.endswith('.'):
            nxt_raw = str(toks[i + 1]) if i + 1 < len(toks) else ''
            nxt_no_space = bool(nxt_raw) and not nxt_raw.startswith(('▁', ' ')) and nxt_raw[0].isalnum()
            nxt_tk = nxt_raw.replace('▁', ' ').lstrip()
            nxt_is_lower = bool(nxt_tk) and nxt_tk[0].islower()
            nxt_is_ext = bool(nxt_tk) and bool(_EN_DOT_EXT.match(nxt_tk))
            # 排除小数、省略号、常见英文缩写、文件名/域名（agents.md / github.com）以及小写续词
            if (not s.endswith('..') and not nxt_no_space and not (nxt_tk and nxt_tk[0].isdigit())
                    and not nxt_is_lower and not nxt_is_ext and not _EN_ABBR.search(cur.strip())):
                stop = True
        if not stop and len(cur) >= limit and s and s[-1] in '，,；;':
            stop = True
        if stop:
            nxt = offset + ts[i + 1] if i + 1 < len(ts) else end
            txt = _norm_sentence_spaces(cur)
            if txt:
                out.append([round(st, 2), round(max(nxt, st), 2), txt])
            cur, st = '', None
    txt = _norm_sentence_spaces(cur)
    if txt:
        out.append([round(st, 2), round(end, 2), txt])
    return out


def clean(text: str, language: str = 'zh') -> str:
    """整理空格和标点；中文额外去掉「呃」和单独的「嗯」「额」、修正「十0」。"""
    t = _norm_sentence_spaces(text)
    if language == 'en' or (t and not re.search(r'[\u4e00-\u9fff]', t)):
        return t.lstrip(',，、 ')
    t = UH.sub('', t)
    t = FILLER.sub(lambda m: m.group(1), t)
    t = re.sub(r'(?<![\d一二三四五六七八九])十0(?!\d)', '十', t)  # 模型的数字转换偶尔写出「十0年」
    t = re.sub(r'\s+', ' ', t).strip()
    return t.lstrip('，、')


def join_unfinished(sents):
    """[[开始, 结束, 文字]]：以没说完的词结尾的句子接上下一句（见 UNFINISHED）。"""
    out = []
    for s in sents:
        if out:
            prev = out[-1]
            body = prev[2].rstrip('。')
            if (prev[2].endswith('。') and body.endswith(UNFINISHED) and s[0] - prev[1] < JOIN_NEAR
                    and len(body) + len(s[2]) <= LONG + 20):
                out[-1] = [prev[0], s[1], body + s[2]]
                continue
        out.append(list(s))
    return out


def prepare_hotwords(words, limit: int = HOTWORD_LIMIT, max_chars: int = HOTWORD_MAX_CHARS) -> list[str]:
    """整理传给 Qwen3-ASR 的高纯 Prompt 热词名单（同猛人输入法 v0.6.10：<=16 词、过滤单字/纯数字/超长句/首尾虚词）。"""
    if not words:
        return []
    raw_list = [x.strip() for x in words.split(',')] if isinstance(words, str) else list(words)
    out, seen, total_chars = [], set(), 0
    for item in raw_list:
        w = re.sub(r'[\r\n\t,，]+', ' ', str(item or '')).strip()
        if len(w) < 2 or w.isdigit():
            continue
        has_han = bool(re.search(r'[\u3400-\u4dbf\u4e00-\u9fff]', w))
        if (has_han and len(w) > 10) or (not has_han and len(w) > 16):
            continue
        if w[0] in PROMPT_EDGE_PARTICLES or w[-1] in PROMPT_EDGE_PARTICLES:
            continue
        key = w.lower()
        if key in seen:
            continue
        if len(out) >= limit or (out and total_chars + len(w) > max_chars):
            break
        seen.add(key)
        out.append(w)
        total_chars += len(w)
    return out


def _has_speech(seg) -> bool:
    """判断音频段是否包含有效声音（同猛人输入法 has_any_sound：不误杀轻声人声，严格拦纯静音与极微底噪）。"""
    import numpy as np
    if seg is None or len(seg) == 0:
        return False
    peak = float(np.max(np.abs(seg)))
    if peak < 0.0025:
        return False
    frame = SR // 50  # 20ms
    k = len(seg) // frame
    if k < 3:
        return peak >= 0.006
    peaks = np.max(np.abs(seg[:k * frame].reshape(k, frame)), axis=1)
    return int(np.sum(peaks >= 0.002)) >= 3  # 至少 60ms 有声


def _trim_edge_silence(seg):
    """裁剪音频首尾纯静音并保留前后 140ms 护边（90 百分位抗脉冲，返回 (trimmed_seg, start_idx, end_idx)）。"""
    import numpy as np
    if seg is None or len(seg) == 0:
        return seg, 0, 0
    n = len(seg)
    frame = SR // 50  # 20ms
    if n < frame:
        return seg, 0, n
    k = n // frame
    peaks = np.max(np.abs(seg[:k * frame].reshape(k, frame)), axis=1)
    tail_peak = float(np.max(np.abs(seg[k * frame:]))) if n > k * frame else 0.0
    max_peak = max(float(np.max(peaks)), tail_peak)
    if max_peak < 0.0025:
        return seg, 0, n
    active = peaks[peaks >= 0.0018]
    if tail_peak >= 0.0018:
        active = np.append(active, tail_peak)
    if len(active) == 0:
        return seg, 0, n
    active_sorted = np.sort(active)
    ref_peak = float(active_sorted[(len(active_sorted) - 1) * 9 // 10])
    thr = min(max(ref_peak * 0.04, 0.0018), 0.004)
    hit_frames = np.flatnonzero(peaks >= thr)
    first_s = int(hit_frames[0]) * frame if len(hit_frames) else None
    last_e = (int(hit_frames[-1]) + 1) * frame if len(hit_frames) else 0
    if tail_peak >= thr:
        if first_s is None:
            first_s = k * frame
        last_e = n
    if first_s is None:
        return seg, 0, n
    pad = (SR * EDGE_SILENCE_GUARD_MS) // 1000
    s = max(0, first_s - pad)
    e = min(n, last_e + pad)
    if s >= e:
        return seg, 0, n
    return seg[s:e], s, e


def _normalize_low_gain(seg):
    """对低增益人声温和归一化放大，正常音量零拷贝原样返回（同猛人输入法 v0.6.10）。"""
    import numpy as np
    if seg is None or len(seg) == 0:
        return seg
    peak = float(np.max(np.abs(seg)))
    if not (0.0025 <= peak < 0.12):
        return seg
    gain = min(0.30 / peak, 12.0)
    return np.clip(seg * gain, -0.98, 0.98).astype(np.float32, copy=False)


def _is_hotword_echo(text: str, audio_secs: float, hotwords: list[str]) -> bool:
    """精准拦截 Qwen3-ASR 把注入热词名单背诵吐出的幻觉（同猛人输入法 v0.6.10：去重热词 + 语速/短音/前缀顺序三路判定）。"""
    if len(hotwords) < 3 or not text:
        return False
    unique_lower = []
    seen = set()
    for w in hotwords:
        low = str(w or '').strip().lower()
        if low and low not in seen:
            seen.add(low)
            unique_lower.append(low)
    if len(unique_lower) < 3:
        return False

    chars = len(text)
    max_reasonable = max(24, int(max(audio_secs, 0.5) * 12))
    lower = text.lower()

    distinct_hits = 0
    leading_prefix_streak = 0
    prefix_broken = False
    last_prefix_pos = None
    for w in unique_lower:
        pos = lower.find(w)
        if pos != -1:
            distinct_hits += 1
            if not prefix_broken:
                if last_prefix_pos is None or pos >= last_prefix_pos:
                    leading_prefix_streak += 1
                    last_prefix_pos = pos
                else:
                    prefix_broken = True
        else:
            prefix_broken = True

    if distinct_hits >= 4 and chars > max_reasonable:
        return True

    hw_index = {w: idx for idx, w in enumerate(unique_lower)}
    token_matched = set()
    for tok in text.split():
        clean_tok = tok.strip('.,!?;:，。！？；：、()（）"\'').lower()
        if clean_tok in hw_index:
            token_matched.add(hw_index[clean_tok])
    if len(token_matched) >= 6 and (chars > max_reasonable or audio_secs <= 3.5 or leading_prefix_streak >= 4):
        return True

    total_segments = 0
    matched_segments = 0
    first_seg_is_hotword = False
    seg_matched = set()
    for seg in re.split(r'[\s,，、。;；.!！]+', text):
        clean_seg = seg.strip().lower()
        if not clean_seg:
            continue
        total_segments += 1
        if clean_seg in hw_index:
            if total_segments == 1:
                first_seg_is_hotword = True
            matched_segments += 1
            seg_matched.add(hw_index[clean_seg])
    prefix_echo = first_seg_is_hotword and leading_prefix_streak >= 4
    return (
        len(seg_matched) >= 4
        and total_segments > 0
        and matched_segments * 4 >= total_segments * 3
        and (chars > max_reasonable or audio_secs <= 2.5 or prefix_echo)
    )


def _strip_leading_orphan_punct(text: str) -> str:
    """剥离句首孤立标点（保留开引号、书名号与左括号）。"""
    s = str(text or '').lstrip()
    while s and s[0] in _ORPHAN_LEADING_PUNCT:
        s = s[1:].lstrip()
    return s


def _ends_with_pause_dangling(stem: str) -> bool:
    s = str(stem or '').rstrip()
    if not s:
        return False
    for suffix in PAUSE_DANGLING_SUFFIXES:
        if s.endswith(suffix):
            before = s[:-len(suffix)]
            if suffix == '根据' and before and before[-1] in '有没有无的':
                return False
            return True
    return False


def _starts_with_word_char(text: str) -> bool:
    if not text:
        return False
    c = text[0]
    return ('\u3400' <= c <= '\u4dbf') or ('\u4e00' <= c <= '\u9fff') or (c.isascii() and c.isalnum())


def _join_boundary_text(prev_text: str, next_text: str, cut_kind: str, language: str = 'zh') -> str:
    """按切分类型（forced / pause）衔接两段文本（移植自猛人输入法 segmenter/join.rs）。"""
    head = str(prev_text or '').strip()
    tail = _strip_leading_orphan_punct(next_text)
    if not head:
        return tail
    if not tail:
        return head
    is_en = (language == 'en') or not re.search(r'[\u3400-\u4dbf\u4e00-\u9fff]', head + tail)
    last = head[-1]
    stem = head[:-1]
    if cut_kind == 'forced':
        if last == '。' or (last == '.' and not head.endswith('...')):
            if not is_en:
                if stem.rstrip().endswith(TIGHT_GLUE_SUFFIXES) and _starts_with_word_char(tail):
                    return stem + tail
                return stem + '，' + tail
            return stem + ', ' + tail
        if is_en and head[-1].isascii() and tail[0].isascii():
            return head + ' ' + tail
        return head + tail
    if not is_en:
        if last in '。？' or (last in '.?' and not head.endswith('...')):
            if _ends_with_pause_dangling(stem):
                return stem + '，' + tail
            if last == '。' and stem.rstrip().endswith(UNFINISHED):
                return stem + tail
        return head + tail
    sep = ' ' if head[-1].isascii() and tail[0].isascii() else ''
    return head + sep + tail


def _split_text_sentences(text: str, language: str = 'zh') -> list[str]:
    """将无逐字时间戳的完整带标点文本拆成自然的字幕短句（规则与 _sentences 保持一致）。"""
    t = _norm_sentence_spaces(text)
    if not t:
        return []
    limit = LONG_EN if language == 'en' else LONG
    out, cur = [], ''
    for i, ch in enumerate(t):
        cur += ch
        stop = ch in '。！？!?'
        if not stop and ch == '.':
            rest = t[i + 1:]
            nxt_no_space = bool(rest) and not rest[0].isspace() and rest[0].isalnum()
            nxt_stripped = rest.lstrip()
            nxt_is_lower = bool(nxt_stripped) and nxt_stripped[0].islower()
            nxt_is_ext = bool(nxt_stripped) and bool(_EN_DOT_EXT.match(nxt_stripped))
            if (not cur.endswith('..') and not nxt_no_space and not (nxt_stripped and nxt_stripped[0].isdigit())
                    and not nxt_is_lower and not nxt_is_ext and not _EN_ABBR.search(cur.strip())):
                stop = True
        if not stop and len(cur.strip()) >= limit and ch in '，,；;':
            stop = True
        if stop:
            s = _norm_sentence_spaces(cur)
            if s:
                out.append(s)
            cur = ''
    tail = _norm_sentence_spaces(cur)
    if tail:
        if out and len(tail) < 4 and language != 'en':
            out[-1] = _norm_sentence_spaces(out[-1] + tail)
        else:
            out.append(tail)
    return out


def _voiced_span(seg, dur: float) -> tuple[float, float]:
    """找出一段音频内部真正开口到收尾的时间范围 [v0, v1]，去掉段首段尾的长静音。"""
    import numpy as np
    if dur <= 0.4 or seg is None or len(seg) == 0:
        return 0.0, max(dur, 0.0)
    frame = SR // 50  # 20ms
    k = len(seg) // frame
    if k < 5:
        return 0.0, dur
    rms = np.sqrt((seg[:k * frame].reshape(k, frame) ** 2).mean(axis=1))
    thr = max(0.004, min(float(np.percentile(rms, 15)) * 2.2, float(np.percentile(rms, 85)) * 0.25))
    idx = np.flatnonzero(rms >= thr)
    if len(idx) == 0:
        return 0.0, dur
    v0 = max(0.0, int(idx[0]) * 0.02 - 0.08)
    v1 = min(dur, (int(idx[-1]) + 1) * 0.02 + 0.12)
    return (v0, v1) if v1 - v0 >= 0.2 else (0.0, dur)


def _sent_weight(s: str) -> float:
    han = sum(1 for c in s if '\u4e00' <= c <= '\u9fff')
    words = len(re.findall(r'[A-Za-z0-9]+', s))
    return max(1.0, han + words * 1.8)


def _sentences_by_pauses(text: str, seg, offset: float, end: float, language: str = 'zh') -> list[list]:
    """为 Qwen3-ASR 等不带逐字 timestamps 的结果生成逐句时间戳：掐掉首尾静音，并将句间边界吸附到段内真实换气停顿。"""
    parts = _split_text_sentences(text, language)
    if not parts:
        return []
    dur = max(0.0, end - offset)
    v0, v1 = _voiced_span(seg, dur)
    span = max(0.2, v1 - v0)
    if len(parts) == 1:
        return [[round(offset + v0, 2), round(max(offset + v0 + 0.15, offset + v1), 2), parts[0]]]
    weights = [_sent_weight(p) for p in parts]
    total_w = sum(weights)
    pauses = [(s0, e0) for s0, e0 in quiet_runs(seg, min_len=0.08) if e0 > v0 + 0.15 and s0 < v1 - 0.15]
    out = []
    cur_start = v0
    acc_w = 0.0
    for i, (part, w) in enumerate(zip(parts, weights)):
        if i == len(parts) - 1:
            out.append([round(offset + cur_start, 2), round(max(offset + cur_start + 0.15, offset + v1), 2), part])
            break
        acc_w += w
        exp_t = v0 + span * (acc_w / total_w)
        min_t = cur_start + 0.22
        max_t = v1 - 0.20 * (len(parts) - 1 - i)
        best = None
        for ps, pe in pauses:
            mid = (ps + pe) / 2
            if ps >= min_t and pe <= max_t and abs(mid - exp_t) <= 1.5:
                score = abs(mid - exp_t) - min(pe - ps, 0.5) * 0.4
                if best is None or score < best[0]:
                    best = (score, ps, pe)
        if best is not None:
            _, ps, pe = best
            out.append([round(offset + cur_start, 2), round(max(offset + cur_start + 0.15, offset + ps), 2), part])
            cur_start = pe
        else:
            cut_t = min(max(exp_t, min_t), max(min_t, max_t))
            out.append([round(offset + cur_start, 2), round(max(offset + cur_start + 0.15, offset + cut_t), 2), part])
            cur_start = cut_t
    return out


def _iter_wav_chunks(path: Path, lo_s: float = LO_S, max_s: float = MAX_S):
    """分块流式读取 16k 单声道 WAV 并按静音切段，消除长音频整段读入 ~1GB 内存峰值。
    产出 (start_sample, end_sample, gap_sec, float32_chunk, total_frames, is_last)。"""
    import numpy as np
    max_n = int(max_s * SR)
    lo_n = int(lo_s * SR)
    win_n = int(WIN * SR)
    with wave.open(str(path), 'rb') as w:
        if w.getframerate() != SR or w.getnchannels() != 1 or w.getsampwidth() != 2:
            raise LocalAsrError('本机识别要 16k 单声道音频')
        total = w.getnframes()
        pos = 0
        buf = np.empty(0, dtype=np.float32)
        eof = False
        while pos < total:
            need = max_n - len(buf)
            if need > 0 and not eof:
                raw = w.readframes(need)
                if raw:
                    more = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
                    buf = np.concatenate((buf, more)) if len(buf) else more
                    if len(more) < need:
                        eof = True
                else:
                    eof = True
            if len(buf) == 0:
                break
            if pos + len(buf) >= total or (len(buf) <= max_n and eof):
                yield pos, pos + len(buf), 9.0, buf, total, True
                break
            seg = buf[lo_n:max_n]
            k = len(seg) // win_n
            if k <= 0:
                yield pos, pos + len(buf), 9.0, buf, total, True
                break
            energy = (seg[:k * win_n].reshape(k, win_n) ** 2).mean(axis=1)
            i = int(energy.argmin())
            quiet = min(max(float(energy[i]) * 4, 1e-7), float(np.percentile(energy, 20)) * 1.5)
            left = right = i
            while left > 0 and energy[left - 1] <= quiet:
                left -= 1
            while right < k - 1 and energy[right + 1] <= quiet:
                right += 1
            cut_rel = lo_n + ((left + right) // 2) * win_n + win_n // 2
            gap = (right - left + 1) * WIN
            chunk = buf[:cut_rel]
            buf = buf[cut_rel:]
            end = pos + cut_rel
            yield pos, end, gap, chunk, total, (end >= total)
            pos = end


def _iter_qwen_chunks(path: Path):
    """Qwen3-ASR 桌面长窗流式切段（同猛人输入法 v0.6.10：7s 内不碎切，>=900ms 句末大停顿优先切并留 200ms 尾音护边，18s 超长窗在 12~18s 强切）。
    产出 (start_sample, end_sample, gap_sec, cut_kind, float32_chunk, total_frames, is_last)。"""
    import numpy as np
    max_n = int(QWEN_MAX_S * SR)
    lo_n = int(QWEN_LO_S * SR)
    pause_min_n = int(QWEN_PAUSE_MIN_S * SR)
    frame = SR // 50          # 20ms
    pause_frames = QWEN_PAUSE_MS // 20  # 45 帧 = 900ms
    tail_pad = (SR * QWEN_TAIL_GUARD_MS) // 1000
    forced_win = SR // 20     # 50ms
    with wave.open(str(path), 'rb') as w:
        if w.getframerate() != SR or w.getnchannels() != 1 or w.getsampwidth() != 2:
            raise LocalAsrError('本机识别要 16k 单声道音频')
        total = w.getnframes()
        pos = 0
        buf = np.empty(0, dtype=np.float32)
        eof = False
        while pos < total:
            need = max_n - len(buf)
            if need > 0 and not eof:
                raw = w.readframes(need)
                if raw:
                    more = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
                    buf = np.concatenate((buf, more)) if len(buf) else more
                    if len(more) < need:
                        eof = True
                else:
                    eof = True
            if len(buf) == 0:
                break
            is_at_end = (pos + len(buf) >= total or (len(buf) <= max_n and eof))
            if is_at_end and len(buf) <= pause_min_n:
                yield pos, pos + len(buf), 9.0, 'eof', buf, total, True
                break
            # 在 [7s, min(len(buf), 18s)] 窗口内优先寻找首个 >= 900ms 句末大停顿
            k = len(buf) // frame
            peaks = np.max(np.abs(buf[:k * frame].reshape(k, frame)), axis=1)
            seg_peak = float(np.max(peaks)) if k > 0 else 0.0
            cut_rel = None
            gap = 0.0
            cut_kind = 'forced'
            if seg_peak >= 0.003:
                thr = min(max(seg_peak * 0.08, 0.002), 0.015)
                quiet = peaks < thr
                start_f = max(50, pause_min_n // frame)  # 至少 7s（且前面至少 1s）
                run_s = None
                for f_idx in range(start_f, k):
                    if quiet[f_idx]:
                        if run_s is None:
                            run_s = f_idx
                    else:
                        if run_s is not None and f_idx - run_s >= pause_frames:
                            # 向前回溯该停顿的真实起点（允许停顿从 7s 之前一点就开始）
                            real_s = run_s
                            while real_s > 50 and quiet[real_s - 1]:
                                real_s -= 1
                            if real_s * frame >= SR:
                                s_samp, e_samp = real_s * frame, f_idx * frame
                                cut_rel = min(s_samp + tail_pad, (s_samp + e_samp) // 2)
                                gap = (f_idx - real_s) * 0.02
                                cut_kind = 'pause'
                                break
                        run_s = None
                if cut_rel is None and not is_at_end and run_s is not None and k - run_s >= pause_frames:
                    real_s = run_s
                    while real_s > 50 and quiet[real_s - 1]:
                        real_s -= 1
                    if real_s * frame >= SR:
                        s_samp, e_samp = real_s * frame, k * frame
                        cut_rel = min(s_samp + tail_pad, (s_samp + e_samp) // 2)
                        gap = (k - real_s) * 0.02
                        cut_kind = 'pause'
            if cut_rel is None:
                if is_at_end:
                    yield pos, pos + len(buf), 9.0, 'eof', buf, total, True
                    break
                seg = buf[lo_n:max_n]
                fk = len(seg) // forced_win
                if fk <= 0:
                    yield pos, pos + len(buf), 9.0, 'eof', buf, total, True
                    break
                energy = (seg[:fk * forced_win].reshape(fk, forced_win) ** 2).mean(axis=1)
                idx_min = int(energy.argmin())
                q_thr = min(max(float(energy[idx_min]) * 4, 1e-7), float(np.percentile(energy, 20)) * 1.5)
                left = right = idx_min
                while left > 0 and energy[left - 1] <= q_thr:
                    left -= 1
                while right < fk - 1 and energy[right + 1] <= q_thr:
                    right += 1
                cut_rel = lo_n + ((left + right) // 2) * forced_win + forced_win // 2
                gap = (right - left + 1) * 0.05
                cut_kind = 'forced'
            chunk = buf[:cut_rel]
            buf = buf[cut_rel:]
            end = pos + cut_rel
            yield pos, end, gap, cut_kind, chunk, total, (end >= total)
            pos = end


def transcribe(wav: Path, language='zh', cancel=None, progress=lambda f, m=None: None, on_cues=lambda cues: None,
               model_dir=None, model_id: str = '', hotwords=None, priority: int = 1, locked_words=None):
    """识别 16k 单声道 wav（流式分块读取），边识别边 on_cues(这批字幕)。返回全部字幕 [{start, end, text}]。"""
    from . import cn_itn
    explicit = norm_model_id(model_id)
    mid = default_model_for(language, explicit)
    d = model_dir or find_model(mid)
    if not d and not explicit and not model_dir and language != 'en':
        alt = find_model('sensevoice')
        if alt:
            mid, d = 'sensevoice', alt
    if not d:
        raise LocalAsrError(f'本机识别模型「{MODELS[mid]["short"]}」还没有准备好')
    short = MODELS[mid]['short']
    use_hw = prepare_hotwords(hotwords) if MODELS[mid].get('supports_hotwords') else []
    hw_csv = ','.join(use_hw)
    hw_note = f'（已注入 {len(use_hw)} 个术语热词）' if use_hw else ''
    itn_locked = list(locked_words) if locked_words is not None else list(use_hw)
    prio = 1 if priority else 0
    token = object()
    _sched_acquire(
        token, prio, cancel, progress,
        '正在等待另一节本机识别完成（排队中）…' if prio else '等待当前课程完成本机识别后继续…',
    )
    _acquire_rec_use()
    try:
        progress(0.0, f'正在加载本机识别模型（{short}）{hw_note}…')
        rec = _recognizer(d, language, mid)
        out, held, held_kind = [], None, ''  # held：上一段最后一句，看下一段开头要不要接回去

        def emit(cues):
            cleaned = []
            for a0, b0, t0 in cues:
                txt = clean(t0, language)
                txt = cn_itn.normalize_text(txt, locked_words=itn_locked, language=language)
                if txt and re.search(r'\w', txt):
                    cleaned.append(dict(start=a0, end=b0, text=txt))
            if cleaned:
                out.extend(cleaned)
                on_cues(cleaned)

        if mid == 'qwen3_asr':
            chunk_iter = _iter_qwen_chunks(wav)
        else:
            def _wrapped_iter():
                for a0, b0, gap0, seg0, total0, last0 in _iter_wav_chunks(wav, lo_s=LO_S, max_s=MAX_S):
                    yield a0, b0, gap0, ('eof' if last0 else ('forced' if gap0 < JOIN_GAP else 'pause')), seg0, total0, last0
            chunk_iter = _wrapped_iter()

        idx = 0
        last_frac = 0.0
        for a, b, gap, cut_kind, seg, total, is_last in chunk_iter:
            idx += 1
            if cancel is not None and cancel.is_set():
                raise Cancelled('已取消')
            if _sched_should_yield(prio):
                _sched_release(token)
                progress(last_frac, '已为当前课程让路，等待本机识别完成…')
                _sched_acquire(token, prio, cancel)
                rec = _recognizer(d, language, mid)
            if mid == 'qwen3_asr' and not _has_speech(seg):
                if held:
                    emit([held])
                    held, held_kind = None, ''
                last_frac = min(1.0, b / max(total, 1))
                with _rec_lock:
                    _rec['used'] = time.time()
                progress(last_frac, f'本机识别中（{short}）… 第 {idx} 段（{int(last_frac * 100)}%）')
                continue
            if mid == 'qwen3_asr':
                trimmed_seg, trim_s, trim_e = _trim_edge_silence(seg)
                input_seg = _normalize_low_gain(trimmed_seg)
                seg_start_s = (a + trim_s) / SR
                seg_end_s = (a + trim_e) / SR
                align_seg = trimmed_seg
            else:
                input_seg = seg
                seg_start_s = a / SR
                seg_end_s = b / SR
                align_seg = seg
            with _infer_lock:
                s = rec.create_stream()
                if hw_csv and hasattr(s, 'set_option'):
                    s.set_option('hotwords', hw_csv)
                s.accept_waveform(SR, input_seg)
                rec.decode_stream(s)
                r = s.result
                toks, ts, text = list(r.tokens), list(r.timestamps), r.text.strip()
            prep_secs = len(input_seg) / SR
            if mid == 'qwen3_asr' and use_hw and _is_hotword_echo(text, prep_secs, use_hw):
                if cancel is not None and cancel.is_set():
                    raise Cancelled('已取消')
                log.warning('Qwen3-ASR 检出热词回声幻觉（%.1fs），自动无热词重试挽回原话：%s', prep_secs, text[:80])
                with _infer_lock:
                    s2 = rec.create_stream()
                    s2.accept_waveform(SR, input_seg)
                    rec.decode_stream(s2)
                    r2 = s2.result
                    toks, ts, text = list(r2.tokens), list(r2.timestamps), r2.text.strip()
            if toks and len(ts) == len(toks):
                sents = _sentences(toks, ts, seg_start_s, seg_end_s, language)
            elif text:
                sents = _sentences_by_pauses(text, align_seg, seg_start_s, seg_end_s, language)
            else:
                sents = []
            sents = [[s0, e0, _strip_leading_orphan_punct(t0)] for s0, e0, t0 in sents]
            sents = [x for x in sents if x[2]]
            if held and sents and (held_kind in ('forced', 'gap', 'en_dot', 'pause_dangling') or sents[0][0] - held[1] < JOIN_NEAR):
                first = sents.pop(0)
                if held_kind == 'en_dot':
                    if re.match(r'^[a-z]', first[2]):
                        body = held[2][:-1]
                        sep = ' ' if body and first[2] else ''
                        sents.insert(0, [held[0], first[1], body + sep + first[2]])
                    else:
                        emit([held])
                        sents.insert(0, first)
                elif held_kind in ('forced', 'gap'):
                    sents.insert(0, [held[0], first[1], _join_boundary_text(held[2], first[2], 'forced', language)])
                else:
                    sents.insert(0, [held[0], first[1], _join_boundary_text(held[2], first[2], 'pause', language)])
            elif held:
                emit([held])
            held, held_kind = None, ''
            if language != 'en':
                sents = join_unfinished(sents)
            if sents and not is_last:
                last = sents[-1]
                is_en_sent = (language == 'en') or not re.search(r'[\u3400-\u4dbf\u4e00-\u9fff]', last[2])
                if cut_kind == 'forced' and not last[2].endswith(('？', '?', '！', '!')):
                    if is_en_sent and last[2].endswith('.'):
                        held, held_kind = sents.pop(), 'en_dot'
                    else:
                        held, held_kind = sents.pop(), 'forced'
                elif not is_en_sent:
                    tail_ch = last[2][-1]
                    stem = last[2][:-1]
                    if tail_ch in '。？.?' and not last[2].endswith('...') and _ends_with_pause_dangling(stem):
                        held, held_kind = sents.pop(), 'pause_dangling'
                    elif tail_ch == '。' and stem.rstrip().endswith(UNFINISHED):
                        held, held_kind = sents.pop(), 'unfinished'
                    elif gap < JOIN_GAP and tail_ch not in '？?!！':
                        held, held_kind = sents.pop(), 'gap'
                elif gap < JOIN_GAP and not last[2].endswith(('？', '?', '！', '!')):
                    held, held_kind = sents.pop(), ('en_dot' if last[2].endswith('.') else 'gap')
            emit(sents)
            last_frac = min(1.0, b / max(total, 1))
            with _rec_lock:
                _rec['used'] = time.time()
            progress(last_frac, f'本机识别中（{short}）… 第 {idx} 段（{int(last_frac * 100)}%）')
        if held:
            emit([held])
    finally:
        _release_rec_use()
        _sched_release(token)
    return out


# ------------------------------------------------------- 拆分一句：找准时间 ----
# 2026-11-10 用户：拆分后下一句的开头还是上一句的「方方面面的」。以前按字数比例估拆分时间，老师语速不匀、
# 中间有停顿时会差一两秒。现在把这一句的声音再识别一遍，拿到每个字的时间，按光标前的字数对上后半句的第一个字，
# 拆在它前面那段停顿的正中间；模型不能用时退一步，在估计时间附近找最近的停顿。
SPLIT_PAD = 0.3      # 前后多取一点声音
SPLIT_MAX = 60.0     # 超过这么长的句子不重新识别（模型一次听太长认不准），只找停顿
QUIET_DB = 6.0       # 比这一段最安静的两成高不过这么多分贝，算停顿


def _clip(media_path: str, a: float, b: float):
    """取 [a, b] 秒的声音，16k 单声道。"""
    import subprocess
    import numpy as np
    from . import media
    r = subprocess.run([media.tool('ffmpeg'), '-v', 'error', '-ss', f'{a:.3f}', '-t', f'{b - a:.3f}', '-i', media_path,
                        '-vn', '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'],
                       capture_output=True, timeout=60, creationflags=media.NO_WINDOW)
    return np.frombuffer(r.stdout, np.int16).astype(np.float32) / 32768.0


def quiet_runs(x, min_len=0.05):
    """每 10 毫秒算一次音量，返回停顿 [(开始秒, 结束秒)]（相对这段声音的开头）。"""
    import numpy as np
    hop = SR // 100
    n = len(x) // hop
    if n < 3:
        return []
    db = 20 * np.log10(np.sqrt((x[:n * hop].reshape(n, hop) ** 2).mean(axis=1)) + 1e-5)
    # 停顿：比最安静的两成高不过 6 分贝，而且比响的地方（九成分位）至少低 15 分贝（整段一样响时没有停顿）
    quiet = db < min(np.percentile(db, 20) + QUIET_DB, np.percentile(db, 90) - 15)
    runs, i = [], 0
    while i < n:
        if quiet[i]:
            j = i
            while j < n and quiet[j]:
                j += 1
            if (j - i) / 100 >= min_len:
                runs.append((i / 100, j / 100))
            i = j
        else:
            i += 1
    return runs


def _chars(s: str):
    return [c for c in (s or '').lower() if c.isalnum()]  # 汉字、字母、数字（标点、空格不算）


def align_split(before: str, after: str, toks, ts):
    """光标前的文字 before、后的文字 after，对上识别出的字 → (前一个字的时间, 后半句第一个字的时间)，对不上返回 None。"""
    import difflib
    rec, rt = [], []
    for tk, t in zip(toks, ts):
        for c in str(tk).lower():
            if c.isalnum():
                rec.append(c)
                rt.append(float(t))
    user, nb = _chars(before) + _chars(after), len(_chars(before))
    if not rec or nb == 0 or nb >= len(user):
        return None
    blocks = [bl for bl in difflib.SequenceMatcher(None, user, rec, autojunk=False).get_matching_blocks() if bl.size]
    k = None
    for bl in blocks:
        if bl.a <= nb < bl.a + bl.size:
            k = bl.b + nb - bl.a
            break
    if k is None:  # 光标正好在对不上的几个字里：用后面最近的那一块往前推
        nxt = next((bl for bl in blocks if bl.a > nb), None)
        prev = [bl for bl in blocks if bl.a + bl.size <= nb]
        lo = prev[-1].b + prev[-1].size if prev else 0
        if nxt:
            k = max(lo, nxt.b - (nxt.a - nb))
        elif prev:
            k = lo + (nb - prev[-1].a - prev[-1].size)
    if k is None or k <= 0 or k >= len(rec):
        return None
    return rt[k - 1], rt[k]


def split_point(media_path: str, start: float, end: float, before: str, after: str, guess: float, language='zh') -> dict:
    """拆分 [start, end] 这一句：返回 {'t': 拆分时间, 'how': 'asr' 按字的时间 | 'quiet' 估计附近的停顿}，都找不到时 t 为 None。"""
    a, b = max(0.0, start - SPLIT_PAD), end + SPLIT_PAD
    x = _clip(media_path, a, b)
    if len(x) < SR // 10:
        return {'t': None, 'how': ''}
    runs = quiet_runs(x)
    lo, hi = start + 0.05, end - 0.05

    def inside(t):
        return t if t is not None and lo < t < hi else None
    mid = 'parakeet_en' if language == 'en' else 'sensevoice'
    d = (find_model(mid) or find_model('sensevoice')) if end - start <= SPLIT_MAX else None
    if d:
        use_mid = 'parakeet_en' if d == find_model('parakeet_en') else 'sensevoice'
        _acquire_rec_use()
        try:
            rec = _recognizer(d, language, use_mid)
            with _infer_lock:
                s = rec.create_stream()
                s.accept_waveform(SR, x)
                rec.decode_stream(s)
                toks, ts = list(s.result.tokens), list(s.result.timestamps)
            hit = align_split(before, after, toks, ts)
        except Exception as e:  # 模型出问题不影响拆分，退回找停顿
            log.warning('拆分时重新识别失败：%s', e)
            hit = None
        finally:
            _release_rec_use()
        if hit:
            p, q = hit
            gaps = [(max(s0, p + 0.1), min(e0, q + 0.15)) for s0, e0 in runs]
            gaps = [g for g in gaps if g[1] - g[0] >= 0.03]
            t = (sum(max(gaps, key=lambda g: g[1] - g[0])) / 2) if gaps else q - 0.05
            t = inside(round(a + t, 2))
            if t is not None:
                return {'t': t, 'how': 'asr'}
    near = [(abs(a + (s0 + e0) / 2 - guess), a + (s0 + e0) / 2) for s0, e0 in runs
            if e0 - s0 >= 0.15 and abs(a + (s0 + e0) / 2 - guess) <= 3]
    near = [(dist, t) for dist, t in near if inside(t) is not None]
    return {'t': round(min(near)[1], 2), 'how': 'quiet'} if near else {'t': None, 'how': ''}