"""课程打开/保存、整理步骤、对话、术语、导出剪藏、TTS 与本机识别接口。"""
import base64
import os
import time
from pathlib import Path

from core import config


def step_args(b, need_steps=True):
    """整理请求的参数：(文件, 步骤, 做过也重做的步骤, 界面上的选项)。"""
    from core import workflow
    path = os.path.abspath(str(b.get('path') or ''))
    if not os.path.isfile(path):
        raise ValueError('文件不见了：' + path)
    steps = [str(x) for x in b.get('steps') or []]
    if not steps and need_steps:
        raise ValueError('没有要做的步骤')
    workflow.stages_for(path, steps)
    redo = [str(x) for x in (b['redo'] if 'redo' in b else steps)]
    more = {k: b[k] for k in workflow.GUI_OPTIONS if b.get(k)}
    if 'transcribe' in steps:
        config.update({'last_lang': b.get('lang') or 'zh', 'last_teacher': workflow.load_doc(path).get('teacher') or ''})
    return path, steps, redo, more


def do_open(api, b):
    from api.window import file_url
    from core import bgqueue, cache, doc as docs, jobs, library, media, paths, tasks, workflow
    path = os.path.abspath(str(b.get('path') or '').strip().strip('"'))
    if not os.path.isfile(path):
        raise ValueError('找不到这个文件：' + path)
    if Path(path).suffix.lower() in paths.BOOK_DOC_EXT:
        from api.book import open_book
        return open_book(path)
    if Path(path).suffix.lower() not in media.MEDIA_EXT:
        raise ValueError('不支持这种文件。支持常见的视频（mp4、mkv、mov、webm…）、音频（mp3、m4a、wav…）和文档（pdf、docx、txt、md）')
    info = media.probe(path)
    loaded = docs.load(path)
    d = loaded or docs.new(path, info)
    d['duration'] = info['duration'] or d.get('duration', 0)
    config.add_recent(path, d.get('title') or Path(path).stem)
    plan = media.play_plan(path, info)
    if loaded is not None:
        library.sync_index_entry(path, loaded)
    if not d.get('teacher'):
        d['teacher'] = library.folder_teacher(path)
    out = {'path': path, 'info': info, 'doc': d, 'plan': plan, 'position': config.get_position(path),
           'busy': tasks.busy(docs.media_key(path)), 'bg_live': bgqueue.live_snapshot(path),
           'summary_changes': docs.summary_changes(d),
           'summary_outdated': docs.summary_outdated(d), 'pending': workflow.pending_now(path, d),
           'no_summary': library.folder_no_summary(path), 'folder_asr': library.folder_asr(path),
           'folder_asr_model': library.folder_asr_model(path)}
    cached = media.playable_path(path, info)
    if plan == 'direct':
        out['src'] = file_url(path)
    elif cached.is_file():
        cache.touch(cached)
        out['src'] = file_url(cached)
    else:
        def convert(job):
            job.report(0, '正在转换成可播放的格式…' if plan == 'transcode' else '正在整理视频格式…')
            p = media.make_playable(path, info, plan, lambda f: job.report(f), job.cancel)
            return {'src': file_url(p)}
        out['convert_job'] = jobs.start('convert', convert).id
    return out


def do_save(api, b):
    from core import doc as docs
    path = b.get('path')
    if not path or not os.path.isfile(path):
        raise ValueError('视频文件不见了，无法保存字幕')
    return docs.save(path, b.get('doc') or {}, None if b.get('force') or 'base_rev' not in b else b.get('base_rev'))


def do_position(api, b):
    path = b.get('path')
    if path and os.path.isfile(path):
        config.set_position(path, float(b.get('t') or 0), float(b.get('d') or 0))
    return {}


def do_job(api, b):
    from core import jobs
    job = jobs.get(b.get('id'))
    if not job:
        raise ValueError('任务不存在')
    return {'job': job.snapshot(int(b.get('since') or 0))}


def do_steps(api, b):
    from core import jobs, workflow
    path, steps, redo, more = step_args(b)

    def run(job):
        t = workflow.process(path, steps=steps, redo=redo, lang=b.get('lang'), provider=b.get('provider'), caller='gui',
                             check_library=False, cancel=job.cancel, on_items=job.push,
                             on_progress=lambda d: job.report(d.get('progress') or 0, d.get('message')), **more)
        return {'task': workflow.brief(t)}
    return {'job': jobs.start('steps', run).id}


def do_doc(api, b):
    from core import doc as docs, tasks, workflow
    path = os.path.abspath(str(b.get('path') or ''))
    if not os.path.isfile(path):
        raise ValueError('文件不见了：' + path)
    d = workflow.load_doc(path)
    return {'doc': d, 'stale': docs.clip_stale(d) if d.get('kind') != 'book' else False, 'busy': tasks.busy(docs.media_key(path)),
            'summary_changes': docs.summary_changes(d), 'summary_outdated': docs.summary_outdated(d),
            'pending': workflow.pending_now(path, d)}


def do_cancel(api, b):
    from core import jobs
    job = jobs.get(b.get('id'))
    if job:
        job.cancel.set()
    return {}


