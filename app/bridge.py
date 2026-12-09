"""界面与后台之间的桥：界面通过 window.pywebview.api.call(名称, 参数) 调用这里的函数。
不开本地网络端口（有的电脑上安全软件或代理会干扰 127.0.0.1 连接），视频直接用 file:// 播放。
内部按业务域拆分为 app/api/* 子模块，按需懒加载核心模块以加快冷启动。"""
import threading
import time

from api import resolve as _resolve_handler
from api.window import MEDIA_FILTER, close_print_preview as _close_print_preview, file_url, on_ui as _run_on_ui
from core.errors import AppError
from core.log import log

__all__ = ['Api', 'MEDIA_FILTER', 'file_url']


class Api:
    def __init__(self):
        self._window = None
        self._quit = threading.Event()
        self._printing = False  # 打印预览开着（2026-11-02）：这时点右上角 × 只关掉打印预览（main.on_closing）
        self._version = ''
        self._bundled = None
        self._update = None  # 检查更新查到的新版本信息（下载要用）
        self._update_plan = None  # 下载、解压好的新版本，等用户点「换新版本」
        self._exit_for_update = None  # main.py 设：保存后退出（和托盘「退出」一样）

    def __getattr__(self, attr: str):
        if attr.startswith('do_'):
            fn = _resolve_handler(attr[3:])
            if fn is not None:
                return lambda b=None: fn(self, b or {})
        raise AttributeError(attr)

    # pywebview 会把 Api 的公开方法暴露给界面；统一从 call 进来，出错时返回 {'ok': False, 'error': …}
    def call(self, name, body=None):
        op = str(name)
        custom = self.__dict__.get('do_' + op)
        fn = (lambda _api, b: custom(b)) if callable(custom) else _resolve_handler(op)
        if fn is None:
            return {'ok': False, 'error': '未知操作：' + op}
        if body is None:
            body = {}
        elif not isinstance(body, dict):
            return {'ok': False, 'error': '参数格式不对'}
        t0 = time.time()
        try:
            out = fn(self, body)
            if not isinstance(out, dict):
                out = {} if out is None else {'result': out}
            out.setdefault('ok', True)
            return out
        except (AppError, OSError, ValueError, TimeoutError) as e:
            log.warning('%s 失败：%s', op, e)
            return {'ok': False, 'error': str(e)}
        except Exception as e:
            log.exception('%s 出错', op)
            return {'ok': False, 'error': f'出错了：{e}（详情已写入日志）'}
        finally:
            spent = time.time() - t0
            if spent > 8 and op not in ('pick_media', 'pick_media_multi', 'pick_folder', 'save_dialog', 'library_add_folder', 'library_add_files'):
                log.warning('%s 用了 %.1f 秒', op, spent)
            elif op not in ('job', 'position'):
                log.debug('%s %.2fs', op, spent)

    def _on_ui(self, fn):
        return _run_on_ui(self, fn)

    def close_print_preview(self):
        return _close_print_preview(self)

    def _switch_to_chatgpt(self):
        from api.settings import _switch_to_chatgpt
        return _switch_to_chatgpt()
