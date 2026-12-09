"""猛人学习：在独立窗口里打开界面。界面直接调用 bridge.Api，不开网络端口。
python app/main.py [--debug]   （--debug 打开开发者工具，日志记得更详细）"""
import json
import os
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

if len(sys.argv) >= 2 and sys.argv[1] == '--ocr-worker':  # 截图认字的小进程（core/ppocr.py）：不开窗口、不读设置
    from core import ppocr
    if '--serve' in sys.argv[2:]:
        idle = 180.0
        for a in sys.argv[2:]:
            if a.startswith('--idle='):
                try:
                    idle = max(0.1, float(a.split('=', 1)[1]))
                except ValueError:
                    pass
        sys.exit(ppocr.serve(idle_timeout=idle))
    if len(sys.argv) >= 4:
        sys.exit(ppocr.worker(sys.argv[2], sys.argv[3]))
    sys.exit(2)

from core import config  # noqa: E402
from core.log import dump_threads, log, setup as setup_log  # noqa: E402

setup_log(debug='--debug' in sys.argv)

VERSION = '1.14.16'


_instance = None  # 保持互斥锁的句柄，进程退出时自动释放


def single_instance() -> bool:
    """同一份数据（%APPDATA%\\猛人学习）只允许开一个窗口。已经开着时切到那个窗口并返回 False。
    刚关掉又马上打开时，旧进程可能还没退完，最多等 5 秒。"""
    global _instance
    if os.name != 'nt' or '--selftest' in ' '.join(sys.argv):
        return True
    import ctypes
    k32, u32 = ctypes.windll.kernel32, ctypes.windll.user32
    k32.CreateMutexW.restype = ctypes.c_void_p
    k32.CreateMutexW.argtypes = [ctypes.c_void_p, ctypes.c_bool, ctypes.c_wchar_p]
    k32.WaitForSingleObject.argtypes = [ctypes.c_void_p, ctypes.c_uint32]
    k32.WaitForSingleObject.restype = ctypes.c_uint32
    name = 'Local\\MengrenLearning-' + _data_key()
    _instance = k32.CreateMutexW(None, False, name)
    if not _instance:
        return True
    if k32.WaitForSingleObject(_instance, 5000) in (0, 0x80):  # 拿到了（或上一个进程异常退出留下的）
        return True
    if not bring_front():
        u32.MessageBoxW(None, '猛人学习已经打开了。', config.APP_NAME, 0x40)
    return False


def _data_key() -> str:
    import hashlib
    return hashlib.md5(str(config.DATA_DIR).lower().encode('utf-8')).hexdigest()[:12]


def quit_event(create: bool):
    """「请退出」信号：运行 猛人学习.exe --quit 时，让正在运行的猛人学习保存后退出（点 × 只会收到托盘）。"""
    import ctypes
    k32 = ctypes.windll.kernel32
    k32.CreateEventW.restype = k32.OpenEventW.restype = ctypes.c_void_p
    k32.CreateEventW.argtypes = [ctypes.c_void_p, ctypes.c_bool, ctypes.c_bool, ctypes.c_wchar_p]
    k32.OpenEventW.argtypes = [ctypes.c_uint32, ctypes.c_bool, ctypes.c_wchar_p]
    name = 'Local\\MengrenLearningQuit-' + _data_key()
    return k32.CreateEventW(None, True, False, name) if create else k32.OpenEventW(0x0002, False, name)  # EVENT_MODIFY_STATE


def request_quit() -> bool:
    """通知正在运行的猛人学习退出。没有在运行返回 False。"""
    import ctypes
    h = quit_event(False)
    if not h:
        return False
    ctypes.windll.kernel32.SetEvent(ctypes.c_void_p(h))
    return True


def _win_pid_file() -> Path:
    return config.DATA_DIR / 'locks' / f'window-{_data_key()}.pid'


def _save_window_pid():
    try:
        from core import store
        store.atomic_write_text(_win_pid_file(), str(os.getpid()))
    except OSError:
        pass


