"""字幕识别。

支持五种服务：
- 本机识别（Qwen3-ASR 0.6B 中文/多语支持热词、SenseVoice 轻量、Parakeet TDT 0.6B v2 英文）；
- 豆包（火山引擎），四种模型自动/指定切换；
- Google Gemini（通用多模态输出句级时间戳 JSON，或 gemini-3.5-transcribe 专用转写）；
- OpenAI（whisper-1 带逐句时间戳；gpt-transcribe / gpt-4o-transcribe 等自动切短段保证时间准确）；
- 硅基流动（OpenAI 兼容接口，按停顿切短段）。
"""
import base64
import gzip
import json
import random
import re
import struct
import tempfile
import threading
import time
import uuid
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests

from . import media
from .log import log
from .config import CACHE_DIR, PROVIDER_NAMES

RETRIES = 3
TIMEOUT = 600

# 用户 2026-10-14 用同一节已校对的 18 分钟课（带 61 个术语热词）实测后定的，按 DOUBAO_ORDER 的顺序用。
# 流式 2.0 的「峰」「级」认错最少（192 个里错 10，另外几种错 20～30）；录音文件 2.0 标准版和 1.0 极速版错法几乎一样，
# 极速版快得多，所以排在标准版前面。2026-10-15 加回录音文件 1.0 标准版：和 2.0 标准版错法几乎一样（错 28 / 29），
# 但用户的账号送了 120 小时，所以排在 2.0 标准版前面。并发版每个账号只送 1 小时、闲时版要等很久、1.0 流式不如 2.0，都去掉了。
# 流式 2.0 不加路数提速（用户要质量第一；实测 8 路能快 3 倍多，但没看出质量有没有差别，不冒险）。
DOUBAO_MODELS = {
    'stream2': {'name': '流式识别 2.0（小时版）', 'short': '流式识别 2.0', 'resource': 'volc.seedasr.sauc.duration', 'kind': 'stream',
                'note': '识别最准（交易术语认错最少）。18 分钟的课约 3 分钟。'},
    'flash':   {'name': '录音文件识别 1.0 · 极速版', 'short': '极速版 1.0', 'resource': 'volc.bigasr.auc_turbo', 'kind': 'flash',
                'note': '几秒钟就好，准确度和录音文件识别 2.0 差不多。'},
    'std1':    {'name': '录音文件识别 1.0 · 标准版', 'short': '录音文件识别 1.0', 'resource': 'volc.bigasr.auc', 'kind': 'task',
                'submit': '/auc/bigmodel/submit', 'query': '/auc/bigmodel/query',
                'note': '准确度和录音文件识别 2.0 差不多。18 分钟的课约 2 分钟。'},
    'std2':    {'name': '录音文件识别 2.0 · 标准版', 'short': '录音文件识别 2.0', 'resource': 'volc.seedasr.auc', 'kind': 'task',
                'submit': '/auc/bigmodel/submit', 'query': '/auc/bigmodel/query',
                'note': '18 分钟的课约 1 分半。'},
}
DOUBAO_ORDER = ('stream2', 'flash', 'std1', 'std2')

from .errors import AppError


class AsrError(AppError):
    default_code = 'service'


class Cancelled(AsrError):
    default_code = 'cancelled'
    strict_code = True


class QuotaError(AsrError):
    """额度用完或欠费：换下一个账号 / 模型。"""
    default_code = 'quota'
    strict_code = True


class AuthError(AsrError):
    """密钥不对，或这个账号没开通这种模型：换下一个，全都不行才报错。"""
    default_code = 'auth'
    strict_code = True


def proxies_for(settings, name):
    p = settings['providers'][name]
    if p.get('use_proxy') and settings.get('proxy'):
        return {'http': settings['proxy'], 'https': settings['proxy']}
    return None


def check_ready(settings, name):
    if name == 'local':  # 本机识别：模型没有时识别前自动准备（找猛人快传的或下载），这里不拦
        return
    p = settings['providers'][name]
    label = PROVIDER_NAMES[name]
    if name == 'doubao':
        if not doubao_accounts(p):
            raise AsrError(f'还没有填写{label}的 API Key，请到「设置」里填写')
    elif not p.get('key'):
        raise AsrError(f'还没有填写{label}的 API Key，请到「设置」里填写')


# ---------------------------------------------------------------- 文字整理 ----
NOISE = re.compile(r'<\|[^|>]*\|>|[\U0001F300-\U0001FAFF☀-➿️]')
SENTENCE = re.compile(r'[^。！？!?；;…]+[。！？!?；;…]*|[。！？!?；;…]+')
LONG_CUE = 46


def tidy(text):
    return re.sub(r'\s+', ' ', NOISE.sub('', str(text or ''))).strip()


def split_long(piece):
    if len(piece) <= LONG_CUE:
        return [piece]
    out, cur = [], ''
    for part in re.findall(r'[^，,、]+[，,、]?', piece):
        if cur and len(cur) + len(part) > LONG_CUE:
            out.append(cur.strip())
            cur = part
        else:
            cur += part
    if cur.strip():
        out.append(cur.strip())
    return out


def sentences(text):
    pieces = [x for p in SENTENCE.findall(text) if p.strip() for x in split_long(p.strip())]
    out = []
    for piece in pieces:
        out += [x.strip() for x in re.split(r'(?<=[a-z0-9\)][.])\s+(?=[A-Z"“])', piece) if x.strip()]
    merged = []
    for piece in out:
        if merged and len(piece) < 6:
            sep = ' ' if re.search(r'[A-Za-z0-9.!?"”)]$', merged[-1]) and re.match(r'[A-Za-z0-9"“(]', piece) else ''
            merged[-1] += sep + piece
        else:
            merged.append(piece)
    return merged


def cues_from(text, segments, start, end):
    """一段音频的字幕：服务给了分句时间就用，否则按句子长度把时间分下去。"""
    if segments:
        cues = []
        for seg in segments:
            try:
                a, b, t = float(seg['start']), float(seg['end']), tidy(seg.get('text'))
            except (KeyError, TypeError, ValueError):
                continue
            if t:
                cues.append({'start': round(start + a, 2), 'end': round(start + max(a, b), 2), 'text': t})
        if cues:
            return cues
    parts = sentences(text) if text else []
    if not parts:
        return []
    weights = [max(len(p), 1) for p in parts]
    total = float(sum(weights))
    cues, at = [], start
    for part, w in zip(parts, weights):
        span = (end - start) * w / total
        cues.append({'start': round(at, 2), 'end': round(at + span, 2), 'text': part})
        at += span
    return cues


def _retry_wait(attempt, retry_after=None):
    try:
        w = float(retry_after or 0)
    except ValueError:
        w = 0
    return min(30.0, w if w > 0 else (2 ** attempt) + random.random())


