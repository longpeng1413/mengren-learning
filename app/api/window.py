"""窗口、文件对话框、拖拽、系统打开与打印域接口。"""
import os
import subprocess
import time
from pathlib import Path

from core.log import log

MEDIA_FILTER = ('音视频和文档 (*.mp4;*.m4v;*.mov;*.mkv;*.webm;*.avi;*.flv;*.ts;*.wmv;*.3gp;*.mpg;*.mpeg;'
                '*.mp3;*.m4a;*.aac;*.wav;*.flac;*.ogg;*.opus;*.wma;*.amr;*.ape;*.pdf;*.docx;*.doc;*.epub;*.mobi;*.azw3;*.azw;*.pptx;*.ppt;*.txt;*.md)',
                '书籍和文档 (*.pdf;*.docx;*.doc;*.epub;*.mobi;*.azw3;*.azw;*.pptx;*.ppt;*.txt;*.md)', '所有文件 (*.*)')


def file_url(path) -> str:
    return Path(path).resolve().as_uri()


def on_ui(api, fn):
    """在窗口的界面线程上执行（浏览器内核的东西只能在那里碰）。"""
    from System import Func, Type
    box = {}

    def run():
        try:
            box['r'] = fn()
        except Exception as e:  # noqa: BLE001
            box['e'] = e
    api._window.native.Invoke(Func[Type](run))
    if 'e' in box:
        raise box['e']
    return box.get('r')


def close_print_preview(api):
    """打印预览开着时点了右上角 ×：给浏览器内核发一个 Esc 关掉打印预览。"""
    def esc():
        from System.Windows.Forms import SendKeys
        api._window.native.browser.webview.Focus()
        SendKeys.SendWait('{ESC}')
    try:
        on_ui(api, esc)
        log.info('打印预览开着时点了 ×：只关掉打印预览')
    except Exception:
        log.exception('关打印预览出错')
    api._printing = False


def do_pick_media(api, b):
    import webview
    r = api._window.create_file_dialog(webview.FileDialog.OPEN, file_types=MEDIA_FILTER)
    return {'path': r[0] if r else None}


def do_pick_media_multi(api, b):
    import webview
    r = api._window.create_file_dialog(webview.FileDialog.OPEN, allow_multiple=True, file_types=MEDIA_FILTER)
    return {'paths': list(r or [])}


def do_pick_text(api, b):
    """选一个 md / txt 文件，读出文字（导入术语说明用）。"""
    import webview
    r = api._window.create_file_dialog(webview.FileDialog.OPEN, file_types=('文本文件 (*.md;*.txt)', '所有文件 (*.*)'))
    if not r:
        return {'text': None}
    raw = Path(r[0]).read_bytes()
    for enc in ('utf-8-sig', 'gb18030'):
        try:
            return {'text': raw.decode(enc), 'name': Path(r[0]).name}
        except UnicodeDecodeError:
            continue
    raise ValueError('读不出这个文件的文字，请用 UTF-8 编码保存后再试')


def do_pick_file(api, b):
    """选一个文件，只返回路径。"""
    import webview
    types = ('文本文件 (*.md;*.txt)', '所有文件 (*.*)') if b.get('kind') == 'text' else ('所有文件 (*.*)',)
    r = api._window.create_file_dialog(webview.FileDialog.OPEN, file_types=types)
    return {'path': r[0] if r else None}


def do_pick_folder(api, b):
    import webview
    r = api._window.create_file_dialog(webview.FileDialog.FOLDER, directory=b.get('start') or '')
    return {'path': r[0] if r else None}


def do_save_dialog(api, b):
    import webview
    ext = b.get('ext') if b.get('ext') in ('srt', 'pdf') else 'txt'
    types = {'txt': ('文本文件 (*.txt)',), 'srt': ('字幕文件 (*.srt)',), 'pdf': ('PDF 文件 (*.pdf)',)}[ext]
    r = api._window.create_file_dialog(webview.FileDialog.SAVE, save_filename=b.get('name') or '', file_types=types)
    if not r:
        return {'path': None}
    path = r if isinstance(r, str) else r[0]
    return {'path': path if path.lower().endswith('.' + ext) else path + '.' + ext}


def do_dropped(api, b):
    """从资源管理器拖进来的文件。"""
    from webview.dom import _dnd_state
    names = [str(x) for x in b.get('names') or []]
    end = time.time() + 2
    hits = []
    while True:
        cur = list(_dnd_state['paths'])
        if names:
            for n in names:
                for item in cur:
                    if item[0] == n and item not in hits:
                        hits.append(item)
                        break
        if hits or time.time() > end:
            break
        time.sleep(0.05)
    for item in hits:
        try:
            _dnd_state['paths'].remove(item)
        except ValueError:
            pass
    if len(_dnd_state['paths']) > 100:
        del _dnd_state['paths'][:-50]
    paths = [p for _, p in hits]
    hit = paths[0] if paths else ''
    if hit:
        log.info('拖入文件：%s', hit)
    return {'path': hit, 'paths': paths}


def do_reveal(api, b):
    """在资源管理器里显示文件，或用 Obsidian 打开笔记。"""
    target = str(b.get('target') or '')
    if target.startswith('obsidian://') or target.startswith('https://github.com/longpeng1413/'):
        os.startfile(target)
    elif os.path.exists(target):
        subprocess.Popen(['explorer', '/select,', os.path.normpath(target)])
    return {}


def do_print_pdf(api, b):
    """导出 PDF：用 WebView2 的 PrintToPdfAsync 按打印样式直接存。"""
    path = str(b.get('path') or '')
    if not path.lower().endswith('.pdf'):
        raise ValueError('PDF 保存位置不对')
    task = on_ui(api, lambda: api._window.native.browser.webview.CoreWebView2.PrintToPdfAsync(path, None))
    t0 = time.time()
    while not task.IsCompleted:
        if time.time() - t0 > 180:
            raise TimeoutError('保存 PDF 超过 3 分钟还没完成')
        time.sleep(0.1)
    if task.IsFaulted or not task.Result or not os.path.isfile(path):
        raise OSError('保存 PDF 失败（文件可能正被别的程序打开）')
    log.info('打印内容存成 PDF：%s（%d KB）', path, os.path.getsize(path) // 1024)
    return {'path': path, 'size': os.path.getsize(path)}


def do_print_state(api, b):
    api._printing = bool(b.get('on'))
    return {}


def do_open_file(api, b):
    path = str(b.get('path') or '')
    if path.lower().endswith('.pdf') and os.path.isfile(path):
        os.startfile(path)
    return {}


def do_quit(api, b):
    log.info('界面已保存，准备退出')
    api._quit.set()
    return {}
