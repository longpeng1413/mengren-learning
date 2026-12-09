"""朗读（2026-10-21，用户要求课程重点、AI 对话能边听边看）。

界面切句、高亮、播放，这里只负责把一句话变成声音（mp3），在线的两种要由后台去取（网页里直接请求会被跨域挡住）：
- Edge 在线朗读：微软 Edge「大声朗读」的自然声音（晓晓、云希……），用开源组件 edge-tts（LGPLv3），要联网，不用账号；
- 百度朗读：百度翻译网页的朗读声音，免费、不用注册，要联网，**正在读的句子会发给百度翻译**。不是百度正式开放的服务，
  百度改了接口就会失效（和用户的 Obsidian 插件「听书」用的是同一个地址）；
- 系统声音（Windows 自带的慧慧、康康、瑶瑶）在界面里直接用浏览器的朗读，不经过这里，不联网。
声音只在内存里传给界面，不写硬盘，不用清理。
"""
import asyncio
import re
import threading
import time
import urllib.parse

import requests

ENGINES = ('edge', 'baidu', 'system')
EDGE_VOICES = [('zh-CN-XiaoxiaoNeural', '晓晓（女，温和）'), ('zh-CN-XiaoyiNeural', '晓伊（女，活泼）'),
               ('zh-CN-YunxiNeural', '云希（男，年轻）'), ('zh-CN-YunjianNeural', '云健（男，沉稳）'),
               ('zh-CN-YunyangNeural', '云扬（男，播音）')]
# 英文句子（没有汉字）自动换英文声音（2026-10-29 用户要求：外文书朗读原文时，中文声音读英文很难听）
EDGE_EN_VOICES = [('en-US-AriaNeural', 'Aria（女，美式）'), ('en-US-GuyNeural', 'Guy（男，美式）'),
                  ('en-US-JennyNeural', 'Jenny（女，美式）'), ('en-GB-SoniaNeural', 'Sonia（女，英式）'), ('en-GB-RyanNeural', 'Ryan（男，英式）')]


def is_english(text):
    """没有汉字、有英文单词的句子算英文（中文句子里夹几个英文词还是用中文声音读）。"""
    return not re.search(r'[㐀-鿿]', text or '') and bool(re.search(r'[A-Za-z]{2,}', text or ''))
# Edge 偶尔一句要十几秒（2026-10-21 实测 12 句里 11 句 1.4～3 秒、1 句 11 秒，用户听到「停了几秒」）：
# 超过这么久还没回来就再发一次同样的请求，谁先回来用谁
HEDGE_AFTER = 4
MAX_CHARS = 400  # 界面按句子送来，一句很少超过 80 字；防止误送整篇
# 视频时间引用不读：[59:10]、[1:00:29]、[01:42]-[02:23]（界面已经跳过了显示成链接的时间，这里再兜一次底）
TIME_RE = re.compile(r'\[\s*(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d+)?\s*\](?:\s*[-–—~～至到]\s*\[\s*(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d+)?\s*\])?')


from .errors import AppError


class TtsError(AppError):
    default_code = 'service'


def clean(text):
    """要读的文字：去掉中括号里的视频时间、多余空白。"""
    t = TIME_RE.sub('', str(text or ''))
    return re.sub(r'\s+', ' ', t).strip()[:MAX_CHARS]


def _proxies(settings):
    p = (settings or {}).get('proxy') or ''
    return {'http': p, 'https': p} if p else None


def speak(engine, text, voice='', settings=None, voice_en=''):
    """一句话 → mp3 字节。先直连，连不上而且设置里填了代理，再用代理试一次。英文句子用英文声音（百度自己按文字选）。"""
    t = clean(text)
    if not t:
        raise TtsError('没有要读的文字')
    if engine not in ('edge', 'baidu'):
        raise TtsError('系统声音由界面直接朗读')
    if engine == 'edge' and is_english(t):
        voice = voice_en if voice_en in dict(EDGE_EN_VOICES) else EDGE_EN_VOICES[0][0]
    routes = [None] + ([_proxies(settings)['https']] if _proxies(settings) else [])
    last = None
    for proxy in routes:
        try:
            return _hedged(_edge, t, voice, proxy) if engine == 'edge' else _baidu(t, proxy)
        except Exception as e:  # noqa: BLE001  换代理再试，都不行才报错
            last = e
    name = 'Edge 在线朗读' if engine == 'edge' else '百度朗读'
    raise TtsError(f'{name}连不上（{type(last).__name__}：{str(last)[:120]}）')