def _error_detail(resp):
    try:
        d = resp.json()
        e = d.get('error') if isinstance(d, dict) else None
        return str((e.get('message') if isinstance(e, dict) else e) or d.get('message') or d)[:200]
    except ValueError:
        return resp.text[:200]


# ------------------------------------------------- OpenAI 兼容（OpenAI、硅基流动）----
def openai_transcribe(settings, name, path: Path, language, cancel, prompt=''):
    p = settings['providers'][name]
    model = p.get('asr_model') or ('whisper-1' if name == 'openai' else 'Qwen/Qwen3-ASR-1.7B')
    want_segments = name == 'openai' and model == 'whisper-1'
    data = {'model': model, 'response_format': 'verbose_json' if want_segments else 'json'}
    if want_segments:
        data['timestamp_granularities[]'] = 'segment'
    if name == 'openai' and language in ('zh', 'en'):
        data['language'] = language
    if name == 'openai' and prompt:
        data['prompt'] = prompt
    url = p['base_url'].rstrip('/') + '/audio/transcriptions'
    last = None
    for attempt in range(RETRIES + 1):
        if cancel.is_set():
            raise Cancelled('已取消')
        try:
            with open(path, 'rb') as f:
                r = requests.post(url, headers={'Authorization': 'Bearer ' + p['key']}, data=data,
                                  files={'file': (path.name, f, 'audio/mpeg')}, timeout=TIMEOUT, proxies=proxies_for(settings, name))
            if r.status_code in (401, 403):
                raise AsrError(f'{PROVIDER_NAMES[name]}鉴权失败，请检查 API Key')
            if r.status_code == 402 or re.search(r'balance|quota|insufficient|余额|额度|欠费', r.text[:500], re.I) and r.status_code >= 400:
                raise AsrError(f'{PROVIDER_NAMES[name]}额度不足或欠费：' + _error_detail(r))
            if r.status_code in (429, 500, 502, 503, 504) and attempt < RETRIES:
                last = _error_detail(r)
                if cancel.wait(_retry_wait(attempt, r.headers.get('Retry-After'))):
                    raise Cancelled('已取消')
                continue
            if r.status_code >= 400:
                raise AsrError(f'{PROVIDER_NAMES[name]}识别失败（HTTP {r.status_code}）：' + _error_detail(r))
            d = r.json()
            segs = d.get('segments') if isinstance(d.get('segments'), list) else None
            return tidy(d.get('text')), segs
        except requests.RequestException as e:
            last = str(e)[:200]
            if attempt < RETRIES:
                if cancel.wait(_retry_wait(attempt)):
                    raise Cancelled('已取消')
                continue
    raise AsrError(f'连接{PROVIDER_NAMES[name]}失败：' + (last or '未知错误'))


# ------------------------------------------------------------------ Google Gemini ----
def _parse_ts(val) -> float | None:
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val or '').strip().rstrip('sS')
    if not s:
        return None
    try:
        return float(s)
    except ValueError:
        pass
    parts = s.split(':')
    if len(parts) in (2, 3):
        try:
            nums = [float(x) for x in parts]
            return nums[0] * 60 + nums[1] if len(nums) == 2 else nums[0] * 3600 + nums[1] * 60 + nums[2]
        except ValueError:
            return None
    return None


def _parse_gemini_segments(raw_text: str, chunk_dur: float):
    txt = str(raw_text or '').strip()
    if not txt:
        return '', None
    m = re.search(r'```(?:json)?\s*([\s\S]*?)```', txt, re.I)
    cand = m.group(1).strip() if m else txt
    data = None
    for s in (cand, txt):
        try:
            data = json.loads(s)
            break
        except ValueError:
            pass
    if data is None:
        m2 = re.search(r'(\{[\s\S]*\}|\[[\s\S]*\])', cand)
        if m2:
            try:
                data = json.loads(m2.group(1))
            except ValueError:
                data = None
    items = data.get('segments') if isinstance(data, dict) else (data if isinstance(data, list) else None)
    if isinstance(items, list):
        segs = []
        cap = max(float(chunk_dur or 0), 0.1) if chunk_dur else 36000.0
        for it in items:
            if not isinstance(it, dict):
                continue
            t = tidy(it.get('text') or it.get('transcript'))
            a = _parse_ts(it.get('start'))
            b = _parse_ts(it.get('end'))
            if not t:
                continue
            if a is None or b is None:
                segs = []
                break
            a = max(0.0, min(a, cap))
            b = max(a, min(b, cap))
            segs.append({'start': a, 'end': b, 'text': t})
        if segs:
            return ' '.join(s['text'] for s in segs), segs
    return tidy(txt), None


def _gemini_error(r):
    if r.status_code in (401, 403):
        return AsrError('Gemini 鉴权失败，请检查 API Key')
    if r.status_code == 402 or r.status_code == 429 or re.search(r'quota|resource_exhausted|balance|billing', r.text[:500], re.I):
        return AsrError('Gemini 额度不足或请求过于频繁：' + _error_detail(r))
    return AsrError(f'Gemini 识别失败（HTTP {r.status_code}）：' + _error_detail(r))


