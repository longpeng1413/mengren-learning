"""媒体库树形列表、增删排序、改名与文件夹属性接口。"""
from core.log import log


def do_library(api, b):
    from core import library
    tree = library.view()
    log.info('媒体库：最上层 %d 项、%d 个文件', len(tree), sum(n['count'] if n['type'] == 'folder' else 1 for n in tree))
    return {'groups': tree}


def do_library_add_folder(api, b):
    from core import library
    path = b.get('path')
    if not path:
        import webview
        r = api._window.create_file_dialog(webview.FileDialog.FOLDER)
        path = r[0] if r else None
    if not path:
        return {'status': 'cancel', 'groups': None}
    r = library.add_folder(path, b.get('merge'))
    return dict(r, groups=library.view() if r['status'] == 'added' else None)


def do_library_add_files(api, b):
    from core import library
    from api.window import do_pick_media_multi
    paths = b.get('paths')
    if not paths:
        paths = do_pick_media_multi(api, {})['paths']
    r = library.add_files(paths or [])
    return dict(r, groups=library.view())


def do_library_reorder(api, b):
    from core import library
    library.reorder(b.get('parent') or '', [str(x) for x in b.get('names') or []])
    return {'groups': library.view()}


def do_rename(api, b):
    from core import library
    new = library.rename(b.get('path') or '', b.get('name') or '')
    return {'path': new, 'groups': library.view()}


def do_library_remove(api, b):
    from core import library
    library.remove(b.get('kind'), b.get('path') or '')
    return {'groups': library.view()}


def do_library_set(api, b):
    from core import library
    library.set_folder(b.get('path') or '', **{k: b[k] for k in ('teacher', 'collapsed', 'name', 'no_summary', 'rule', 'asr', 'asr_model') if k in b})
    return {'groups': library.view() if b.get('refresh') else None}