def do_translate_cues(api, b):
    from core import llm, youdao
    from core.log import log
    t0 = time.perf_counter()
    raw_items = b.get('items') or []
    pairs = []
    for it in raw_items[:20]:
        if isinstance(it, dict) and str(it.get('text') or '').strip():
            pairs.append((int(it.get('i', 0)), str(it['text']).strip()))
    if not pairs:
        raise ValueError('没有需要翻译的句子')
    cfg = config.load()
    own_cue = (cfg.get('ai_tasks') or {}).get('cue_translate') or {}
    own_prov = str(own_cue.get('provider') or '').strip()
    mode = cfg.get('cue_translate') or 'auto'

    if own_prov == 'youdao':
        want_youdao, strict_youdao = True, True
        s, name = llm.for_task(cfg, 'cue_translate')
    elif own_prov:
        want_youdao, strict_youdao = False, False
        s, name = llm.for_task(cfg, 'cue_translate')
    else:
        s, name = llm.for_task(cfg, 'translate')
        want_youdao = (mode == 'youdao') or (mode == 'auto' and youdao.configured(cfg)) or (mode == 'ai' and name == 'youdao')
        strict_youdao = (mode == 'youdao') or (name == 'youdao')

    if want_youdao:
        if strict_youdao:
            res = youdao.translate_many(cfg, [t for _, t in pairs])
            elapsed = time.perf_counter() - t0
            log.info('单句翻译完成：%d 句，用时 %.2f 秒，服务：有道翻译', len(pairs), elapsed)
            return {'translations': {str(i): tr for (i, _), tr in zip(pairs, res) if tr}, 'engine': '有道翻译', 'label': '有道翻译', 'elapsed': round(elapsed, 2)}
        try:
            res = youdao.translate_many(cfg, [t for _, t in pairs])
            elapsed = time.perf_counter() - t0
            log.info('单句翻译完成：%d 句，用时 %.2f 秒，服务：有道翻译', len(pairs), elapsed)
            return {'translations': {str(i): tr for (i, _), tr in zip(pairs, res) if tr}, 'engine': '有道翻译', 'label': '有道翻译', 'elapsed': round(elapsed, 2)}
        except youdao.YoudaoError as e:
            log.warning('单句有道翻译失败，改用 AI：%s', e)
    llm.check(s, name)
    teacher = config.get_teacher(b.get('teacher'))
    explicit_effort = bool(own_prov and str(own_cue.get('effort') or '').strip())
    out = llm.translate_cues(
        s, name, pairs, str(b.get('title') or ''), teacher,
        context_before=str(b.get('before') or '').strip(),
        context_after=str(b.get('after') or '').strip(),
        force_fast_effort=not explicit_effort,
    )
    elapsed = time.perf_counter() - t0
    label = llm.model_label(s, name)
    log.info('单句翻译完成：%d 句，用时 %.2f 秒，服务：%s', len(pairs), elapsed, label)
    return {'translations': {str(k): v for k, v in out.items()}, 'engine': config.PROVIDER_NAMES.get(name, name), 'label': label, 'elapsed': round(elapsed, 2)}


def do_chat(api, b):
    from core import jobs, llm
    s, name = llm.for_task(config.load(), 'chat')
    llm.check(s, name)
    d = b.get('doc') or {}
    teacher = config.get_teacher(d.get('teacher'))
    messages = [{'role': 'system', 'content': llm.system_prompt(d, teacher)}]
    for m in (b.get('messages') or [])[-20:]:
        if m.get('role') in ('user', 'assistant') and m.get('content'):
            messages.append({'role': m['role'], 'content': str(m['content'])})

    def run(job):
        for piece in llm.stream(s, name, messages, job.cancel):
            job.push([piece])
        return {}
    return {'job': jobs.start('chat', run).id}


def do_coverage(api, b):
    from core import llm
    d = b.get('doc') or {}
    ratio, gaps = llm.coverage(d.get('segments'), d.get('summary') or '')
    return {'ratio': round(ratio, 3), 'gaps': [[a, e] for a, e, _ in gaps]}


def do_export(api, b):
    from core import doc as docs
    dest = str(b.get('dest') or '')
    if not dest:
        raise ValueError('没有选择保存位置')
    fmt_name = 'srt' if b.get('format') == 'srt' else 'txt'
    docs.export(b.get('doc') or {}, dest, fmt_name, b.get('mode') or 'both', bool(b.get('timestamps', True)))
    return {'path': dest}


def do_text(api, b):
    from core import doc as docs
    d = b.get('doc') or {}
    mode = b.get('mode') or 'both'
    text = docs.to_srt(d, mode) if b.get('format') == 'srt' else docs.to_txt(d, mode, bool(b.get('timestamps', True)))
    return {'text': text}