def _gemini_transcribe_dedicated(settings, path: Path, model: str, language: str, cancel, words=None):
    p = settings['providers']['gemini']
    proxies = proxies_for(settings, 'gemini')
    headers = {'x-goog-api-key': p['key'], 'Content-Type': 'application/json'}
    tcfg = {'mode': {'type': 'verbatim', 'timestamp_granularities': ['word']}}
    if words:
        # Gemini 3.5 Transcribe 规定 custom_vocabulary 与 timestamp_granularities 互斥，保留词表时只留语言提示
        pass
    if language in ('zh', 'en'):
        tcfg['language_codes'] = ['zh-CN' if language == 'zh' else 'en-US']
    b64 = base64.b64encode(path.read_bytes()).decode('ascii')
    url = 'https://generativelanguage.googleapis.com/v1beta/interactions'
    uploaded_name = ''

    def call_with_input(inp):
        body = {'model': f'models/{model}', 'input': inp, 'generation_config': {'transcription_config': tcfg}}
        last = None
        for attempt in range(RETRIES + 1):
            if cancel.is_set():
                raise Cancelled('已取消')
            try:
                r = requests.post(url, json=body, headers=headers, timeout=TIMEOUT, proxies=proxies)
                if r.status_code in (429, 500, 502, 503, 504) and attempt < RETRIES:
                    last = _error_detail(r)
                    if cancel.wait(_retry_wait(attempt, r.headers.get('Retry-After'))):
                        raise Cancelled('已取消')
                    continue
                return r
            except requests.RequestException as e:
                last = str(e)[:200]
                if attempt < RETRIES:
                    if cancel.wait(_retry_wait(attempt)):
                        raise Cancelled('已取消')
                    continue
        raise AsrError('连接 Gemini 失败：' + (last or '未知错误'))

    try:
        r = call_with_input([{'type': 'audio', 'data': b64, 'mime_type': 'audio/mp3'}])
        if r.status_code == 400 and re.search(r'file_uri|upload|inline|unsupported', r.text[:400], re.I):
            up = requests.post(
                'https://generativelanguage.googleapis.com/upload/v1beta/files?uploadType=media',
                data=path.read_bytes(),
                headers={'x-goog-api-key': p['key'], 'Content-Type': 'audio/mp3', 'X-Goog-Upload-Protocol': 'raw'},
                timeout=TIMEOUT, proxies=proxies,
            )
            if up.status_code >= 400:
                raise _gemini_error(up)
            finfo = up.json().get('file') or up.json()
            uploaded_name = finfo.get('name') or ''
            furi = finfo.get('uri') or ''
            if not furi:
                raise AsrError('Gemini 上传音频失败：未返回 file uri')
            r = call_with_input([{'type': 'audio', 'uri': furi, 'mime_type': 'audio/mp3'}])
        if r.status_code >= 400:
            raise _gemini_error(r)
        d = r.json()
        text = d.get('output_text') or ''
        if not text:
            for key in ('outputs', 'steps'):
                for item in d.get(key) or []:
                    if isinstance(item, dict):
                        if item.get('text'):
                            text += (' ' if text else '') + str(item['text'])
                        for c in item.get('content') or []:
                            if isinstance(c, dict) and c.get('text'):
                                text += (' ' if text else '') + str(c['text'])
        return tidy(text), None
    finally:
        if uploaded_name:
            try:
                requests.delete(f'https://generativelanguage.googleapis.com/v1beta/{uploaded_name}',
                                headers={'x-goog-api-key': p['key']}, timeout=20, proxies=proxies)
            except Exception:
                pass


def gemini_transcribe(settings, path: Path, language, cancel, teacher=None, title='', chunk_dur=0.0):
    p = settings['providers']['gemini']
    model = str(p.get('asr_model') or 'gemini-4-hydrogen').strip()
    if model.lower().startswith('models/'):
        model = model[7:]
    words = []
    if teacher:
        from .llm import parse_terms
        words, _h, _f = parse_terms(teacher.get('terms'))
    if 'transcribe' in model.lower():
        return _gemini_transcribe_dedicated(settings, path, model, language, cancel, words=words)

    from .llm import _gemini_thinking_level
    lang_desc = 'English' if language == 'en' else ('中文（简体）' if language == 'zh' else 'the spoken language')
    hint_terms = f"\nDomain glossary / proper nouns for reference: {', '.join(words[:100])}" if words else ''
    hint_title = f"\nLesson title: {title}" if title else ''
    dur_hint = f' (audio duration is about {chunk_dur:.1f} seconds)' if chunk_dur else ''
    prompt = (
        f'Transcribe this audio verbatim in {lang_desc}.{dur_hint} Do NOT translate, summarize, or paraphrase. '
        'Split naturally into sentence-level subtitle segments with accurate start and end timestamps in seconds relative to the start of this audio clip. '
        'If the clip is silent or has no speech, return {"segments":[]}. '
        'Output strict JSON only: {"segments":[{"start":0.0,"end":3.5,"text":"..."}]}.'
        f'{hint_title}{hint_terms}'
    )
    gen_cfg = {'responseMimeType': 'application/json', 'temperature': 0.1}
    t_level = _gemini_thinking_level(model, 'low')
    if t_level:
        gen_cfg['thinkingConfig'] = {'thinkingLevel': t_level}
    b64 = base64.b64encode(path.read_bytes()).decode('ascii')
    body = {
        'contents': [{'role': 'user', 'parts': [{'inline_data': {'mime_type': 'audio/mp3', 'data': b64}}, {'text': prompt}]}],
        'generationConfig': gen_cfg,
    }
    url = f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent'
    headers = {'x-goog-api-key': p['key'], 'Content-Type': 'application/json'}
    proxies = proxies_for(settings, 'gemini')
    last = None
    for attempt in range(RETRIES + 1):
        if cancel.is_set():
            raise Cancelled('已取消')
        try:
            r = requests.post(url, json=body, headers=headers, timeout=TIMEOUT, proxies=proxies)
            if r.status_code in (429, 500, 502, 503, 504) and attempt < RETRIES:
                last = _error_detail(r)
                if cancel.wait(_retry_wait(attempt, r.headers.get('Retry-After'))):
                    raise Cancelled('已取消')
                continue
            if r.status_code >= 400:
                raise _gemini_error(r)
            d = r.json()
            raw = ''
            for c in d.get('candidates') or []:
                for part in (c.get('content') or {}).get('parts') or []:
                    if part.get('text') and not part.get('thought'):
                        raw += str(part['text'])
            return _parse_gemini_segments(raw, chunk_dur)
        except requests.RequestException as e:
            last = str(e)[:200]
            if attempt < RETRIES:
                if cancel.wait(_retry_wait(attempt)):
                    raise Cancelled('已取消')
                continue
    raise AsrError('连接 Gemini 失败：' + (last or '未知错误'))


# ------------------------------------------------------------------ 豆包 ----
DOUBAO_OK, DOUBAO_SILENT, DOUBAO_RUNNING, DOUBAO_QUEUED = '20000000', '20000003', '20000001', '20000002'


def doubao_headers(p, resource, request_id=None, sequence=True):
    h = {'X-Api-Resource-Id': resource, 'X-Api-Request-Id': request_id or str(uuid.uuid4())}
    if sequence:
        h['X-Api-Sequence'] = '-1'
    if p.get('key'):
        h['X-Api-Key'] = p['key']                       # 新版控制台
    else:
        h['X-Api-App-Key'] = p.get('app_id', '')        # 旧版控制台
        h['X-Api-Access-Key'] = p.get('access_token', '')
    return h


def doubao_request_body(p, language, audio, context=''):
    req = {'model_name': 'bigmodel', 'enable_itn': True, 'enable_punc': True, 'show_utterances': True}
    if context:
        req['corpus'] = {'context': context}
    if p.get('enable_ddc'):
        req['enable_ddc'] = True
    if language in ('zh', 'en'):
        audio = dict(audio, language='zh-CN' if language == 'zh' else 'en-US')
    return {'user': {'uid': 'mengren-zimu'}, 'audio': audio, 'request': req}


QUOTA_WORDS = r'quota|balance|insufficient|exhaust|arrear|overdue|额度|余额|欠费|用完|用尽|耗尽|不足'


