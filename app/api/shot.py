"""截图编辑、识别翻译、剪贴板复制与另存为接口。"""
import os
import re


def _shot_src(b):
    path = b.get('path')
    if not path or not os.path.isfile(path):
        raise ValueError('视频文件不见了')
    return path, float(b.get('t') or 0)


def _shot_image(b):
    from core import frames, media, shotedit
    path, t = _shot_src(b)
    return shotedit.render_image(frames.grab(path, t), shotedit.norm_marks(b.get('marks')), media.norm_crop(b.get('crop')))


def do_shot_translate(api, b):
    from core import config, frames, media, shotedit
    path, t = _shot_src(b)
    return shotedit.translate_items(config.load(), frames.grab(path, t), flip=bool(b.get('flip')),
                                    crop=media.norm_crop(b.get('crop')), wh=b.get('wh'))


def do_shot_copy(api, b):
    from core import shotedit
    shotedit.copy_to_clipboard(_shot_image(b))
    return {}


def do_shot_save(api, b):
    import webview
    dest = b.get('dest')
    if not dest:
        name = re.sub(r'[\\/:*?"<>|]+', '_', str(b.get('name') or '截图'))[:80] + '.png'
        r = api._window.create_file_dialog(webview.FileDialog.SAVE, save_filename=name, file_types=('PNG 图片 (*.png)', 'JPG 图片 (*.jpg)'))
        if not r:
            return {'path': None}
        dest = r if isinstance(r, str) else r[0]
    if not dest.lower().endswith(('.png', '.jpg', '.jpeg')):
        dest += '.png'
    img = _shot_image(b)
    if dest.lower().endswith('.png'):
        img.save(dest, 'PNG')
    else:
        img.save(dest, 'JPEG', quality=92)
    return {'path': dest}
