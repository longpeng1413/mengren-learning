"""老师工作台、老师蒸馏、圆桌讨论与主题蒸馏接口。"""
import os

from core import config
from core.log import log


def do_mentor_list(api, b):
    from core import mentor
    return {'mentors': mentor.list_mentors()}


def do_mentor_pick(api, b):
    import webview
    from core import distill
    vault = (config.load().get('obsidian') or {}).get('vault') or ''
    tries = [os.path.join(vault, distill.KB_DIR, distill.MENTOR_SUB), os.path.join(vault, distill.KB_DIR)] if vault else []
    start = next((p for p in tries if os.path.isdir(p)), vault)
    r = api._window.create_file_dialog(webview.FileDialog.FOLDER, directory=start or '')
    return {'folder': r[0] if r else ''}


def do_mentor_add(api, b):
    from core import mentor
    folder = b.get('folder')
    if not folder:
        folder = do_mentor_pick(api, b)['folder']
        if not folder:
            return {'mentor': None}
    m = mentor.add(folder)
    return {'mentor': m, 'mentors': mentor.list_mentors()}


def do_mentor_open(api, b):
    from core import mentor
    return mentor.overview(b.get('id'))


def do_mentor_refresh(api, b):
    from core import mentor
    mentor.refresh(b.get('id'))
    return mentor.overview(b.get('id'))


def do_mentor_remove(api, b):
    from core import distill, mentor
    if distill.running(b.get('id')):
        raise ValueError('这位老师正在蒸馏，先停止蒸馏再移除')
    mentor.remove(b.get('id'))
    return {'mentors': mentor.list_mentors()}


def do_mentor_chat(api, b):
    from core import mentor
    cid = b.get('cid')
    return {'chat': mentor.load_chat(b.get('id'), cid) if cid else mentor.new_chat(b.get('id'))}


def do_mentor_chats(api, b):
    from core import mentor
    return {'chats': mentor.search(b.get('id'), b.get('q') or '')}


def do_mentor_chat_rename(api, b):
    from core import mentor
    return {'chat': mentor.rename_chat(b.get('id'), b.get('cid'), b.get('title'))}


def do_mentor_chat_delete(api, b):
    from core import mentor
    if b.get('all'):
        return {'deleted': mentor.delete_all_chats(b.get('id'))}
    mentor.delete_chat(b.get('id'), b.get('cid'))
    return {'deleted': 1}


def do_mentor_ask(api, b):
    from core import jobs, llm, mentor, workflow
    mid, cid, q = b.get('id'), b.get('cid'), str(b.get('question') or '').strip()
    if not q:
        raise ValueError('问题是空的')
    s, name = llm.for_task(config.load(), 'mentor')
    llm.check(s, name)
    m = mentor.get(mid)
    chat = mentor.load_chat(mid, cid)
    messages, used = mentor.build_messages(m, chat['messages'], q)
    model = workflow.model_of(s, name)
    mentor.append(mid, cid, {'role': 'user', 'content': q})
    log.info('老师对话：%s，资料 %d 字（观点 %d/%d 条，原文 %d 段），%s', m['name'], used['chars'], used['atoms'], used['atoms_total'], used['windows'], model)

    def run(job):
        parts = []
        try:
            for piece in llm.stream(s, name, messages, job.cancel):
                parts.append(piece)
                job.push([piece])
        finally:
            text = ''.join(parts).strip()
            if text:
                stopped = job.cancel.is_set()
                mentor.append(mid, cid, {'role': 'assistant', 'content': text + ('\n\n（已停止）' if stopped else ''), 'model': model})
        return {'chat': mentor.load_chat(mid, cid), 'used': used}
    return {'job': jobs.start('mentor', run).id, 'used': used}


def do_mentor_save(api, b):
    from core import mentor
    return mentor.save_favorite(b.get('id'), b.get('cid'), b.get('index'))


def do_mentor_save_all(api, b):
    from core import mentor
    return mentor.save_all(b.get('id'), b.get('cid'))


def do_mentor_favorites(api, b):
    from core import mentor
    return mentor.favorites(b.get('id'))


def do_mentor_quote(api, b):
    from core import mentor
    return mentor.quote(b.get('id'), str(b.get('sid') or ''), float(b.get('t') or 0))


def do_distill_target(api, b):
    from core import distill, mentor
    folder = distill.target_folder(b.get('name'))
    have = [p.name for p in folder.glob('*.md')] if folder.is_dir() else []
    m = next((x for x in mentor.list_mentors(chats=False) if mentor.same_path(x['folder'], folder)), None)
    return {'folder': str(folder), 'files': have, 'mentor': m}


def do_distill_create(api, b):
    from core import distill, mentor
    m = distill.create(b.get('name'), b.get('paths') or [])
    return {'mentor': m, 'mentors': mentor.list_mentors()}


def do_distill_add(api, b):
    from core import distill, mentor
    paths = distill.check_paths(b.get('paths') or []) if b.get('paths') else []
    n = distill.add_lessons(b.get('id'), paths)
    return {'added': n, 'mentors': mentor.list_mentors()}


def do_distill_remove_lesson(api, b):
    from core import distill
    distill.remove_lesson(b.get('id'), str(b.get('sid') or ''))
    return distill.status(b.get('id'))


def do_distill_status(api, b):
    from core import distill
    return distill.status(b.get('id'))


def do_distill_start(api, b):
    from core import distill
    return distill.start(b.get('id'), bool(b.get('force')))


def do_prompts(api, b):
    from core import roundtable
    return {'prompts': roundtable.prompt_list()}


def do_round_list(api, b):
    from core import roundtable
    return {'rounds': roundtable.list_rounds(), 'topics': roundtable.list_topics(), 'folders': roundtable.TOPIC_FOLDERS}


def do_round_new(api, b):
    from core import roundtable
    return {'chat': roundtable.new_round(b.get('mentors') or [])}


def do_round_load(api, b):
    from core import roundtable
    c = roundtable.load_round(b.get('cid'))
    return {'chat': c, 'running': roundtable.running(c['id'])}


def do_round_ask(api, b):
    from core import roundtable
    return roundtable.ask(b.get('cid'), b.get('question'), b.get('summarize', True) is not False)


def do_round_reply(api, b):
    from core import roundtable
    return roundtable.reply(b.get('cid'), b.get('summarize', True) is not False)


def do_round_summary(api, b):
    from core import roundtable
    return roundtable.summarize(b.get('cid'))


def do_round_rename(api, b):
    from core import roundtable
    return {'chat': roundtable.rename_round(b.get('cid'), b.get('title'))}


def do_round_delete(api, b):
    from core import roundtable
    roundtable.delete_round(b.get('cid'))
    return {}


def do_round_save(api, b):
    from core import roundtable
    return roundtable.save_round(b.get('cid'), b.get('folder'))


def do_topic_get(api, b):
    from core import roundtable
    return roundtable.get_topic(b.get('id'))


def do_topic_start(api, b):
    from core import roundtable
    return roundtable.start_topic(b.get('topic'), b.get('mentors') or [], b.get('folder'), b.get('note') or '', b.get('id'))


def do_topic_delete(api, b):
    from core import roundtable
    roundtable.delete_topic(b.get('id'))
    return {}