def doubao_check(code, message):
    if code in ('', DOUBAO_OK):
        return
    if re.search(QUOTA_WORDS, message or '', re.I):
        raise QuotaError('豆包额度不足或账户欠费：' + message)
    if code.startswith('450000') and re.search(r'auth|key|token|permission|resource|unauthor|grant', message or '', re.I):
        raise AuthError('豆包鉴权失败：请检查 API Key，以及是否已在控制台开通所选模型（' + message[:80] + '）')
    raise AsrError(f'豆包识别失败（{code}）：{(message or "")[:160]}')


class _ServerHiccup(AsrError):
    """豆包服务端内部临时出错（55 开头的错误码，例如 55000000 remote or network error）：重发这一段就好。"""


def _stream_error(code, message):
    """流式识别数据流中途收到的错误帧。55 开头、又不是额度问题的，交给 doubao_stream 只重发这一段。"""
    if str(code).startswith('55') and not re.search(QUOTA_WORDS, message or '', re.I):
        raise _ServerHiccup(f'豆包识别失败（{code}）：{(message or "")[:160]}')
    doubao_check(code, message)


def doubao_denied(message, model):
    """HTTP 401 / 403：多半是密钥不对或没开通，但额度用完时也可能这样回，看说明文字分开。"""
    if re.search(QUOTA_WORDS, message or '', re.I):
        return QuotaError('豆包额度不足或账户欠费：' + (message or '')[:160])
    return AuthError(f'豆包鉴权失败：请检查 API Key，以及是否已开通「{DOUBAO_MODELS[model]["name"]}」（{(message or "")[:80]}）')


def doubao_accounts(p):
    """主账号 + 备用账号 → [{id, name, key, app_id, access_token}]，没填密钥的不算。"""
    out = []
    if p.get('key') or (p.get('app_id') and p.get('access_token')):
        out.append({'id': 'main', 'name': (p.get('name') or '').strip() or '账号 1',
                    'key': p.get('key', ''), 'app_id': p.get('app_id', ''), 'access_token': p.get('access_token', '')})
    for a in p.get('more_keys') or []:
        if isinstance(a, dict) and a.get('id') and a.get('key'):
            out.append({'id': a['id'], 'name': (a.get('name') or '').strip() or f'账号 {len(out) + 1}',
                        'key': a['key'], 'app_id': '', 'access_token': ''})
    return out


def doubao_pick(p):
    """用户选定的一种模型（设置「豆包语音 → 用哪种模型」或这次生成字幕时选的）；空字符串 = 按 DOUBAO_ORDER 自动换。"""
    return p.get('pick') if p.get('pick') in DOUBAO_MODELS else ''


def doubao_account_id(p, want):
    """'auto' / 账号 id / 名字 / 第几个（1 是账号 1）→ 账号 id；'' = 自动（按列表顺序换）；找不到返回 None。"""
    w = str(want or '').strip()
    if not w or w == 'auto':
        return ''
    for i, a in enumerate(doubao_accounts(p), 1):
        if w in (a['id'], a['name'], str(i)):
            return a['id']
    return None


def doubao_plan(p):
    """要依次试的 (账号, 模型)：每种模型先把所有账号的用完，再换下一种（质量好的尽量多用）；跳过标记了用完的。
    选定了一种模型时只用这一种（账号照样换），**不换别的模型**：2026-10-17 流式 2.0 超出免费额度后按量扣费、账户欠费，
    用户要自己控制每次用哪种。"""
    spent = p.get('spent') or {}
    accounts = doubao_accounts(p)
    one = p.get('pick_account') or ''  # 用户选定的账号（2026-10-17）：只用这一个，不换别的账号；账号删了就当自动
    if one and any(a['id'] == one for a in accounts):
        accounts = [a for a in accounts if a['id'] == one]
    pick = doubao_pick(p)
    return [(a, m) for m in ((pick,) if pick else DOUBAO_ORDER) for a in accounts if f"{a['id']}|{m}" not in spent]


def with_account(settings, account, model):
    """一份只换了豆包账号和模型的设置（浅拷贝，不改原来的）。"""
    out = dict(settings, providers=dict(settings['providers']))
    out['providers']['doubao'] = dict(settings['providers']['doubao'], model=model, key=account['key'],
                                      app_id=account['app_id'], access_token=account['access_token'])
    return out


def mark_spent(settings, account, model):
    """记下这个账号的这种模型用完了（设置文件，软件和命令行共用），以后跳过，直到用户在设置里点「重新启用」。"""
    from . import config
    key = f"{account['id']}|{model}"
    day = time.strftime('%Y-%m-%d')
    settings['providers']['doubao'].setdefault('spent', {})[key] = day  # 这次运行接下来的课也跳过
    try:
        config.update_doubao_spent(key, day)
    except Exception:
        log.warning('记录豆包额度用完失败', exc_info=True)


def doubao_utterances(data):
    result = data.get('result') if isinstance(data, dict) else None
    if isinstance(result, list):
        result = result[0] if result else None
    if not isinstance(result, dict):
        return '', None
    segs = [{'start': u['start_time'] / 1000.0, 'end': u['end_time'] / 1000.0, 'text': u.get('text')}
            for u in (result.get('utterances') or [])
            if isinstance(u, dict) and isinstance(u.get('start_time'), (int, float)) and isinstance(u.get('end_time'), (int, float))]
    return tidy(result.get('text')), segs or None


def doubao_flash(settings, path: Path, language, cancel, context=''):
    p = settings['providers']['doubao']
    body = doubao_request_body(p, language, {'data': base64.b64encode(path.read_bytes()).decode(), 'format': 'mp3'}, context)
    url = p['base_url'].rstrip('/') + '/auc/bigmodel/recognize/flash'
    last = None
    for attempt in range(RETRIES + 1):
        if cancel.is_set():
            raise Cancelled('已取消')
        try:
            r = requests.post(url, json=body, headers=doubao_headers(p, DOUBAO_MODELS['flash']['resource']), timeout=TIMEOUT,
                              proxies=proxies_for(settings, 'doubao'))
            code, msg = r.headers.get('X-Api-Status-Code', ''), r.headers.get('X-Api-Message', '')
            if r.status_code in (401, 403):
                raise doubao_denied(msg or _error_detail(r), 'flash')
            if code == DOUBAO_SILENT:
                return '', None
            if (code.startswith('55') or r.status_code in (429, 500, 502, 503, 504)) and attempt < RETRIES:
                last = f'{code} {msg}'
                if cancel.wait(_retry_wait(attempt)):
                    raise Cancelled('已取消')
                continue
            doubao_check(code, msg or _error_detail(r))
            if r.status_code >= 400:
                raise AsrError(f'豆包识别失败（HTTP {r.status_code}）：' + _error_detail(r))
            return doubao_utterances(r.json())
        except requests.RequestException as e:
            last = str(e)[:200]
            if attempt < RETRIES:
                if cancel.wait(_retry_wait(attempt)):
                    raise Cancelled('已取消')
                continue
    raise AsrError('连接豆包失败：' + (last or '未知错误'))