_loop_lock = threading.Lock()
_bg_loop = None
_bg_thread = None


def _get_loop():
    """单后台常驻 asyncio 事件循环，避免每句朗读反复建拆事件循环。"""
    global _bg_loop, _bg_thread
    with _loop_lock:
        if _bg_loop is None or _bg_loop.is_closed() or _bg_thread is None or not _bg_thread.is_alive():
            loop = asyncio.new_event_loop()
            ready = threading.Event()

            def _runner():
                asyncio.set_event_loop(loop)
                ready.set()
                loop.run_forever()

            t = threading.Thread(target=_runner, daemon=True, name='tts-asyncio')
            t.start()
            ready.wait(2.0)
            _bg_loop, _bg_thread = loop, t
        return _bg_loop


async def _edge_async(text, voice, proxy):
    import edge_tts
    voice = voice if voice in dict(EDGE_VOICES + EDGE_EN_VOICES) else EDGE_VOICES[0][0]
    out = bytearray()
    async for ch in edge_tts.Communicate(text, voice, proxy=proxy).stream():
        if ch.get('type') == 'audio':
            out += ch['data']
    data = bytes(out)
    if not data:
        raise TtsError('Edge 在线朗读没有返回声音')
    return data


def _edge(text, voice, proxy):
    fut = asyncio.run_coroutine_threadsafe(asyncio.wait_for(_edge_async(text, voice, proxy), 30), _get_loop())
    try:
        return fut.result(timeout=35)
    except BaseException:
        fut.cancel()
        raise


_ORIG_EDGE = _edge


def _hedged(fn, *args):
    """先发一次；HEDGE_AFTER 秒还没回来（或已经失败）就再发一次，用 FIRST_COMPLETED 取先成功的那个，并真正 cancel() 落败任务。"""
    use_native = (fn is _ORIG_EDGE)

    def _make_task():
        if use_native:
            return asyncio.create_task(_edge_async(*args))
        return asyncio.create_task(asyncio.to_thread(fn, *args))

    async def _run():
        tasks = {_make_task()}
        last = None
        try:
            done, tasks = await asyncio.wait(tasks, timeout=HEDGE_AFTER, return_when=asyncio.FIRST_COMPLETED)
            winner = None
            for t in done:
                exc = t.exception()
                if exc is None and winner is None:
                    winner = t.result()
                elif exc is not None:
                    last = exc
            if winner is not None:
                return winner
            tasks.add(_make_task())
            end = time.monotonic() + 30.0
            while tasks:
                left = end - time.monotonic()
                if left <= 0:
                    raise TtsError('等了 30 秒还没有声音')
                done, tasks = await asyncio.wait(tasks, timeout=left, return_when=asyncio.FIRST_COMPLETED)
                if not done:
                    raise TtsError('等了 30 秒还没有声音')
                winner = None
                for t in done:
                    exc = t.exception()
                    if exc is None and winner is None:
                        winner = t.result()
                    elif exc is not None:
                        last = exc
                if winner is not None:
                    return winner
            raise last or TtsError('朗读失败')
        finally:
            for t in tasks:
                t.cancel()
            if tasks:
                await asyncio.gather(*tasks, return_exceptions=True)

    fut = asyncio.run_coroutine_threadsafe(_run(), _get_loop())
    try:
        return fut.result(timeout=40)
    except BaseException:
        fut.cancel()
        raise


def _baidu(text, proxy):
    lan = 'zh' if re.search(r'[㐀-鿿]', text) else 'en'
    url = f'https://fanyi.baidu.com/gettts?lan={lan}&text={urllib.parse.quote(text)}&spd=5&source=web'
    r = requests.get(url, timeout=15, proxies={'http': proxy, 'https': proxy} if proxy else None,
                     headers={'User-Agent': 'Mozilla/5.0'})
    if r.status_code != 200 or not re.search(r'audio|mpeg', r.headers.get('content-type', ''), re.I) or not r.content:
        raise TtsError(f'百度朗读返回的不是声音（HTTP {r.status_code}，可能是百度改了接口）')
    return r.content