def do_clip(api, b):
    from core import doc as docs, frames, media
    ob = config.load()['obsidian']
    d = b.get('doc') or {}
    teacher = config.get_teacher(d.get('teacher'))
    series = ''
    media_path = os.path.normcase(d.get('media') or '')
    for f in config.load_library()['folders']:
        if media_path.startswith(os.path.normcase(f['path']).rstrip('\\/') + os.sep):
            series = f.get('name') or Path(f['path']).name
    mp = d.get('media') or ''
    boundary = docs.source_boundary(d, media.tail_problem(mp) if mp and os.path.isfile(mp) else '')
    shot = (lambda t, crop=None, marks=None: frames.grab(mp, t, crop=crop, marks=marks)) if mp and os.path.isfile(mp) else None
    return docs.clip(d, ob.get('vault'), ob.get('folder'), teacher, series, ob.get('teacher_subfolder', True),
                     ob.get('name_pattern') or '{title}', boundary, shot, bool(b.get('force')))


def do_clip_record(api, b):
    from core import workflow
    path, clip = str(b.get('path') or ''), b.get('clip')
    if not path or not os.path.isfile(path) or not isinstance(clip, dict):
        raise ValueError('找不到剪藏的那节课，剪藏记录没有保存')
    workflow.apply_doc(path, lambda doc: doc.__setitem__('clip', clip))
    return {}


def do_split_time(api, b):
    from core import local_asr
    path = b.get('path')
    if not path or not os.path.isfile(path):
        return {'t': None, 'how': ''}
    start, end = float(b.get('start') or 0), float(b.get('end') or 0)
    if end - start < 0.3:
        return {'t': None, 'how': ''}
    return local_asr.split_point(path, start, end, str(b.get('before') or ''), str(b.get('after') or ''),
                                 float(b.get('guess') or (start + end) / 2), b.get('lang') or 'zh')


def do_frame_url(api, b):
    from api.window import file_url
    from core import frames
    path = b.get('path')
    if not path or not os.path.isfile(path):
        raise ValueError('视频文件不见了')
    return {'url': file_url(frames.grab(path, float(b.get('t') or 0), small=bool(b.get('small')), crop=b.get('crop'), marks=b.get('marks')))}


def do_tts(api, b):
    from core import tts
    data = tts.speak(b.get('engine') or 'edge', b.get('text') or '', b.get('voice') or '', config.load(), b.get('voice_en') or '')
    return {'audio': base64.b64encode(data).decode('ascii'), 'mime': 'audio/mpeg'}


def do_tts_voices(api, b):
    from core import tts
    return {'edge': [{'id': v, 'name': n} for v, n in tts.EDGE_VOICES], 'edge_en': [{'id': v, 'name': n} for v, n in tts.EDGE_EN_VOICES]}


def do_local_asr_status(api, b):
    from core import local_asr
    return local_asr.status(b.get('model'))


def do_local_asr_download(api, b):
    from core import jobs, local_asr
    proxy = config.load().get('proxy') or ''
    mid = str(b.get('model') or 'qwen3_asr')

    def run(job):
        try:
            local_asr.download(job.report, job.cancel, proxy, model_id=mid)
        except local_asr.Cancelled:
            return {'cancelled': True}
        return local_asr.status(mid)
    return {'job': jobs.start('local_asr', run).id}


def do_local_asr_delete(api, b):
    from core import local_asr
    mid = str(b.get('model') or 'sensevoice')
    local_asr.delete(model_id=mid)
    return local_asr.status()


def do_local_asr_test(api, b):
    from core import local_asr
    mid = str(b.get('model') or 'qwen3_asr')
    try:
        return local_asr.selftest(config.CACHE_DIR / 'audio', model_id=mid)
    except ImportError as e:
        raise ValueError('本机识别的组件没有装好：' + str(e)[:120])


def do_terms_add(api, b):
    from core import glossary
    return glossary.add(b.get('teacher'), b.get('terms'), b.get('errors'), str(b.get('title') or ''))


def do_glossary_plan(api, b):
    from core import glossary
    return glossary.plan(str(b.get('path') or ''))


def do_glossary_create(api, b):
    from core import glossary, library
    r = glossary.create(b.get('name'), b.get('terms'), b.get('errors'), str(b.get('title') or ''), str(b.get('bind') or ''))
    return dict(r, teachers=config.load_teachers(), groups=library.view() if r.get('bound') else None)


def do_terms_preview(api, b):
    from core import glossary, llm
    path = str(b.get('path') or '')
    if not path:
        import webview
        r = api._window.create_file_dialog(webview.FileDialog.OPEN, file_types=('文本文件 (*.md;*.txt)', '所有文件 (*.*)'))
        if not r:
            return {'path': None}
        path = r[0]
    text = config.read_text_file(path)
    terms = llm.terms_from_markdown(text)
    words, hints, forced = llm.parse_terms(terms)
    ck = glossary.check_file(path)
    return {'path': path, 'terms': terms, 'words': len(words), 'hints': len(hints), 'forced': len(forced), 'chars': len(text),
            'dups': len(ck['dup_terms']) + len(ck['dup_errors'])}


def do_terms_view(api, b):
    from core import glossary
    return glossary.check_file(str(b.get('path') or ''))


def do_terms_pending_filter(api, b):
    from core import glossary
    return glossary.filter_pending(b.get('teacher'), b.get('terms'), b.get('errors'))