# 流式识别（bigmodel_nostream）的二进制协议：4 字节头 + 4 字节长度 + gzip 负载
def _frame(msg_type, flags, serial, payload: bytes) -> bytes:
    body = gzip.compress(payload)
    return bytes([0x11, (msg_type << 4) | flags, (serial << 4) | 0x1, 0x00]) + struct.pack('>I', len(body)) + body


def _parse_frame(raw):
    if not isinstance(raw, (bytes, bytearray)) or len(raw) < 4:
        raise AsrError('豆包流式识别返回了空帧或截断帧')
    header_size = (raw[0] & 0x0F) * 4
    if header_size < 4 or len(raw) < header_size:
        raise AsrError('豆包流式识别返回的帧头不完整')
    msg_type, flags = raw[1] >> 4, raw[1] & 0x0F
    compress = raw[2] & 0x0F
    pos = header_size
    if msg_type == 0x0F:
        if len(raw) < pos + 8:
            raise AsrError('豆包流式识别返回的错误帧不完整')
        code, size = struct.unpack('>II', raw[pos:pos + 8])
        msg = raw[pos + 8:pos + 8 + size]
        try:
            msg = gzip.decompress(msg) if compress == 1 else msg
        except OSError:
            pass
        return 'error', flags, {'code': str(code), 'message': msg.decode('utf-8', 'replace')}
    if flags & 0x01:
        pos += 4  # sequence
    if len(raw) < pos + 4:
        raise AsrError('豆包流式识别返回的数据长度字段不完整')
    size = struct.unpack('>I', raw[pos:pos + 4])[0]
    if len(raw) < pos + 4 + size:
        raise AsrError('豆包流式识别返回的数据帧被截断')
    payload = raw[pos + 4:pos + 4 + size]
    if compress == 1:
        try:
            payload = gzip.decompress(payload)
        except OSError as e:
            raise AsrError(f'豆包流式识别返回的数据解压失败：{e}')
    try:
        return 'response', flags, json.loads(payload.decode('utf-8') or '{}')
    except ValueError as e:
        raise AsrError(f'豆包流式识别返回的 JSON 无法解析：{e}')


def doubao_stream(settings, wav: Path, start: float, end: float, language, cancel, context='', on_progress=None):
    """流式识别一段音频。on_progress(0~1)：这一段发送了多少。"""
    import socket
    import websocket  # websocket-client
    p = settings['providers']['doubao']
    model = DOUBAO_MODELS[p['model']]
    url = p['base_url'].replace('https://', 'wss://').rstrip('/') + '/sauc/bigmodel_nostream'
    headers = doubao_headers(p, model['resource'], sequence=False)
    headers['X-Api-Connect-Id'] = headers.pop('X-Api-Request-Id')
    speed = max(1.0, float(p.get('stream_speed') or 8))
    packet_seconds = 0.2
    with wave.open(str(wav), 'rb') as w:
        rate = w.getframerate()
        w.setpos(int(start * rate))
        pcm = w.readframes(int((end - start) * rate))
    step = int(rate * packet_seconds) * 2
    body = doubao_request_body(p, language, {'format': 'pcm', 'codec': 'raw', 'rate': 16000, 'bits': 16, 'channel': 1}, context)
    last_err = None
    for attempt in range(RETRIES + 1):
        if cancel.is_set():
            raise Cancelled('已取消')
        try:
            ws = websocket.create_connection(url, header=[f'{k}: {v}' for k, v in headers.items()], timeout=60,
                                             **_ws_proxy(settings))
        except websocket.WebSocketBadStatusException as e:
            if e.status_code in (401, 403):
                raise doubao_denied(str(e), p['model'])
            last_err = str(e)[:200]
            if cancel.wait(_retry_wait(attempt)):
                raise Cancelled('已取消')
            continue
        except (OSError, websocket.WebSocketException) as e:
            last_err = str(e)[:200]
            if cancel.wait(_retry_wait(attempt)):
                raise Cancelled('已取消')
            continue
        stop_send = threading.Event()
        sender = None
        send_err = [None]
        retry_wait_s = None

        def _recv_frame():
            deadline = time.monotonic() + 60.0
            while True:
                if cancel.is_set():
                    raise Cancelled('已取消')
                if send_err[0] is not None:
                    raise send_err[0]
                try:
                    return ws.recv()
                except (websocket.WebSocketTimeoutException, socket.timeout):
                    if send_err[0] is not None:
                        raise send_err[0]
                    if time.monotonic() >= deadline:
                        raise
                    continue

        try:
            if hasattr(ws, 'settimeout'):
                ws.settimeout(2.0)  # 短超时轮询，确保 ws.recv() 及时响应取消
            latest = {}
            ws.send_binary(_frame(0x1, 0x0, 0x1, json.dumps(body).encode()))
            kind, _, data = _parse_frame(_recv_frame())
            if kind == 'error':
                _stream_error(data['code'], data['message'])
            total = max(len(pcm), 1)

            # 发送和接收分开：以前每发一包都要等服务端回一包，实际只有一两倍速，长视频进度又不动，看起来像卡住了
            def send():
                try:
                    for i in range(0, total, step):
                        if cancel.is_set() or stop_send.is_set():
                            return
                        last = i + step >= len(pcm)
                        ws.send_binary(_frame(0x2, 0x2 if last else 0x0, 0x0, pcm[i:i + step]))
                        if on_progress:
                            on_progress(min(1.0, (i + step) / total))
                        if not last:
                            if stop_send.wait(packet_seconds / speed) or cancel.is_set():
                                return
                except (OSError, websocket.WebSocketException) as e:
                    if not stop_send.is_set() and not cancel.is_set():
                        send_err[0] = e
                        try:
                            ws.close()
                        except Exception:
                            pass
            sender = threading.Thread(target=send, daemon=True, name='doubao-send')
            sender.start()
            while True:
                if cancel.is_set():
                    raise Cancelled('已取消')
                kind, flags, data = _parse_frame(_recv_frame())
                if kind == 'error':
                    _stream_error(data['code'], data['message'])
                if data.get('result'):
                    latest = data
                if flags & 0x02:  # 最后一包的结果
                    break
            return doubao_utterances(latest)
        except _ServerHiccup as e:
            # 服务端临时出错：只重发这一段（别的段照常），不用整节课从头识别。重试完还不行就报原来的错（可重试）
            log.warning('豆包流式识别 %.0f~%.0f 秒这一段服务端出错，第 %d 次重发：%s', start, end, attempt + 1, e)
            if attempt >= RETRIES:
                raise
            retry_wait_s = _retry_wait(attempt + 2)
        except (OSError, websocket.WebSocketException) as e:
            last_err = str(e)[:200]
            if attempt < RETRIES:
                retry_wait_s = _retry_wait(attempt)
        finally:
            stop_send.set()
            try:
                ws.close()
            except Exception:
                pass
            if sender is not None and sender.is_alive():
                sender.join(timeout=2.0)
        if retry_wait_s is not None:
            if cancel.wait(retry_wait_s):
                raise Cancelled('已取消')
            continue
    raise AsrError('连接豆包流式识别失败：' + (last_err or '未知错误'))