def _find_app_window():
    """查找猛人学习自己的主窗口句柄，避免 FindWindowW(None, '猛人学习') 误唤起同名资源管理器/浏览器窗口。"""
    if os.name != 'nt':
        return 0
    import ctypes
    from ctypes import wintypes
    u32, k32 = ctypes.windll.user32, ctypes.windll.kernel32
    ENUM_PROC = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    u32.GetWindowTextLengthW.argtypes = [wintypes.HWND]
    u32.GetWindowTextLengthW.restype = ctypes.c_int
    u32.GetWindowTextW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
    u32.GetWindowTextW.restype = ctypes.c_int
    u32.GetClassNameW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
    u32.GetClassNameW.restype = ctypes.c_int
    u32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
    u32.GetWindowThreadProcessId.restype = wintypes.DWORD
    u32.EnumWindows.argtypes = [ENUM_PROC, wintypes.LPARAM]
    u32.EnumWindows.restype = wintypes.BOOL
    k32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
    k32.OpenProcess.restype = wintypes.HANDLE
    k32.QueryFullProcessImageNameW.argtypes = [wintypes.HANDLE, wintypes.DWORD, wintypes.LPWSTR, ctypes.POINTER(wintypes.DWORD)]
    k32.QueryFullProcessImageNameW.restype = wintypes.BOOL
    k32.CloseHandle.argtypes = [wintypes.HANDLE]
    k32.CloseHandle.restype = wintypes.BOOL
    want_pid = 0
    try:
        want_pid = int(_win_pid_file().read_text(encoding='utf-8').strip())
    except (OSError, ValueError):
        want_pid = 0
    allowed_exes = (config.APP_NAME.lower() + '.exe', 'python.exe', 'pythonw.exe')
    matches = []

    @ENUM_PROC
    def enum_cb(hwnd, _lp):
        length = u32.GetWindowTextLengthW(hwnd)
        if length != len(config.APP_NAME):
            return True
        buf = ctypes.create_unicode_buffer(length + 1)
        u32.GetWindowTextW(hwnd, buf, length + 1)
        if buf.value != config.APP_NAME:
            return True
        cls = ctypes.create_unicode_buffer(128)
        u32.GetClassNameW(hwnd, cls, 128)
        if cls.value in ('CabinetWClass', 'ExploreWClass'):  # 资源管理器文件夹窗口
            return True
        pid = wintypes.DWORD(0)
        u32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
        if want_pid and pid.value == want_pid:
            matches.insert(0, hwnd)
            return False
        h = k32.OpenProcess(0x1000, False, pid.value)
        exe_name = ''
        if h:
            try:
                nbuf = ctypes.create_unicode_buffer(512)
                nlen = wintypes.DWORD(512)
                if k32.QueryFullProcessImageNameW(h, 0, nbuf, ctypes.byref(nlen)):
                    exe_name = Path(nbuf.value).name.lower()
            finally:
                k32.CloseHandle(h)
        if exe_name in allowed_exes:
            matches.append(hwnd)
        return True

    u32.EnumWindows(enum_cb, 0)
    return matches[0] if matches else 0


def bring_front() -> bool:
    """把猛人学习的窗口显示到最前面（收在托盘里、最小化的也行）。找不到窗口返回 False。"""
    if os.name != 'nt':
        return False
    import ctypes
    from ctypes import wintypes
    u32 = ctypes.windll.user32
    u32.ShowWindow.argtypes = [wintypes.HWND, ctypes.c_int]
    u32.ShowWindow.restype = wintypes.BOOL
    u32.IsIconic.argtypes = [wintypes.HWND]
    u32.IsIconic.restype = wintypes.BOOL
    u32.SetForegroundWindow.argtypes = [wintypes.HWND]
    u32.SetForegroundWindow.restype = wintypes.BOOL
    hwnd = _find_app_window()
    if not hwnd:
        return False
    u32.ShowWindow(hwnd, 5)  # 显示
    if u32.IsIconic(hwnd):
        u32.ShowWindow(hwnd, 9)  # 还原
    u32.SetForegroundWindow(hwnd)
    return True


