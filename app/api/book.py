"""书籍与文档阅读、OCR、章节、AI 对话与剪藏接口。"""
import hashlib
import os
import re
import shutil
import time
import uuid
from pathlib import Path

from core import config
from core.log import log


def _book_info(info, d=None):
    from core import book
    shift = (d or {}).get('shift', info.get('shift')) if d and 'shift' in d else info.get('shift')
    return {'kind': info['kind'], 'kind_name': book.source_type(info), 'unit': {'pdf': '页', 'pptx': '张', 'ppt': '张'}.get(info['kind'], '段'),
            'pages': len(info['pages']), 'scan': info['scan'], 'shift': shift, 'detected_shift': info.get('shift'),
            'chars': info['chars'], 'toc': len(info.get('toc') or []), 'figures': sum(1 for p in info['pages'] if p['figure']),
            'companion': Path(info['companion']).name if info.get('companion') else ''}


def open_book(path):
    from api.window import file_url
    from core import book, doc as docs, library, tasks, workflow
    info = book.read(path)
    d = docs.load(path)
    if not d or d.get('kind') != 'book':
        d = book.new_doc(path, info)
    d['pages'] = len(info['pages'])
    if not d.get('teacher'):
        d['teacher'] = library.folder_teacher(path)
    config.add_recent(path, d.get('title') or Path(path).stem)
    return {'path': path, 'kind': 'book', 'doc': d, 'book': _book_info(info, d),
            'viewer': file_url(path) if info['kind'] == 'pdf' else None, 'busy': tasks.busy(docs.media_key(path)),
            'pending': workflow.pending_now(path, d)}


def do_book_pages(api, b):
    from api.window import file_url
    from core import book
    info = book.read(b.get('path'))
    shift = b.get('shift') if 'shift' in b else info.get('shift')
    return {'pages': [{'n': p['n'], 'ref': book.page_ref(p['n'], shift), 'text': p['text'],
                       'images': [file_url(x) for x in p.get('images') or []]} for p in info['pages']]}


def do_book_read(api, b):
    from api.window import file_url
    from core import book
    info = book.read(b.get('path'))
    shift = b.get('shift') if 'shift' in b else info.get('shift')
    pages = book.reading_pages(info, int(b.get('start') or 1), int(b.get('end') or 0) or None)
    return {'pdf': info['kind'] == 'pdf', 'pages': [dict(p, ref=book.page_ref(p['n'], shift), images=[file_url(x) for x in p['images']]) for p in pages]}


def do_book_ocr(api, b):
    from core import book, doc as docs, jobs, ocr, tasks, workflow
    path = os.path.abspath(str(b.get('path') or ''))
    info = book.read(path)
    if info['kind'] != 'pdf' or not info.get('scan'):
        raise ValueError('只有扫描版的 PDF（每页是整张图片）需要识别文字')
    if tasks.busy(docs.media_key(path)):
        raise ValueError('这本书正在被别的任务整理，整理完再识别文字')
    ok, why = ocr.available()
    if not ok:
        raise ValueError(why)

    def run(job):
        p = Path(path)
        tmp = ocr.OCR_DIR / f'{uuid.uuid4().hex[:12]}.pdf'
        try:
            r = ocr.make_searchable(path, tmp, job.report, job.cancel)
            keep = p.parent / '_OCR前的原件（确认没问题可以删）'
            keep.mkdir(exist_ok=True)
            dest = keep / p.name
            if dest.exists():
                dest = keep / f'{p.stem}-{time.strftime("%Y%m%d-%H%M%S")}{p.suffix}'
            try:
                os.replace(p, dest)
            except OSError as e:
                raise ValueError(f'原文件挪不动（可能被别的程序打开着，比如 WPS、PDF 阅读器）：{e}')
            shutil.move(str(tmp), str(p))
        finally:
            tmp.unlink(missing_ok=True)
        info2 = book.read(path)

        def change(d):
            if d.get('shift') is None and info2.get('shift') is not None:
                d['shift'] = info2['shift']
            if not any((c.get('md') or '').strip() for c in d.get('chapters') or []):
                d['chapters'] = [dict(c, md='') for c in book.detect_chapters(info2)]
            return len(d.get('chapters') or [])
        n = workflow.apply_doc(path, change)
        log.info('识别文字：%s，%s 页、%s 字，原文件挪到 %s', path, r['pages'], r['chars'], dest)
        return dict(r, chapters=n, original=str(dest))
    return {'job': jobs.start('book_ocr', run).id}


def do_book_fig(api, b):
    from api.window import file_url
    from core import book
    path = str(b.get('path') or '')
    n = int(b.get('n') or 1)
    region = [x for x in re.split(r'[,，\s]+', str(b.get('region') or '').strip()) if x]
    region = region if len(region) == 4 else None
    dest = book.pages_dir(path) / f'fig_{n:04d}_{hashlib.sha1(",".join(region or []).encode()).hexdigest()[:8]}.jpg'
    if not (dest.is_file() and dest.stat().st_size > 0):
        book.crop_figure(path, book.read(path), n, region, dest)
    return {'src': file_url(dest)}


def do_book_page_img(api, b):
    from api.window import file_url
    from core import book
    return {'src': file_url(book.render_page(b.get('path'), int(b.get('n')), 900))}


def do_book_chat(api, b):
    from core import book, jobs, llm, workflow
    s, name = llm.for_task(config.load(), 'book_chat')
    llm.check(s, name)
    path = str(b.get('path') or '')
    info = book.read(path)
    d = workflow.load_doc(path)
    scope = 'chapter' if b.get('scope') == 'chapter' else 'book'
    key = str(b.get('key') or 'book')
    history = [m for m in (b.get('messages') or []) if m.get('role') in ('user', 'assistant') and m.get('content')]
    messages = book.chat_messages(info, d, scope, int(b.get('i') if b.get('i') is not None else -1), history)
    question = next((m['content'] for m in reversed(history) if m['role'] == 'user'), '')

    def run(job):
        text = ''
        for piece in llm.stream(s, name, messages, job.cancel):
            text += piece
            job.push([piece])
        if text.strip():
            answer = text.strip() + ('（已停止）' if job.cancel.is_set() else '')
            workflow.apply_doc(path, lambda doc: doc.setdefault('book_chat', {}).setdefault(key, []).extend(
                [{'role': 'user', 'content': question}, {'role': 'assistant', 'content': answer}]))
        return {'saved': bool(text.strip())}
    return {'job': jobs.start('book_chat', run).id}


def do_book_chat_clear(api, b):
    from core import workflow
    key = str(b.get('key') or '')
    workflow.apply_doc(str(b.get('path') or ''), lambda doc: (doc.get('book_chat') or {}).pop(key, None))
    return {}


def do_book_chapters(api, b):
    from core import book, jobs, llm
    path = b.get('path')
    info = book.read(path)
    if 'shift' in b:
        info = dict(info, shift=b['shift'])
    if not b.get('ai'):
        return {'chapters': book.detect_chapters(info)}
    s, name = llm.for_task(config.load(), 'book')
    llm.check(s, name)

    def run(job):
        job.report(0.1, 'AI 正在读目录…')
        return {'chapters': book.ai_chapters(s, name, info)}
    return {'job': jobs.start('book', run).id}


def do_book_clip(api, b):
    from core import book
    d = b.get('doc') or {}
    ob = config.load()['obsidian']
    info = book.read(d['media'])
    return book.clip_book(d, info, ob.get('vault'), ob.get('book_folder') or '', ob.get('book_dir_pattern') or '《{title}》{author}',
                          bool(b.get('force')))