def _ws_proxy(settings):
    if not (settings['providers']['doubao'].get('use_proxy') and settings.get('proxy')):
        return {}
    from urllib.parse import urlparse
    u = urlparse(settings['proxy'])
    return {'http_proxy_host': u.hostname, 'http_proxy_port': u.port or 80, 'proxy_type': 'http'}


def doubao_task(settings, mp3: Path, language, cancel, context=''):
    """录音文件识别 1.0 / 2.0 标准版：提交（直接带 base64 音频）→ 轮询结果。"""
    p = settings['providers']['doubao']
    model = DOUBAO_MODELS[p['model']]
    base = p['base_url'].rstrip('/')
    task_id = str(uuid.uuid4())
    body = doubao_request_body(p, language, {'data': base64.b64encode(mp3.read_bytes()).decode(), 'format': 'mp3'}, context)
    last = None
    for attempt in range(RETRIES + 1):
        if cancel.is_set():
            raise Cancelled('已取消')
        try:
            r = requests.post(base + model['submit'], json=body, headers=doubao_headers(p, model['resource'], task_id), timeout=TIMEOUT,
                              proxies=proxies_for(settings, 'doubao'))
        except requests.RequestException as e:
            last = str(e)[:200]
            if cancel.wait(_retry_wait(attempt)):
                raise Cancelled('已取消')
            continue
        code, msg = r.headers.get('X-Api-Status-Code', ''), r.headers.get('X-Api-Message', '')
        if r.status_code in (401, 403):
            raise doubao_denied(msg or _error_detail(r), p['model'])
        if (code.startswith('55') or r.status_code in (429, 500, 502, 503, 504)) and attempt < RETRIES:
            last = f'{code} {msg}'
            if cancel.wait(_retry_wait(attempt)):
                raise Cancelled('已取消')
            continue
        doubao_check(code, msg or r.text[:200])
        if r.status_code >= 400:
            raise AsrError(f'豆包提交任务失败（HTTP {r.status_code}）：' + _error_detail(r))
        break
    else:
        raise AsrError('连接豆包失败：' + (last or '未知错误'))
    started, wait, errors = time.time(), 3, 0
    while True:
        if cancel.wait(wait):
            raise Cancelled('已取消')
        wait = min(10, wait * 1.5)
        try:
            r = requests.post(base + model['query'], json={}, headers=doubao_headers(p, model['resource'], task_id, sequence=False),
                              timeout=60, proxies=proxies_for(settings, 'doubao'))
        except requests.RequestException as e:
            errors += 1
            if errors > RETRIES:
                raise AsrError('查询豆包识别结果失败：' + str(e)[:200])
            continue
        code, msg = r.headers.get('X-Api-Status-Code', ''), r.headers.get('X-Api-Message', '')
        if r.status_code in (401, 403):
            raise doubao_denied(msg or _error_detail(r), p['model'])
        if code == DOUBAO_OK:
            return doubao_utterances(r.json())
        if code == DOUBAO_SILENT:
            return '', None
        if code in (DOUBAO_RUNNING, DOUBAO_QUEUED):
            errors = 0
        else:
            doubao_check(code, msg or r.text[:200])
            if r.status_code >= 500 or r.status_code == 429:
                errors += 1
                if errors > RETRIES:
                    raise AsrError(f'查询豆包识别结果失败（HTTP {r.status_code}）：' + _error_detail(r))
            elif r.status_code >= 400:
                raise AsrError(f'查询豆包识别结果失败（HTTP {r.status_code}）：' + _error_detail(r))
            elif not code:
                errors += 1
                if errors > RETRIES:
                    raise AsrError('查询豆包识别结果失败：服务端未返回状态码')
        if time.time() - started > 3 * 3600:
            raise AsrError('豆包 3 小时还没识别完，请稍后重新生成字幕')


# --------------------------------------------------------------- 总流程 ----
def chunk_plan(name, settings):
    """(目标段长, 最长段长, 并发数)"""
    if name == 'openai':
        model = (settings['providers']['openai'].get('asr_model') or 'whisper-1').strip()
        return (600, 900, 3) if model == 'whisper-1' else (30, 50, 3)
    if name == 'gemini':
        model = (settings['providers']['gemini'].get('asr_model') or 'gemini-4-hydrogen').strip().lower()
        return (300, 480, 2) if 'transcribe' in model else (180, 240, 3)
    if name == 'siliconflow':
        return 20, 40, 3
    kind = DOUBAO_MODELS[settings['providers']['doubao']['model']]['kind']
    if kind == 'stream':
        return 300, 540, 2  # 长视频切成几段，两段同时发
    if kind == 'task':
        return 1200, 1800, 3  # 标准版：20 分钟左右一段（18 分钟的课一次发完，和实测一样）
    return 300, 540, 3  # 极速版


def asr_context(teacher, title, language):
    """术语表和老师背景 → 各服务能读的形式：(豆包 corpus.context, Whisper prompt, 直接替换表)。"""
    from .llm import parse_terms
    if not teacher:
        return '', '', []
    words, _hints, fixes = parse_terms(teacher.get('terms'))
    if words:  # 豆包「热词直传」
        doubao = json.dumps({'hotwords': [{'word': w} for w in words[:1000]]}, ensure_ascii=False)
    else:
        bg = '。'.join(x for x in (title, teacher.get('name'), teacher.get('about')) if x)[:700]
        doubao = json.dumps({'context_type': 'dialog_ctx', 'context_data': [{'text': bg}]}, ensure_ascii=False) if bg else ''
    lead = ('Glossary: ' if language == 'en' else '术语：') + ('、' if language != 'en' else ', ').join(words)
    prompt = (lead[:200] + ('. ' if language == 'en' else '。') + (title or '')) if words else (title or '')
    return doubao, prompt[-240:], fixes