def log_data_files():
    """启动自检：记下这次实际读的数据文件夹和文件（大小、修改时间、媒体库条数），
    以后再出现「设置 / 媒体库变空」能从日志直接看出读的是哪份。不记内容，不记密钥。"""
    try:
        parts = []
        for f in (config.SETTINGS_FILE, config.LIBRARY_FILE, config.TEACHERS_FILE):
            if f.exists():
                st = f.stat()
                parts.append(f'{f.name} {st.st_size}B {time.strftime("%m-%d %H:%M:%S", time.localtime(st.st_mtime))}')
            else:
                parts.append(f'{f.name} 不存在')
        lib = config.load_library()
        log.info('数据文件夹：%s（APPDATA=%s）｜%s｜媒体库 %d 个文件夹、%d 个单独文件',
                 config.DATA_DIR, os.environ.get('APPDATA'), '；'.join(parts),
                 len(lib.get('folders') or []), len(lib.get('files') or []))
    except Exception as e:  # 自检本身不能影响启动
        log.warning('启动自检失败：%r', e)


def main():
    if '--quit' in sys.argv:  # 升级前用：让正在运行的那个保存后退出
        log.info('收到 --quit：%s', '已通知正在运行的猛人学习退出' if os.name == 'nt' and request_quit() else '猛人学习没有在运行')
        return
    log.info('==== 猛人学习 %s 启动（%s）====', VERSION, 'exe' if getattr(sys, 'frozen', False) else '源码')
    from core import unblock
    try:  # 解压出来的文件带「来自网络」标记时，.NET 不肯加载窗口要用的组件（2026-11-09 朋友的电脑双击没反应）
        unblock.clear_app_marks()
    except Exception:
        log.warning('去掉「来自网络」标记时出错', exc_info=True)
    from core import update, appdata
    selftest = '--selftest' in ' '.join(sys.argv)
    # 由其他打包应用（例如 Claude 桌面版）打开时，写设置会被 Windows 转存到那个应用的私有文件夹，
    # 和从桌面打开的不是同一份数据。这种情况通过资源管理器重新打开自己。
    if not selftest and appdata.is_virtualized() and appdata.relaunch_outside():
        return
    if not single_instance():
        log.info('已经有一个猛人学习开着，切到那个窗口后退出')
        return
    update.read_result()  # 在防转存与单实例检查之后读取上次更新结果；launched.txt 推迟到 on_loaded 再写
    _save_window_pid()
    if not selftest and not appdata.is_virtualized():
        appdata.adopt_virtual()  # 以前被转存走的设置、媒体库搬回来

    import webview
    from webview.dom import _dnd_state
    from bridge import Api

    try:
        for x in config.migrate():  # 一次性的设置调整（每项只做一次，见 config.migrate）
            log.info('设置调整：%s', x)
    except config.DataError:
        pass  # 设置读不出来，下面 config.load() 会提示原因
    except Exception:
        log.warning('一次性设置调整出错', exc_info=True)
    if selftest and '--fake-ai' in sys.argv:  # 界面自测：识别和 AI 换成假的，不联网、不花钱
        from core import fake_ai
        fake_ai.install()
        log.info('自测：用假的识别和 AI')
    from core import cache
    threading.Thread(target=cache.cleanup, daemon=True, name='cache-cleanup').start()
    api = Api()
    from core import portable
    api._bundled = portable.import_bundled(api)  # 解压即用：软件文件夹里附带的设置，第一次启动时自动导入
    try:
        s = config.load()
    except config.DataError as e:  # 设置文件读不出来：说明原因后退出，不带着空设置继续用（一保存就会冲掉真数据）
        log.error('启动时读不出设置：%s', e)
        if os.name == 'nt':
            import ctypes
            ctypes.windll.user32.MessageBoxW(None, str(e), config.APP_NAME, 0x10)
        return
    log_data_files()
    bg = '#f3f0ea' if s.get('theme') == 'light' else '#0e0e10'
    index = config.resource_dir() / 'web' / 'index.html'
    window = webview.create_window(config.APP_NAME, index.as_uri(), js_api=api, width=1440, height=900, min_size=(960, 600),
                                   background_color=bg, maximized=True, text_select=True)
    api._window = window
    api._version = VERSION

    loaded_once = [False]

    def on_loaded():
        log.info('界面加载完成')
        if loaded_once[0]:
            return
        loaded_once[0] = True
        try:
            from core import events
            events.attach(window)
        except Exception:
            log.warning('初始化事件推送失败', exc_info=True)
        update.mark_launched()  # 窗口与界面真正加载完成后再通知更新脚本成功启动（仅执行一次）
        # 从资源管理器拖文件进来：界面把文件交给浏览器内核（FilesDropped），pywebview 在这里记下完整路径，
        # 界面再用 api('dropped') 按文件名取。**不要再用 window.dom.document.events.dragover / drop**（DOMEventHandler）：
        # pywebview 每个事件都把目标元素连同整个页面打包成 JSON 发过来，拖动时每秒几十次，
        # 2026-10-19 用户在媒体库拖动文件夹排序时界面卡死（页面上开着 582 句字幕和 147 个文件的媒体库）。
        _dnd_state['num_listeners'] = max(1, _dnd_state['num_listeners'])
        threading.Thread(target=watchdog, daemon=True, name='watchdog').start()
        selftest = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--selftest=')), None)
        if selftest:
            threading.Thread(target=run_selftest, args=(selftest,), daemon=True, name='selftest').start()

    def run_selftest(path):
        """开发自测：执行测试脚本，把结果写到旁边的 .result.json。"""
        time.sleep(1.5)
        code = Path(path).read_text(encoding='utf-8')
        base = str(Path(path).resolve().parents[1] / 'test-media' / 'ui') + '\\'
        window.evaluate_js(f'window.__TEST_BASE = {json.dumps(base)};')
        window.evaluate_js(f'window.__DONE = null; ({code}).then(r => window.__DONE = r, e => window.__DONE = ["ERROR " + e])')
        result = None
        for _ in range(330):
            time.sleep(1)
            try:
                raw = window.evaluate_js('window.__DONE ? JSON.stringify(window.__DONE) : ""')
            except Exception as e:
                raw = json.dumps(['ERROR ' + repr(e)])
            if raw:
                result = json.loads(raw)
                break
        Path(path).with_suffix('.result.json').write_text(json.dumps(result or ['TIMEOUT'], ensure_ascii=False, indent=1), encoding='utf-8')
        if '--selftest-close' in sys.argv:  # 连关闭流程一起测：走一遍和托盘「退出」一样的关闭流程
            on_closing(force=True)
            return
        if '--keep' not in sys.argv:
            os._exit(0)

    # 界面卡住时把各线程当前在做什么写进日志，方便查原因
    def watchdog():
        wd_lock = threading.Lock()
        state = {'pending': None}
        while True:
            time.sleep(10)
            with closing_lock:
                if closing['started']:
                    return
            with wd_lock:
                pend = state['pending']
                if pend and time.time() - pend > 20:
                    dump_threads('界面超过 20 秒没有响应')
                    state['pending'] = time.time() + 600  # 同一次卡顿只记一次
                    continue
                if pend:
                    continue
                state['pending'] = time.time()

            def probe():
                try:
                    with closing_lock:
                        if closing['started']:
                            return
                    window.evaluate_js('1')
                except Exception:
                    pass
                finally:
                    with wd_lock:
                        state['pending'] = None
            threading.Thread(target=probe, daemon=True, name='probe').start()

    # 关闭：先取消这次关闭（关闭事件在界面线程里执行，不能在这里等界面），
    # 再在后台让界面保存，保存完（最多等 4 秒）才真正关窗。
    closing_lock = threading.Lock()
    closing = {'started': False, 'done': False}

    # 右下角托盘：点 × 时收进托盘（设置里可以改成直接退出）；自测时不用
    from tray import Tray
    tray = Tray(on_open=lambda: show_window(), on_quit=lambda: on_closing(force=True))
    if '--selftest' not in ' '.join(sys.argv):
        threading.Thread(target=tray.start, daemon=True, name='tray-init').start()
        if os.name == 'nt':
            def wait_quit():
                import ctypes
                h = quit_event(True)
                if h and ctypes.windll.kernel32.WaitForSingleObject(ctypes.c_void_p(h), 0xFFFFFFFF) == 0:
                    log.info('收到「请退出」信号（猛人学习.exe --quit）')
                    on_closing(force=True)
            threading.Thread(target=wait_quit, daemon=True, name='quit-signal').start()

    def show_window():
        try:
            window.show()
        except Exception:
            log.warning('显示窗口出错', exc_info=True)
        bring_front()

    def to_tray():
        try:
            window.hide()
        except Exception:
            log.exception('收到托盘时出错')
            return
        log.info('窗口收到右下角托盘')
        tray.tip()

    def close_to_tray():
        try:
            return bool(config.load().get('close_to_tray', True))
        except Exception:
            return True

    def on_closing(force=False):
        with closing_lock:
            if closing['done']:
                return True
            if closing['started']:
                return False
            if not force and api._printing:  # 打印预览开着（2026-11-02 用户：预览铺满窗口，想关它时常点到这个 ×）：只关掉打印预览
                threading.Thread(target=api.close_print_preview, daemon=True, name='close-print').start()
                return False
            if not force and tray.icon and close_to_tray():
                threading.Thread(target=to_tray, daemon=True, name='to-tray').start()
                return False
            closing['started'] = True
        try:
            from core import events
            events.mark_closing()
        except Exception:
            pass
        log.info('收到关闭请求，先保存字幕和播放进度')

        def notify():
            try:
                window.evaluate_js('window.prepareClose ? window.prepareClose() : window.pywebview.api.call("quit", {})')
            except Exception:
                log.exception('通知界面保存时出错')

        def _force_exit():
            try:
                config.flush_positions()
            except Exception:
                pass
            try:
                from core import ppocr
                ppocr.shutdown()
            except Exception:
                pass
            try:
                from core import store
                store.wait_idle(1.5)
            except Exception:
                pass
            try:
                from core import index
                index.close_all()
            except Exception:
                pass
            logging_shutdown()
            os._exit(0)

        def finish():
            # 通知界面保存放在另一个线程：evaluate_js 会一直等界面回答，界面卡死时（2026-10-19）这里永远等下去，点关闭没反应
            threading.Thread(target=notify, daemon=True, name='close-notify').start()
            if not api._quit.wait(4):
                log.warning('界面 4 秒内没有保存完，直接关闭')
            try:
                config.flush_positions()
            except Exception:
                pass
            try:
                from core import ppocr
                ppocr.shutdown()
            except Exception:
                pass
            try:
                from core import store
                store.wait_idle(2.0)
            except Exception:
                pass
            try:
                from core import index
                index.close_all()
            except Exception:
                pass
            with closing_lock:
                closing['done'] = True
            threading.Timer(3, _force_exit).start()  # 兜底：窗口关不掉（destroy 也卡住）时直接退出
            tray.stop()
            log.info('关闭窗口')
            try:
                window.destroy()
            except Exception:
                log.exception('关闭窗口出错')
            time.sleep(2)
            _force_exit()
        threading.Thread(target=finish, daemon=True, name='closing').start()
        return False

    api._exit_for_update = lambda: on_closing(force=True)  # 软件内更新：替换脚本启动后保存、退出
    window.events.loaded += on_loaded
    window.events.closing += on_closing
    storage = config.CACHE_DIR / 'webview'  # 浏览器内核的缓存，也放进缓存文件夹
    storage.mkdir(parents=True, exist_ok=True)
    exit_code = 0
    try:
        webview.start(gui='edgechromium', private_mode=False, storage_path=str(storage), debug='--debug' in sys.argv)
    except Exception as e:
        exit_code = 1  # 窗口启动失败必须以非 0 退出，确保软件内更新脚本触发自动回滚
        log.exception('窗口出错')
        unblock.show_fail(e)  # 以前只写日志，用户看到的是「双击没反应」
    log.info('==== 退出 ====')
    try:
        from core import events
        events.stop()
    except Exception:
        pass
    try:
        config.flush_positions()
    except Exception:
        pass
    try:
        from core import ppocr
        ppocr.shutdown()
    except Exception:
        pass
    try:
        from core import store
        store.wait_idle(2.0)
    except Exception:
        pass
    try:
        from core import index
        index.close_all()
    except Exception:
        pass
    logging_shutdown()
    os._exit(exit_code)


def logging_shutdown():
    import logging
    logging.shutdown()


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:  # 打开窗口之前就出错：也弹窗说明，不能一声不吭地退出
        log.exception('启动出错')
        from core import unblock as _unblock
        _unblock.show_fail(exc)
        logging_shutdown()
        os._exit(1)
