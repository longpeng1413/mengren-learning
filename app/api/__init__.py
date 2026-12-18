"""API 路由注册表与按需懒加载分派器。

新增或拆分接口时只需维护 ROUTES 映射表；启动窗口前不会导入任何重型业务模块。
"""
import importlib

ROUTES = {
    # window / 文件对话框 / 打印 / 退出
    'pick_media': ('api.window', 'do_pick_media'),
    'pick_media_multi': ('api.window', 'do_pick_media_multi'),
    'pick_text': ('api.window', 'do_pick_text'),
    'pick_file': ('api.window', 'do_pick_file'),
    'pick_folder': ('api.window', 'do_pick_folder'),
    'save_dialog': ('api.window', 'do_save_dialog'),
    'dropped': ('api.window', 'do_dropped'),
    'reveal': ('api.window', 'do_reveal'),
    'print_pdf': ('api.window', 'do_print_pdf'),
    'print_state': ('api.window', 'do_print_state'),
    'open_file': ('api.window', 'do_open_file'),
    'quit': ('api.window', 'do_quit'),
    # settings / 账号 / 老师档案 / 导入导出 / 日志
    'settings': ('api.settings', 'do_settings'),
    'recent': ('api.settings', 'do_recent'),
    'models': ('api.settings', 'do_models'),
    'test': ('api.settings', 'do_test'),
    'teacher_save': ('api.settings', 'do_teacher_save'),
    'teacher_delete': ('api.settings', 'do_teacher_delete'),
    'codex_login': ('api.settings', 'do_codex_login'),
    'codex_finish': ('api.settings', 'do_codex_finish'),
    'codex_logout': ('api.settings', 'do_codex_logout'),
    'chatgpt_login': ('api.settings', 'do_chatgpt_login'),
    'chatgpt_finish': ('api.settings', 'do_chatgpt_finish'),
    'chatgpt_logout': ('api.settings', 'do_chatgpt_logout'),
    'export_settings': ('api.settings', 'do_export_settings'),
    'import_settings': ('api.settings', 'do_import_settings'),
    'set_storage': ('api.settings', 'do_set_storage'),
    'cache_clear': ('api.settings', 'do_cache_clear'),
    'open_dir': ('api.settings', 'do_open_dir'),
    'about': ('api.settings', 'do_about'),
    'log': ('api.settings', 'do_log'),
    # media / 打开与保存 / 任务 / 术语 / 剪藏 / TTS / 本机识别
    'open': ('api.media', 'do_open'),
    'save': ('api.media', 'do_save'),
    'position': ('api.media', 'do_position'),
    'doc': ('api.media', 'do_doc'),
    'steps': ('api.media', 'do_steps'),
    'translate_cues': ('api.media', 'do_translate_cues'),
    'job': ('api.media', 'do_job'),
    'cancel': ('api.media', 'do_cancel'),
    'chat': ('api.media', 'do_chat'),
    'coverage': ('api.media', 'do_coverage'),
    'export': ('api.media', 'do_export'),
    'text': ('api.media', 'do_text'),
    'clip': ('api.media', 'do_clip'),
    'clip_record': ('api.media', 'do_clip_record'),
    'split_time': ('api.media', 'do_split_time'),
    'frame_url': ('api.media', 'do_frame_url'),
    'tts': ('api.media', 'do_tts'),
    'tts_voices': ('api.media', 'do_tts_voices'),
    'local_asr_status': ('api.media', 'do_local_asr_status'),
    'local_asr_download': ('api.media', 'do_local_asr_download'),
    'local_asr_delete': ('api.media', 'do_local_asr_delete'),
    'local_asr_test': ('api.media', 'do_local_asr_test'),
    'terms_add': ('api.media', 'do_terms_add'),
    'glossary_plan': ('api.media', 'do_glossary_plan'),
    'glossary_create': ('api.media', 'do_glossary_create'),
    'terms_preview': ('api.media', 'do_terms_preview'),
    'terms_view': ('api.media', 'do_terms_view'),
    'terms_pending_filter': ('api.media', 'do_terms_pending_filter'),
    # queue / 后台整理队列
    'bg_add': ('api.queue', 'do_bg_add'),
    'folder_rule': ('api.queue', 'do_folder_rule'),
    'bg_add_folder': ('api.queue', 'do_bg_add_folder'),
    'bg_list': ('api.queue', 'do_bg_list'),
    'bg_cancel': ('api.queue', 'do_bg_cancel'),
    'bg_clear': ('api.queue', 'do_bg_clear'),
    'bg_pause': ('api.queue', 'do_bg_pause'),
    'bg_resume': ('api.queue', 'do_bg_resume'),
    'bg_live': ('api.queue', 'do_bg_live'),
    # library / 媒体库树与重命名
    'library': ('api.library', 'do_library'),
    'library_add_folder': ('api.library', 'do_library_add_folder'),
    'library_add_files': ('api.library', 'do_library_add_files'),
    'library_reorder': ('api.library', 'do_library_reorder'),
    'rename': ('api.library', 'do_rename'),
    'library_remove': ('api.library', 'do_library_remove'),
    'library_set': ('api.library', 'do_library_set'),
    # book / 书籍与文档
    'book_pages': ('api.book', 'do_book_pages'),
    'book_read': ('api.book', 'do_book_read'),
    'book_ocr': ('api.book', 'do_book_ocr'),
    'book_fig': ('api.book', 'do_book_fig'),
    'book_page_img': ('api.book', 'do_book_page_img'),
    'book_chat': ('api.book', 'do_book_chat'),
    'book_chat_clear': ('api.book', 'do_book_chat_clear'),
    'book_chapters': ('api.book', 'do_book_chapters'),
    'book_clip': ('api.book', 'do_book_clip'),
    # mentor / 老师工作台、蒸馏、圆桌与主题蒸馏
    'mentor_list': ('api.mentor', 'do_mentor_list'),
    'mentor_pick': ('api.mentor', 'do_mentor_pick'),
    'mentor_add': ('api.mentor', 'do_mentor_add'),
    'mentor_open': ('api.mentor', 'do_mentor_open'),
    'mentor_refresh': ('api.mentor', 'do_mentor_refresh'),
    'mentor_remove': ('api.mentor', 'do_mentor_remove'),
    'mentor_chat': ('api.mentor', 'do_mentor_chat'),
    'mentor_chats': ('api.mentor', 'do_mentor_chats'),
    'mentor_chat_rename': ('api.mentor', 'do_mentor_chat_rename'),
    'mentor_chat_delete': ('api.mentor', 'do_mentor_chat_delete'),
    'mentor_ask': ('api.mentor', 'do_mentor_ask'),
    'mentor_save': ('api.mentor', 'do_mentor_save'),
    'mentor_save_all': ('api.mentor', 'do_mentor_save_all'),
    'mentor_favorites': ('api.mentor', 'do_mentor_favorites'),
    'mentor_quote': ('api.mentor', 'do_mentor_quote'),
    'distill_target': ('api.mentor', 'do_distill_target'),
    'distill_create': ('api.mentor', 'do_distill_create'),
    'distill_add': ('api.mentor', 'do_distill_add'),
    'distill_remove_lesson': ('api.mentor', 'do_distill_remove_lesson'),
    'distill_status': ('api.mentor', 'do_distill_status'),
    'distill_start': ('api.mentor', 'do_distill_start'),
    'prompts': ('api.mentor', 'do_prompts'),
    'round_list': ('api.mentor', 'do_round_list'),
    'round_new': ('api.mentor', 'do_round_new'),
    'round_load': ('api.mentor', 'do_round_load'),
    'round_ask': ('api.mentor', 'do_round_ask'),
    'round_reply': ('api.mentor', 'do_round_reply'),
    'round_summary': ('api.mentor', 'do_round_summary'),
    'round_rename': ('api.mentor', 'do_round_rename'),
    'round_delete': ('api.mentor', 'do_round_delete'),
    'round_save': ('api.mentor', 'do_round_save'),
    'topic_get': ('api.mentor', 'do_topic_get'),
    'topic_start': ('api.mentor', 'do_topic_start'),
    'topic_delete': ('api.mentor', 'do_topic_delete'),
    # shot / 截图编辑
    'shot_translate': ('api.shot', 'do_shot_translate'),
    'shot_copy': ('api.shot', 'do_shot_copy'),
    'shot_save': ('api.shot', 'do_shot_save'),
    # update / 软件更新
    'check_update': ('api.update', 'do_check_update'),
    'update_download': ('api.update', 'do_update_download'),
    'update_cancel': ('api.update', 'do_update_cancel'),
    'update_apply': ('api.update', 'do_update_apply'),
    'update_result': ('api.update', 'do_update_result'),
}

_CACHE = {}


def resolve(name: str):
    """按操作名懒加载并缓存对应的 handler 函数。"""
    key = str(name)
    fn = _CACHE.get(key)
    if fn is not None:
        return fn
    spec = ROUTES.get(key)
    if spec is None:
        return None
    mod_name, attr = spec
    mod = importlib.import_module(mod_name)
    fn = getattr(mod, attr)
    _CACHE[key] = fn
    return fn