class _Stop:
    """一次识别尝试自己的「停止」：用户取消也算停止；某一段失败时只停这一次，换账号或模型后还能接着识别。"""

    def __init__(self, outer):
        self.outer, self.own = outer, threading.Event()

    def is_set(self):
        return self.outer.is_set() or self.own.is_set()

    def set(self):
        self.own.set()

    def wait(self, timeout=None):
        if self.is_set():
            return True
        if timeout is None:
            while not self.is_set():
                self.own.wait(0.2)
            return True
        deadline = time.monotonic() + max(0.0, float(timeout))
        while not self.is_set():
            left = deadline - time.monotonic()
            if left <= 0:
                return False
            self.own.wait(min(left, 0.2))
        return True


def recognise(media_path, duration, provider, language, settings, cancel, progress, on_cues, teacher=None, title='', local_priority=1):
    """生成整段字幕。progress(fraction, message, extra=None)；on_cues(list) 按顺序收到每段的字幕。
    豆包按 doubao_plan 依次试「账号 × 模型」：额度用完（记下来，以后跳过）或没开通就换下一个，从头重新识别，
    换之前 on_cues(None) 表示前面收到的作废。识别完 progress 的 extra = {'used': 用的哪个, 'notes': [换过的原因]}。"""
    check_ready(settings, provider)
    if provider == 'local':
        return recognise_local(media_path, duration, language, settings, cancel, progress, on_cues, teacher, title,
                               local_priority=local_priority)
    if provider != 'doubao':
        cues = _recognise_once(media_path, duration, provider, language, settings, cancel, progress, on_cues, teacher, title)
        used_model = settings['providers'][provider].get('asr_model') or ''
        progress(1.0, '识别完成', {'used': used_model} if used_model else None)
        return cues
    plan = doubao_plan(settings['providers']['doubao'])
    pick = doubao_pick(settings['providers']['doubao'])
    one = [a for a in doubao_accounts(settings['providers']['doubao']) if a['id'] == settings['providers']['doubao'].get('pick_account')]
    if not plan and one:
        raise QuotaError(f'豆包额度不足或账户欠费：选定的账号「{one[0]["name"]}」'
                         + (f'的「{DOUBAO_MODELS[pick]["name"]}」' if pick else '的几种模型都')
                         + '标记成用完了。可以换一个账号或模型，或充值、买了资源包以后到「设置 → 豆包语音」点「重新启用」')
    if not plan and pick:
        raise QuotaError(f'豆包额度不足或账户欠费：选定的「{DOUBAO_MODELS[pick]["name"]}」在所有账号上都标记成用完了。'
                         '可以换一种模型，或充值、买了资源包以后到「设置 → 豆包语音」点「重新启用」')
    if not plan:
        raise QuotaError('豆包额度不足或账户欠费：所有账号的几种识别模型都标记成用完了。'
                         '充值或买了资源包以后，到「设置 → 豆包语音」点「重新启用」')
    notes, quota = [], False
    for k, (account, model) in enumerate(plan):
        used = f"{account['name']} · {DOUBAO_MODELS[model]['short']}"
        got = []

        def cues_in(cues):
            got.append(1)
            on_cues(cues)
        try:
            cues = _recognise_once(media_path, duration, provider, language, with_account(settings, account, model),
                                   _Stop(cancel), progress, cues_in, teacher, title)
            progress(1.0, '识别完成', {'used': used, 'notes': notes})
            return cues
        except (QuotaError, AuthError) as e:
            if cancel.is_set():
                raise Cancelled('已取消')
            if isinstance(e, QuotaError):
                quota = True
                mark_spent(settings, account, model)
                notes.append(f'{used} 的额度用完了')
            else:
                notes.append(f'{used} 用不了（没开通这种模型，或密钥不对）')
            log.warning('豆包识别：%s，换下一个。%s', notes[-1], str(e)[:200])
            if got:
                on_cues(None)
            if k + 1 < len(plan):
                a2, m2 = plan[k + 1]
                progress(0.0, f"{notes[-1]}，换成 {a2['name']} · {DOUBAO_MODELS[m2]['short']} 重新识别…")
    if quota:
        raise QuotaError('豆包额度不足或账户欠费：' + '；'.join(notes) + '。充值或买了资源包以后，到「设置 → 豆包语音」点「重新启用」')
    raise AuthError('豆包鉴权失败：' + '；'.join(notes) + '。请检查 API Key，以及在火山引擎控制台「豆包语音 → 开通管理」里开通了这几种模型')


def recognise_local(media_path, duration, language, settings, cancel, progress, on_cues, teacher=None, title='', local_priority=1):
    """本机识别（中文默认 Qwen3-ASR 0.6B 支持术语热词 / 可切换 SenseVoice / 英文 Parakeet，见 local_asr）：
    模型没有时先找猛人输入法或猛人快传下好的，再自动下载；Qwen3-ASR 直接把老师术语作为热词注入，
    术语表的「识别完直接替换」（=>!）照样做；再配合后面的 AI 校对。"""
    from . import cn_itn, local_asr
    from .llm import apply_fixes, parse_terms
    _ctx, _prompt, fixes = asr_context(teacher, title, language)
    words, _hints, _forced = parse_terms(teacher.get('terms')) if teacher else ([], [], [])
    mid = local_asr.default_model_for(language, settings.get('local_asr_model', ''))
    short = local_asr.MODELS[mid]['short']
    mb = local_asr.MODELS[mid]['download_mb']
    hotwords = local_asr.prepare_hotwords(words) if local_asr.MODELS[mid].get('supports_hotwords') else []
    locked_words = list(words)
    try:
        model = local_asr.find_model(mid)
        if not model:
            progress(0.0, f'第一次用「{short}」，正在下载识别模型（约 {mb} MB，只下一次）…')
            model = local_asr.download(lambda f, m=None: progress(0.3 * f, m), cancel, settings.get('proxy') or '', model_id=mid)
            ext_lo, ext_hi = 0.30, 0.35
        else:
            ext_lo, ext_hi = 0.0, 0.05
        progress(ext_lo, '正在提取音频…')
        wav = media.extract_wav(media_path, duration, lambda f: progress(ext_lo + (ext_hi - ext_lo) * f, '正在提取音频…'), cancel)
        if cancel.is_set():
            raise Cancelled('已取消')

        def got(cues):
            for c in cues:
                if fixes:
                    before = c['text']
                    after = apply_fixes(before, fixes)
                    if after != before and language != 'en':
                        after = cn_itn.normalize_text(after, locked_words=locked_words, language=language)
                    c['text'] = after
            on_cues(cues)
        cues = local_asr.transcribe(
            wav, language, cancel,
            lambda f, m=None: progress(ext_hi + (1.0 - ext_hi) * f, m),
            got, model, model_id=mid, hotwords=hotwords, priority=local_priority, locked_words=locked_words,
        )
    except local_asr.Cancelled:
        raise Cancelled('已取消')
    except local_asr.LocalAsrError as e:
        raise AsrError(str(e))
    except ImportError as e:
        raise AsrError('本机识别的组件没有装好（' + str(e)[:80] + '），请重新安装猛人学习，或先换成其他识别服务')
    progress(1.0, '识别完成', {'used': f'本机识别（{short}）'})
    return cues


