"""缓存清理，防止越用越大。
- 抽出来的音频（audio/*.wav，1 小时视频约 115MB）：只在识别时用，保留 3 天；
- 转换后的视频（play/*.mp4）：30 天没打开过的删掉（需要时会重新转换；2026-10-14 播放规则改了以后，有些以前转换的已经用不上了），总量超过 5GB 时再先删最久没用的；
- 识别时切出来的临时片段（chunks-*）：软件异常退出时可能留下，启动时清掉；
- 崩溃日志超过 1MB 时只保留后半部分。
日志本身由 RotatingFileHandler 控制：app.log 最多 4 个文件 × 2MB。"""
import os
import shutil
import time
from pathlib import Path

from .config import CACHE_DIR, LOG_DIR, OLD_CACHE_DIR, OLD_LOG_DIR, OLD_WEBVIEW_DIR
from .log import log

AUDIO_DAYS = 3
PLAY_LIMIT = 5 * 1024 ** 3
PLAY_DAYS = 30
FRAME_DAYS = 30


def _size(path: Path) -> int:
    total = 0
    for root, _, files in os.walk(path):
        for f in files:
            try:
                total += os.path.getsize(os.path.join(root, f))
            except OSError:
                pass
    return total


def info() -> dict:
    return {'cache': _size(CACHE_DIR) if CACHE_DIR.exists() else 0, 'logs': _size(LOG_DIR) if LOG_DIR.exists() else 0}


def remove_old_locations() -> int:
    """旧版本把缓存、日志和浏览器数据放在 C 盘，换了位置以后清掉。"""
    freed = 0
    for old, new in ((OLD_CACHE_DIR, CACHE_DIR), (OLD_LOG_DIR, LOG_DIR), (OLD_WEBVIEW_DIR, CACHE_DIR / 'webview')):
        try:
            if old.exists() and old.resolve() != new.resolve():
                freed += _size(old)
                shutil.rmtree(old, ignore_errors=True)
                if old == OLD_CACHE_DIR and not any(old.parent.iterdir()):
                    old.parent.rmdir()
        except OSError:
            pass
    if freed:
        log.info('清掉旧位置的缓存和日志，释放 %.1f MB', freed / 1024 ** 2)
    return freed


def clean_marks(days=1, busy_grace=30) -> int:
    """%APPDATA%\\猛人学习\\locks 和 tasks 里留下的小文件：
    - 每节课保存时用的锁文件（0 字节，一节课一个）：一天没用、也没有程序占着的删掉，下次保存会重新建；
    - 「正在整理」标记：整理它的程序已经不在了的删掉；
    - 任务记录写到一半留下的临时文件。
    任务记录本身最多留 300 条（tasks.py）。返回删了几个。"""
    from . import tasks
    from .config import DATA_DIR
    now, n = time.time(), 0
    for f in list((DATA_DIR / 'locks').glob('*.lock')) + list((DATA_DIR / 'tasks').glob('*.tmp')):
        try:
            if now - f.stat().st_mtime > days * 86400:
                f.unlink()  # 别的程序正开着它时删不掉，跳过
                n += 1
        except OSError:
            pass
    for f in (DATA_DIR / 'locks').glob('*.busy'):
        try:
            if now - f.stat().st_mtime < busy_grace:
                continue
            if tasks.busy(f.stem) is not None:
                continue
            with open(f, 'r+b') as fp:
                if not tasks.try_os_lock(fp):
                    continue
                tasks.os_unlock(fp)
            f.unlink()
            n += 1
        except OSError:
            pass
    return n


def cleanup(clear_all=False) -> int:
    """返回释放的字节数。"""
    freed = 0 if clear_all else remove_old_locations()
    clean_marks()
    if clear_all:
        try:
            from . import index as idx_mod
            idx_mod.reset()
        except Exception:  # noqa: BLE001
            pass
    try:  # 本机识别模型 7 天没续上的半截下载（模型本身不在缓存里，「清空缓存」也不删它，设置里单独删）
        from . import local_asr
        local_asr.cleanup()
    except Exception:  # noqa: BLE001
        pass
    now = time.time()
    if not CACHE_DIR.exists():
        return 0
    for d in CACHE_DIR.glob('chunks-*'):
        try:
            newest = max((f.stat().st_mtime for f in d.rglob('*')), default=d.stat().st_mtime)
            if clear_all or now - newest > 3600:
                freed += _size(d)
                shutil.rmtree(d, ignore_errors=True)
        except OSError:
            pass
    for f in (CACHE_DIR / 'audio').glob('*'):
        try:
            st = f.stat()
            if clear_all or now - st.st_mtime > AUDIO_DAYS * 86400 or ('.part' in f.name and now - st.st_mtime > 3600):
                freed += st.st_size
                f.unlink()
        except OSError:
            pass
    plays = []
    for f in (CACHE_DIR / 'play').glob('*'):
        try:
            st = f.stat()
            if clear_all or ('.part' in f.name and now - st.st_mtime > 3600) or now - st.st_mtime > PLAY_DAYS * 86400:
                freed += st.st_size
                f.unlink()
            else:
                plays.append((st.st_mtime, st.st_size, f))
        except OSError:
            pass
    total = sum(s for _, s, _ in plays)
    for _, size, f in sorted(plays):  # 最久没用的先删
        if total <= PLAY_LIMIT:
            break
        try:
            f.unlink()
            total -= size
            freed += size
        except OSError:
            pass
    # 扫描书识别文字（ocr.py）的临时文件：正常做完就删了；软件中途退出留下的（一小时前的），这里清掉
    for x in (CACHE_DIR / 'ocr').glob('*'):
        try:
            if x.name not in ('winocr.ps1', 'winocr_pipe.ps1') and (clear_all or now - x.stat().st_mtime > 3600):
                freed += _size(x) if x.is_dir() else x.stat().st_size
                shutil.rmtree(x, ignore_errors=True) if x.is_dir() else x.unlink()
        except OSError:
            pass
    # 关键帧截图、书籍页面图：30 天没用过的删掉，需要时会重新生成
    for d in list((CACHE_DIR / 'frames').glob('*')) + list((CACHE_DIR / 'pages').glob('*')):
        try:
            newest = max((f.stat().st_mtime for f in d.iterdir()), default=d.stat().st_mtime)
            if clear_all or now - newest > FRAME_DAYS * 86400:
                freed += _size(d)
                shutil.rmtree(d, ignore_errors=True)
        except OSError:
            pass
    if freed:
        log.info('清理缓存，释放 %.1f MB', freed / 1024 ** 2)
    return freed


def touch(path) -> None:
    """记一下最近用过（转换后的视频按最近使用时间保留）。"""
    try:
        os.utime(path, None)
    except OSError:
        pass