def _recognise_once(media_path, duration, provider, language, settings, cancel, progress, on_cues, teacher=None, title=''):
    """用设置里的这一个服务（豆包是这一个账号的这一种模型）识别一遍。"""
    label = PROVIDER_NAMES[provider]
    ctx_doubao, ctx_prompt, fixes = asr_context(teacher, title, language)
    if fixes:
        from .llm import apply_fixes
        emit = on_cues

        def on_cues(cues):
            for c in cues:
                c['text'] = apply_fixes(c['text'], fixes)
            emit(cues)
    progress(0.0, '正在提取音频…')
    wav = media.extract_wav(media_path, duration, lambda f: progress(0.08 * f, '正在提取音频…'), cancel)
    if cancel.is_set():
        raise Cancelled('已取消')
    kind = DOUBAO_MODELS[settings['providers']['doubao']['model']]['kind'] if provider == 'doubao' else ''
    if provider == 'doubao':
        label = f"豆包（{DOUBAO_MODELS[settings['providers']['doubao']['model']]['short']}）"

    target, maximum, workers = chunk_plan(provider, settings)
    progress(0.09, '正在按停顿切分音频…' if duration > maximum else '正在连接识别服务…')
    mids = media.silences(wav, cancel=cancel) if duration > maximum else []
    chunks = media.plan_chunks(mids, duration, target, maximum)
    scratch = Path(tempfile.mkdtemp(dir=CACHE_DIR, prefix='chunks-'))
    is_stream = kind == 'stream'
    sent = {}  # 流式识别：每段发送了多少，用来显示进度
    shown = {'t': 0.0}
    progress(0.1, f'{label}识别中…')

    def stream_progress(i, f):
        sent[i] = f
        if time.time() - shown['t'] < 0.5:
            return
        shown['t'] = time.time()
        done = sum((b - a) * sent.get(k, 0) for k, (a, b) in enumerate(chunks)) / max(duration, 1)
        progress(0.1 + 0.85 * min(done, 1.0), f'{label}识别中… 已发送 {done * 100:.0f}%')

    def work(i):
        if cancel.is_set():
            raise Cancelled('已取消')
        a, b = chunks[i]
        if is_stream:
            return doubao_stream(settings, wav, a, b, language, cancel, ctx_doubao, lambda f: stream_progress(i, f))
        piece = media.encode_chunk(wav, a, b, scratch / f'c{i}')
        try:
            if kind == 'task':
                return doubao_task(settings, piece, language, cancel, ctx_doubao)
            if provider == 'doubao':
                return doubao_flash(settings, piece, language, cancel, ctx_doubao)
            if provider == 'gemini':
                return gemini_transcribe(settings, piece, language, cancel, teacher=teacher, title=title, chunk_dur=b - a)
            return openai_transcribe(settings, provider, piece, language, cancel, ctx_prompt)
        finally:
            piece.unlink(missing_ok=True)

    made = []
    try:
        with ThreadPoolExecutor(max_workers=workers) as pool:
            futures = [pool.submit(work, i) for i in range(len(chunks))]
            for i, fut in enumerate(futures):
                try:
                    text, segs = fut.result()
                except BaseException:
                    cancel.set()
                    for f in futures:
                        f.cancel()
                    raise
                a, b = chunks[i]
                cues = cues_from(text, segs, a, b)
                made += cues
                if cues:
                    on_cues(cues)
                if not is_stream:  # 流式识别按发送进度显示
                    progress(0.1 + 0.9 * (i + 1) / len(chunks), f'{label}识别中… {i + 1}/{len(chunks)} 段')
    finally:
        for f in scratch.glob('*'):
            f.unlink(missing_ok=True)
        try:
            scratch.rmdir()
        except OSError:
            pass
    return made


def test_provider(settings, name):
    """用一段 1.5 秒的音频测试密钥和模型能不能用。豆包：每个账号的每种模型都试，能用的顺便取消「用完了」的标记。"""
    check_ready(settings, name)
    tmp = Path(tempfile.mkdtemp(dir=CACHE_DIR if CACHE_DIR.exists() else None))
    try:
        wav = tmp / 'tone.wav'
        media.run([media.tool('ffmpeg'), '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1.5',
                   '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', str(wav)], timeout=60)
        cancel = threading.Event()
        if name == 'gemini':
            gemini_transcribe(settings, media.encode_chunk(wav, 0, 1.5, tmp / 'c'), 'zh', cancel, chunk_dur=1.5)
            return '连接正常'
        if name != 'doubao':
            openai_transcribe(settings, name, media.encode_chunk(wav, 0, 1.5, tmp / 'c'), 'zh', cancel)
            return '连接正常'
        mp3 = media.encode_chunk(wav, 0, 1.5, tmp / 'c')
        lines, ok = [], []

        def one(account, model):
            s = with_account(settings, account, model)
            kind = DOUBAO_MODELS[model]['kind']
            try:
                if kind == 'stream':
                    doubao_stream(s, wav, 0, 1.5, 'zh', cancel)
                elif kind == 'task':
                    doubao_task(s, mp3, 'zh', cancel)
                else:
                    doubao_flash(s, mp3, 'zh', cancel)
                ok.append(f"{account['id']}|{model}")
                return '能用'
            except QuotaError:
                return '额度用完了'
            except AuthError:
                return '没开通或密钥不对'
            except AsrError as e:
                return '出错：' + str(e)[:60]
        for account in doubao_accounts(settings['providers']['doubao']):
            with ThreadPoolExecutor(max_workers=3) as pool:
                res = list(pool.map(lambda m: one(account, m), DOUBAO_ORDER))
            lines.append(account['name'] + '：' + '，'.join(f"{DOUBAO_MODELS[m]['short']} {r}" for m, r in zip(DOUBAO_ORDER, res)))
        spent = dict(settings['providers']['doubao'].get('spent') or {})
        back = [k for k in ok if k in spent]
        if back:
            from . import config
            config.update({'providers': {'doubao': {'spent': {k: v for k, v in spent.items() if k not in back}}}})
            lines.append(f'以前标记用完的 {len(back)} 项现在能用了，已重新启用')
        return '\n'.join(lines)
    finally:
        for f in tmp.glob('*'):
            f.unlink(missing_ok=True)
        tmp.rmdir()
