"""后台自测（不联网、不需要 API Key）。运行：.venv\\Scripts\\python tests\\test_backend.py
会把设置和缓存放到临时目录，不影响真实数据。"""
import copy
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

for _old in Path(tempfile.gettempdir()).glob('mengren-test-*'):  # 以前没删干净的（日志文件开着时删不掉）
    shutil.rmtree(_old, ignore_errors=True)
TMP = Path(tempfile.mkdtemp(prefix='mengren-test-'))
os.environ['APPDATA'] = str(TMP / 'appdata')
os.environ['LOCALAPPDATA'] = str(TMP / 'local')
ROOT = Path(__file__).resolve().parents[1]
if not (ROOT / 'test-media' / '旧格式.avi').exists():  # 测试视频不放进仓库，用 ffmpeg 生成
    subprocess.run([sys.executable, str(ROOT / 'tests' / 'make_test_media.py')], check=True)
(TMP / 'appdata' / '猛人字幕').mkdir(parents=True)  # 故意用改名前的位置，测试自动搬家
(TMP / 'appdata' / '猛人字幕' / 'settings.json').write_text(json.dumps({'storage_dir': str(TMP / 'store')}), encoding='utf-8')
sys.path.insert(0, str(ROOT / 'app'))

from bridge import Api  # noqa: E402
from core import asr, config, doc as docs, media  # noqa: E402

MEDIA = TMP / 'media'
MEDIA.mkdir()
shutil.copy(ROOT / 'test-media' / '演示视频.mp4', MEDIA / '演示视频.mp4')
shutil.copy(ROOT / 'test-media' / '演示视频.mp4.猛人字幕.json', MEDIA / '演示视频.mp4.猛人字幕.json')
shutil.copy(ROOT / 'test-media' / '旧格式.avi', MEDIA / '旧格式.avi')
api = Api()
passed = 0


def check(name, cond, detail=''):
    global passed
    if not cond:
        print('✗', name, detail)
        raise SystemExit(1)
    passed += 1
    print('✓', name)


def run_steps(path, steps, **kw):
    """界面的整理按钮：交给任务层，等它做完，返回任务结果（brief）。"""
    j = wait(api.call('steps', dict({'path': str(path), 'steps': steps}, **kw))['job'])
    return j['result']['task'] if j['status'] == 'done' else {'status': j['status'], 'error': j.get('error'), 'stages': []}


def stage(task, name):
    return next((x for x in task.get('stages') or [] if x['name'] == name), {})


def wait(job_id, timeout=120):
    t0 = time.time()
    while time.time() - t0 < timeout:
        j = api.call('job', {'id': job_id})['job']
        if j['status'] != 'running':
            return j
        time.sleep(0.2)
    raise TimeoutError(job_id)


# 改名：设置文件夹自动从 %APPDATA%\\猛人字幕 搬到 %APPDATA%\\猛人学习
check('改名后设置自动搬家', config.DATA_DIR.name == '猛人学习' and config.DATA_DIR.exists() and not (TMP / 'appdata' / '猛人字幕').exists()
      and config.load()['storage_dir'] == str(TMP / 'store'))

# 打开已有字幕的 mp4：直接播放，读回字幕
r = api.call('open', {'path': str(MEDIA / '演示视频.mp4')})
check('打开 mp4', r['ok'] and r['plan'] == 'direct' and r['src'].startswith('file:///'), r)
check('读回字幕', len(r['doc']['segments']) == 8 and r['doc']['lang'] == 'en')
check('初始进度为 0', r['position'] == 0)

# 保存修改 + 备份
d = r['doc']
d['segments'][0]['text'] = 'Edited line'
d['segments'].append({'start': 1.0, 'end': 2.0, 'text': '乱序插入', 'tr': ''})
s = api.call('save', {'path': r['path'], 'doc': d})
check('保存字幕（改名前的字幕文件存成新名字，旧文件去掉）', s['ok'] and s['stored'].endswith('.猛人学习.json') and not (MEDIA / '演示视频.mp4.猛人字幕.json').exists(), s)
again = api.call('open', {'path': r['path']})['doc']
check('保存后能读回修改', again['segments'][0]['text'] == 'Edited line')
check('保存时按时间排序', [x['start'] for x in again['segments']] == sorted(x['start'] for x in again['segments']))
check('留有上一版备份', Path(s['stored'] + '.bak').exists())
stale_doc = {'summary': '重点', 'segments': [{'text': '甲'}, {'text': '乙'}, {'text': '丙'}]}
stale_doc['summary_src'] = docs.summary_basis(stale_doc['segments'])
stale_doc['segments'][0]['text'] += '改'
stale_doc['segments'][1]['text'] += '改'
stale_doc['segments'][2]['text'] += '改'
stale_doc['summary_stale_dismissed'] = True
stale_doc['summary_stale_dismissed_src'] = docs.summary_basis(stale_doc['segments'])
check('取消提醒：只确认当时的字幕版本', not docs.summary_outdated(stale_doc))
stale_doc['segments'][0]['text'] += '新改'
check('取消后任一字幕变化都会再次提醒', docs.summary_outdated(stale_doc))

# 播放进度
api.call('position', {'path': r['path'], 't': 12.5})
check('记住播放进度', api.call('open', {'path': r['path']})['position'] == 12.5)

# avi（mpeg4 + mp3）需要转码
r2 = api.call('open', {'path': str(MEDIA / '旧格式.avi')})
check('avi 需要转换', r2['ok'] and r2['plan'] == 'transcode' and r2.get('convert_job'), r2)
j = wait(r2['convert_job'])
check('转换完成', j['status'] == 'done' and j['result']['src'].endswith('.mp4'), j)
r3 = api.call('open', {'path': str(MEDIA / '旧格式.avi')})
check('第二次打开直接用缓存', 'convert_job' not in r3 and r3['src'].endswith('.mp4'))

# 导出
out_txt = TMP / 'out.txt'
api.call('export', {'doc': again, 'dest': str(out_txt), 'format': 'txt', 'mode': 'both', 'timestamps': True})
txt = out_txt.read_text(encoding='utf-8-sig')
check('导出 TXT（双语+时间戳）', '[00:00] Edited line' in txt and '        欢迎来到交易心理学这一课' in txt and '今天我们聊聊' in txt, txt[:200])
out_srt = TMP / 'out.srt'
api.call('export', {'doc': again, 'dest': str(out_srt), 'format': 'srt', 'mode': 'tr'})
srt = out_srt.read_text(encoding='utf-8')
check('导出 SRT', srt.startswith('1\n00:00:00,500 --> ') and '今天我们聊聊' in srt, srt[:120])
plain = api.call('text', {'doc': again, 'format': 'txt', 'mode': 'src', 'timestamps': False})['text']
check('只要原文、不带时间戳', '[' not in plain and 'Edited line' in plain)

# 剪藏到 Obsidian（临时库）
vault = TMP / '库'
vault.mkdir()
api.call('settings', {'settings': {'obsidian': {'vault': str(vault), 'folder': '学习/猛人字幕'}}})
again['summary'] = '## 一句话概括\n测试总结 [00:05]'
c = api.call('clip', {'doc': again})
note = Path(c['path'])
check('剪藏生成笔记', c['ok'] and note.exists() and note.parent == vault / '学习' / '猛人字幕', c)
body = note.read_text(encoding='utf-8')
check('笔记：上半部分课程重点，下半部分完整字幕', body.index('## 课程重点') < body.index('## 完整字幕') and '[00:00] Edited line' in body and '人工校对: false' in body)
fm_keys = [ln.split(':', 1)[0] for ln in body.split('\n---\n', 1)[0].split('\n')[1:] if ln and not ln.startswith(' ')]
check('笔记属性只留有用的几个（英文课也一样）', fm_keys == ['视频文件', '人工校对', '剪藏时间', 'tags'], fm_keys)
check('不写语言、时长、视频日期、字幕识别、字幕句数这些', all(f'\n{k}:' not in body for k in ('老师', '系列', '语言', '时长', '视频日期', '字幕识别', '字幕句数', 'AI校对', '标题', '术语表')), body[:400])
check('笔记属性用中文（tags 是 Obsidian 固定的，不改）', all(k in body for k in ('视频文件: ', '剪藏时间: ')) and '状态:' not in body and '视频：[' not in body
      and 'status:' not in body and 'source:' not in body and '\ntags:\n' in body, body[:700])
check('obsidian 链接', c['uri'].startswith('obsidian://open?vault='))
again['clip'] = {'path': c['path']}
c2 = api.call('clip', {'doc': again})
check('再次剪藏更新同一篇笔记', c2['path'] == c['path'])

# 设置：密钥掩码与更新
api.call('settings', {'settings': {'providers': {'deepseek': {'key': 'sk-1234567890abcd'}}}})
pub = api.call('settings', {})['settings']
check('密钥只显示后四位', pub['providers']['deepseek']['key'] == '••••abcd' and pub['providers']['deepseek']['has_key'])
api.call('settings', {'settings': {'providers': {'deepseek': {'key': '••••abcd'}}}})
check('提交掩码不会覆盖密钥', config.load()['providers']['deepseek']['key'] == 'sk-1234567890abcd')
api.call('settings', {'settings': {'providers': {'deepseek': {'key': None}}}})
check('可以清除密钥', config.load()['providers']['deepseek']['key'] == '')
tk = run_steps(r['path'], ['transcribe'], lang='en', provider='openai')
check('未填密钥时给出提示', tk['status'] == 'failed' and '还没有填写' in stage(tk, 'transcribe').get('error', '') and tk['error_code'] == 'config', tk)

# 切段
mids = [10, 19.5, 31, 48, 61, 75]
ch = media.plan_chunks(mids, 80, 20, 40)
check('切段不超过最长长度', all(b - a <= 40 for a, b in ch) and ch[0][0] == 0 and ch[-1][1] == 80, ch)

# 豆包流式协议：编码、解码往返
frame = asr._frame(0x9, 0x1, 0x1, json.dumps({'result': {'text': '你好'}}).encode())
raw = frame[:4] + b'\x00\x00\x00\x01' + frame[4:]  # 服务端回包多 4 字节序号
kind, flags, data = asr._parse_frame(raw)
check('流式协议解析', kind == 'response' and data['result']['text'] == '你好')
text, segs = asr.doubao_utterances({'result': {'text': 'ab', 'utterances': [{'start_time': 1000, 'end_time': 2500, 'text': '你好。'}]}})
check('豆包分句时间', segs == [{'start': 1.0, 'end': 2.5, 'text': '你好。'}])
cues = asr.cues_from('第一句。第二句很长很长。', None, 10, 20)
check('无时间戳时按句长分配', len(cues) == 2 and cues[0]['start'] == 10 and abs(cues[-1]['end'] - 20) < 0.01)

# 抽音频 + 静音检测
wav = media.extract_wav(str(MEDIA / '演示视频.mp4'), 40)
check('抽出 16k 单声道音频', wav.exists() and wav.stat().st_size > 1_000_000)

# 老师与术语表
from core import codex_auth, library, llm  # noqa: E402
_seg = [{'start': 0, 'end': 1, 'text': '一句', 'tr': ''}]
(TMP / '存疑课.mp4.猛人学习.json').write_text(json.dumps({'segments': _seg, 'doubts': [{'t': 0, 'reason': '听不清', 'text': '一句'}, {'t': 0.5, 'reason': '疑为别字', 'text': '一句'}]}), encoding='utf-8')
(TMP / '无存疑.mp4.猛人学习.json').write_text(json.dumps({'segments': _seg}), encoding='utf-8')
check('媒体库数出还没确认的存疑句（好标「存疑 N」）', library._status(str(TMP / '存疑课.mp4'), {}).get('doubts') == 2 and not library._status(str(TMP / '无存疑.mp4'), {}).get('doubts'))
t = api.call('teacher_save', {'teacher': {'name': '大聪老师', 'terms': '底层逻辑\n峰级, 破级\n风级, 分 => 峰级\n托破旋 =>! 拓扑学',
                                          'about': '期货交易', 'notes': '峰：行情推进的方向', 'lang': 'zh'}})['teacher']
check('保存老师（含术语说明）', t['id'] and t['notes'] and len(api.call('settings', {})['teachers']) == 1)
words, hints, forced = llm.parse_terms(t['terms'])
check('解析术语表', words == ['底层逻辑', '峰级', '破级', '拓扑学'] and hints == [('风级', '峰级'), ('分', '峰级')] and forced == [('托破旋', '拓扑学')], (words, hints, forced))
check('只直接替换标了 =>! 的', llm.apply_fixes('部分讲到托破旋', forced) == '部分讲到拓扑学')
check('参考对照和术语说明写进 AI 提示', '分 → 峰级' in llm.teacher_block(t) and '峰：行情推进的方向' in llm.teacher_block(t))
check('课程重点不套固定模板', '不要套用固定栏目' in llm.DEFAULT_TEMPLATE and '不补充老师没讲的知识' in llm.DEFAULT_TEMPLATE)
ctx_d, ctx_p, fx = asr.asr_context(t, '交易底层逻辑', 'zh')
check('豆包热词', json.loads(ctx_d)['hotwords'][0]['word'] == '底层逻辑')
check('Whisper 提示词', ctx_p.startswith('术语：底层逻辑') and '交易底层逻辑' in ctx_p, ctx_p)
check('老师信息写进 AI 提示', '底层逻辑、峰级、破级、拓扑学' in llm.system_prompt({'title': 'x', 'segments': []}, t))

# 剪藏到老师子文件夹
again['teacher'] = t['id']
again['clip'] = None
c3 = api.call('clip', {'doc': again})
check('没有剪藏记录时，按视频路径找到已有笔记并更新', c3['path'] == c['path'], c3)
t3 = Path(c3['path']).read_text(encoding='utf-8')
check('标题下面不写老师、系列、时长；术语表名字只当标签', '时长：' not in t3 and '系列：' not in t3 and '老师：' not in t3 and '\n老师:' not in t3 and '  - 大聪老师' in t3
      and t3.split('\n---\n', 1)[1].lstrip().split('\n\n')[:2] == [f'# {again["title"]}', '## 课程重点'], t3[:400])
shutil.rmtree(vault / '学习')
c3b = api.call('clip', {'doc': again})
check('按老师分子文件夹', Path(c3b['path']).parent.name == '大聪老师', c3b)

# ---------------------------------------------------------------- 1.4 ----
# 关联 Obsidian 术语表文件
gloss = TMP / '课程术语表.md'
gloss.write_text('''# 课程术语表 V1.1

# 三、峰

正确写法：

> **峰**

# 十、破级

- **标准写法**：破级

# 三十七、已知ASR常见错误映射

| ASR常见识别 | 正确术语 |
| --- | --- |
| 风、分 | 峰 |
| 破极、破局 | 破级 |
| 止行、部分“止盈” | 可能为“指形”，必须结合上下文 |
| 冲门 | 葱门（仅限上下文明确指向师门群体） |

--hotwords "王老师,峰级线"
''', encoding='utf-8')
extracted = llm.terms_from_markdown(gloss.read_text(encoding='utf-8'))
w2, h2, f2 = llm.parse_terms(extracted)
check('从术语表文档读出术语', w2[:4] == ['峰', '破级', '王老师', '峰级线'] and not f2, (w2, extracted))
check('读出识别错误对照（只作参考）', ('冲门', '葱门（仅限上下文明确指向师门群体）') in h2 and ('分', '峰') in h2 and ('止行', '指形（可能为“指形”，必须结合上下文）') in h2, h2)
check('识别错误的说明不进热词', '葱门' in w2 and all('仅限' not in x for x in w2), w2)
t2 = api.call('teacher_save', {'teacher': {'name': '王老师（交易课）', 'display': '王老师', 'terms': '底层逻辑', 'terms_file': str(gloss)}})['teacher']
rt = config.get_teacher(t2['id'])
check('关联文件：术语合并、整份文件当术语说明', '底层逻辑' in rt['terms'] and '冲门 => 葱门' in rt['terms'] and '已知ASR常见错误映射' in rt['notes'])
check('原始档案不被改动', config.get_teacher(t2['id'], resolve=False)['terms'] == '底层逻辑')
check('Obsidian 里改了术语表，软件用最新的', (gloss.write_text(gloss.read_text(encoding='utf-8') + '\n# 九、新术语\n\n正确写法：**新词**\n', encoding='utf-8') or True)
      and '新词' in config.get_teacher(t2['id'])['terms'])
pv = api.call('terms_preview', {'path': str(gloss)})
check('术语表文件预览', pv['ok'] and pv['words'] >= 5 and pv['hints'] >= 4, pv)
gloss.unlink()
check('文件不见了也能继续用档案里的术语', config.get_teacher(t2['id'])['terms'] == '底层逻辑' and config.get_teacher(t2['id']).get('terms_file_error'))

# 课程重点要求：老师自述、课程安排、不加自己的归纳
for key in ('老师自述', '课程安排', '整理者注', '不要写「这说明', '不要写「图示中」'):
    check('课程重点要求：' + key, key in llm.DEFAULT_TEMPLATE)

# 覆盖率和查漏插入
segs = [{'start': i * 10.0, 'end': i * 10 + 9.0, 'text': f'第{i}句讲了一些内容，有知识意义的话。', 'tr': ''} for i in range(30)]
summ = '一句话说明。\n\n## 一、开头\n\n- 要点一 [00:00] [00:30]\n\n## 二、结尾\n\n- 要点二 [04:10]'
ratio, gaps = llm.coverage(segs, summ)
check('覆盖率：找出没有出处的大段', 0 < ratio < 1 and gaps and gaps[0][0] == 70.0, (ratio, [(a, b) for a, b, _ in gaps]))
new = llm.insert_additions(summ, [{'放在': '一、开头', '内容': '- 老师自述：教过两万多学生 [01:20]'}, {'放在': '不存在的小节', '内容': '课程安排：线下课讲 [03:00]'}])
check('查漏：补到对应小节末尾', new.index('教过两万多学生') < new.index('## 二、结尾') and new.index('要点一') < new.index('教过两万多学生'), new)
check('查漏：找不到小节的放到最后', new.rstrip().endswith('- 课程安排：线下课讲 [03:00]') and '## 其他补充' in new, new)
orig_complete = llm.complete
llm.complete = lambda *a, **k: json.dumps({'补充': [{'放在': '二、结尾', '内容': '- 漏掉的举例 [02:00]'}]}, ensure_ascii=False)
out, n_add, b4, af = llm.review_summary({}, 'codex', {'title': 't', 'segments': segs}, None, summ)
check('查漏流程：补完覆盖率变高', n_add == 1 and af > b4 and '漏掉的举例 [02:00]' in out, (n_add, b4, af))

# AI 校对：存疑句
llm.complete = lambda *a, **k: json.dumps({'改动': {'1': '峰级的入门'}, '存疑': {'2': '疑似识别错误，可能是「讲论」'}}, ensure_ascii=False)
fx2, dbt = llm.correct_batch({}, 'codex', [(1, '风级的入门'), (2, '这是一个关于峰级的讲论文')], 't', None)
check('AI 校对：改动和存疑分开返回', fx2 == {1: '峰级的入门'} and dbt == {2: '疑似识别错误，可能是「讲论」'}, (fx2, dbt))
llm.complete = lambda *a, **k: json.dumps({'改动': {'1': '峰级的入门'}})
check('AI 校对：兼容没有存疑的回答', llm.correct_batch({}, 'codex', [(1, '风级的入门')], 't', None) == ({1: '峰级的入门'}, {}))
llm.complete = orig_complete

# 来源情况、标题层级、剪藏
bd = docs.source_boundary({'duration': 1478.0, 'segments': [{'start': 1460.68, 'end': 1464.0, 'text': '特别是在王老师线下课啊，你也可以'}]})
check('来源情况：字幕提前结束、最后一句没说完', '最后约 14 秒' in bd and '没有说完' in bd, bd)
check('来源情况：完整的不报', docs.source_boundary({'duration': 10, 'segments': [{'start': 0, 'end': 9.5, 'text': '好。'}]}) == '')
sh = docs._shift_headings('# 课程重点：交易底层逻辑\n\n概述\n\n## 一、人事钱\n\n### 1. 钱\n')
check('课程重点去掉总标题、标题降一级', sh.startswith('概述') and '### 一、人事钱' in sh and '#### 1. 钱' in sh, sh)
shutil.rmtree(vault / '学习')
d14 = dict(again, teacher=t2['id'], clip=None, summary='# 课程重点：演示\n\n## 一、开头\n要点 [00:05]',
           doubts=[{'t': again['segments'][1]['start'], 'reason': '疑似识别错误'}])
api.call('settings', {'settings': {'obsidian': {'vault': str(vault), 'folder': '学习/猛人字幕', 'teacher_subfolder': True, 'name_pattern': '{title}（猛人字幕）'}}})
c4 = api.call('clip', {'doc': d14})
n4 = Path(c4['path'])
b4_ = n4.read_text(encoding='utf-8')
check('笔记文件名格式、老师称呼', n4.name == '演示视频（猛人字幕）.md' and n4.parent.name == '王老师' and '老师：' not in b4_, c4)
check('笔记：标题层级、状态、存疑句', '\n### 一、开头' in b4_ and '# 课程重点：演示' not in b4_ and '状态:' not in b4_ and '〔存疑：疑似识别错误〕' in b4_, b4_[:600])
moved = vault / '别处' / '改了名.md'
moved.parent.mkdir()
n4.replace(moved)
# 模拟 1.7.4 以前的笔记：属性是英文（status、source）
moved.write_text(moved.read_text(encoding='utf-8').replace('\ntags:\n', '\nstatus: "已确认-资料"\ntags:\n', 1).replace('视频文件: ', 'source: '), encoding='utf-8')
d14['clip'] = {'path': str(n4)}
c5 = api.call('clip', {'doc': d14})
check('笔记被移动改名后，再剪藏仍更新原笔记', Path(c5['path']) == moved and not n4.exists(), c5)
check('再剪藏保留笔记里的状态（以前英文的 status 也认得，改写成中文属性）', '状态: "已确认-资料"' in moved.read_text(encoding='utf-8') and 'status:' not in moved.read_text(encoding='utf-8'))
api.call('teacher_delete', {'id': t2['id']})

# ---------------------------------------------------------------- 1.5 画面 ----
from core import cache, frames  # noqa: E402
mp4 = str(MEDIA / '演示视频.mp4')
g = frames.grab(mp4, 3.0)
check('截图', g.exists() and g.stat().st_size > 1000 and frames.grab(mp4, 3.0) == g)
check('截小图', frames.grab(mp4, 3.0, small=True).name.endswith('_s.jpg'))
fu = api.call('frame_url', {'path': mp4, 't': 3.0})
check('画面图片地址', fu['ok'] and fu['url'].startswith('file:///'), fu)
# 2026-11-10 去掉了「找关键帧（自动挑插图）」「用画面复核存疑句」：以前的文件夹规则、命令里写着它们也不报错、什么都不做
fk = run_steps(mp4, ['frames', 'recheck'])
check('去掉的找插图、复核存疑句：老规则里写着也不报错、不做', fk.get('status') != 'error' and not fk.get('error') and not fk.get('stages'), fk)
shots = [{'t': 5.0, 'note': '课件标题：交易心理学', 'caption': '欢迎来到', 'figure': True}, {'t': 20.0, 'note': '老师手画曲线'}]
nt = frames.notes_text(shots)
check('画面记录写成文字', '[00:05]（可插图） 课件标题：交易心理学　画面字幕：「欢迎来到」' in nt and '[00:20] 老师手画曲线' in nt, nt)
check('画面记录按时间段取', '老师手画曲线' not in frames.notes_text(shots, 0, 10))
sp = llm.system_prompt({'title': 'x', 'segments': [], 'frames': shots}, None)
check('画面说明写进 AI 提示', '===== 画面（可插图）=====' in sp and '课件标题：交易心理学' in sp)
check('没有画面记录时不写', '画面记录' not in llm.system_prompt({'title': 'x', 'segments': []}, None))
check('课程重点要求：有画面时怎么写、怎么插图', '![[画面 mm:ss]]' in llm.DEFAULT_TEMPLATE and '画面显示' in llm.DEFAULT_TEMPLATE)
seen = {}
llm.complete = lambda s_, n_, msgs, **k: seen.setdefault('u', msgs[-1]['content']) and json.dumps({'改动': {}, '存疑': {}})
llm.correct_all({}, 'codex', [(0, '甲'), (1, '乙')], 't', None, threading.Event(), lambda *a: None, lambda p: None, {0: 4.0, 1: 6.0}, shots + [{'t': 300.0, 'note': '很远的画面'}])
check('AI 校对参考同一时间段的画面记录', '课件标题：交易心理学' in seen['u'] and '很远的画面' not in seen['u'], seen.get('u', '')[:300])
llm.complete = orig_complete
shutil.rmtree(vault / '学习', ignore_errors=True)
d15 = dict(again, clip=None, teacher='', frames=shots, summary='## 一、开头\n- 要点 [00:05]\n![[画面 00:05]]\n- 再一个 [00:20]')
c6 = api.call('clip', {'doc': d15})
b6 = Path(c6['path']).read_text(encoding='utf-8')
img = Path(c6['path']).parent / 'image' / '演示视频__00-05.jpg'
check('剪藏：插图复制到笔记旁边的 image 文件夹', '![[image/演示视频__00-05.jpg]]' in b6 and img.exists() and img.stat().st_size > 1000, b6[:800])
check('剪藏：笔记只有课程重点和完整字幕，不附画面记录', '## 画面记录' not in b6 and '课件标题：交易心理学' not in b6 and b6.index('## 课程重点') < b6.index('## 完整字幕'))
check('剪藏：插图压缩得比原截图小', img.stat().st_size < frames.grab(mp4, 5.0).stat().st_size, (img.stat().st_size, frames.grab(mp4, 5.0).stat().st_size))
cl = dict(d15, clip={'path': c6['path'], 'time': c6['time'], 'hash': c6['hash']})
check('剪藏后内容没变：不提示待更新剪藏', c6['hash'] and not docs.clip_stale(cl))
check('剪藏后改了课程重点：提示待更新剪藏', docs.clip_stale(dict(cl, summary=cl['summary'] + '\n- 新加一条')))
check('剪藏后改了字幕：提示待更新剪藏', docs.clip_stale(dict(cl, segments=[dict(x, text=x['text'] + '改') if k == 0 else x for k, x in enumerate(cl['segments'])])))
check('对话、画面这类不进笔记的改动：不提示', not docs.clip_stale(dict(cl, chat=[{'role': 'user', 'content': '问'}], frames=[])))
check('以前剪藏的没有指纹：不提示', not docs.clip_stale(dict(cl, clip={'path': c6['path']}, summary='变了')))

# 剪藏前检查：笔记在 Obsidian 里改过，先问再覆盖，覆盖前备份
g0 = api.call('clip', {'doc': cl})
check('笔记没改过：直接更新', not g0.get('conflict') and g0['file_hash'], g0)
cl2 = dict(cl, clip={'path': g0['path'], 'time': g0['time'], 'hash': g0['hash'], 'file_hash': g0['file_hash']})
note = Path(g0['path'])
note.write_text(note.read_text(encoding='utf-8').replace('\ntags:\n', '\n状态: "已审计"\ntags:\n', 1), encoding='utf-8')
g1 = api.call('clip', {'doc': cl2})
check('只在 Obsidian 里加了属性（例如状态）：不算改动，照常更新并保留', not g1.get('conflict') and '状态: "已审计"' in note.read_text(encoding='utf-8'), g1)
cl3 = dict(cl, clip={'path': g1['path'], 'time': g1['time'], 'hash': g1['hash'], 'file_hash': g1['file_hash']})
note.write_text(note.read_text(encoding='utf-8') + '\n我在 Obsidian 里加的一句 [[另一篇笔记]]\n', encoding='utf-8')
g2 = api.call('clip', {'doc': cl3})
check('在 Obsidian 里改过正文：不覆盖，先问用户', g2.get('conflict') and g2['path'] == str(note) and '我在 Obsidian 里加的一句' in note.read_text(encoding='utf-8'), g2)
g3 = api.call('clip', {'doc': cl3, 'force': True})
bk = Path(g3['backup'])
check('确认后覆盖，覆盖前把旧笔记备份到软件数据文件夹（不放进知识库）', not g3.get('conflict') and bk.is_file() and '我在 Obsidian 里加的一句' in bk.read_text(encoding='utf-8')
      and '我在 Obsidian 里加的一句' not in note.read_text(encoding='utf-8') and config.DATA_DIR in bk.parents and '状态: "已审计"' in note.read_text(encoding='utf-8'), g3)
old_clip = dict(cl, clip={'path': g3['path'], 'time': time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(time.time() - 120))})
check('以前剪藏的（没有文件指纹）：文件比剪藏时间新就先问', api.call('clip', {'doc': old_clip}).get('conflict'))
os.utime(note, (time.time() - 600, time.time() - 600))
check('以前剪藏的：文件没比剪藏时间新就直接更新', not api.call('clip', {'doc': old_clip}).get('conflict'))

# 重新剪藏只更新软件负责的部分，保留用户在 Obsidian 里加的小节、标注、属性
m0 = api.call('clip', {'doc': cl, 'force': True})
nt = Path(m0['path'])
st = {'path': m0['path'], 'time': m0['time'], 'hash': m0['hash'], 'file_hash': m0['file_hash']}
tx = nt.read_text(encoding='utf-8')
check('剪藏的课程重点里有这两条要点', '- 要点 [00:05]\n' in tx and '- 再一个 [00:20]' in tx, tx[:900])
tx = tx.replace('- 要点 [00:05]\n', '- 要点 [00:05]\n\n> [!note] 我的理解\n> 先看要点\n\n', 1)
tx = tx.replace('- 再一个 [00:20]', '- 再一个 [00:20]\n> [!tip] 这一条后来会被删掉', 1)
tx = tx.replace('## 完整字幕', '## 我的笔记\n\n链接到 [[峰级线]]\n\n## 完整字幕', 1)
tx = tx.replace('\ntags:\n', '\n相关课程: "[[第3课]]"\ntags:\n', 1).replace('  - 猛人学习\n', '  - 猛人学习\n  - 我的标签\n', 1)
tx = tx.rstrip() + '\n\n## 画面记录\n\n以前版本写的画面记录\n'
nt.write_text(tx, encoding='utf-8')
cl4 = dict(cl, clip=st, summary='## 一、开头\n- 要点 [00:05]\n- 新的一条 [00:10]')
m1 = api.call('clip', {'doc': cl4})
t1 = nt.read_text(encoding='utf-8')
check('只加了自己的小节、标注、属性：重新剪藏不弹窗', not m1.get('conflict'), m1)
check('重新剪藏：课程重点更新了', '- 新的一条 [00:10]' in t1 and '- 再一个 [00:20]' not in t1, t1[:1200])
check('重新剪藏：写在要点下面的标注跟着那条要点', t1.index('- 要点 [00:05]') < t1.index('> [!note] 我的理解') < t1.index('- 新的一条 [00:10]') and '> 先看要点' in t1, t1[:1200])
check('重新剪藏：原来那条要点没了，标注挪到这一节最后，不丢', '> [!tip] 这一条后来会被删掉' in t1 and t1.index('> [!tip]') < t1.index('## 我的笔记') and m1['moved'] == 1, t1[:1500])
check('重新剪藏：自己加的小节原样保留在原来的位置', '## 我的笔记\n\n链接到 [[峰级线]]' in t1 and t1.index('## 课程重点') < t1.index('## 我的笔记') < t1.index('## 完整字幕'))
check('重新剪藏：自己加的属性和标签保留', '相关课程: "[[第3课]]"' in t1 and '  - 我的标签' in t1 and t1.count('  - 猛人学习') == 1)
check('重新剪藏：以前版本写的画面记录去掉', '## 画面记录' not in t1)
st2 = {'path': m1['path'], 'time': m1['time'], 'hash': m1['hash'], 'file_hash': m1['file_hash']}
nt.write_text(t1.replace('- 新的一条 [00:10]', '- 新的一条（我在 Obsidian 里改的）[00:10]'), encoding='utf-8')
check('在 Obsidian 里直接改了课程重点的文字：先问再覆盖', api.call('clip', {'doc': dict(cl4, clip=st2)}).get('conflict'))
old_n = '---\n视频文件: "x.mp4"\ntags:\n  - 猛人学习\n  - 旧老师\n  - 我的标签\n---\n\n# 课\n\n> 老师：旧老师 ｜ 时长：01:00\n\n## 课程重点\n\n- 甲\n'
new_n = '---\n视频文件: "x.mp4"\ntags:\n  - 猛人学习\n  - 新老师\n---\n\n# 课\n\n> 老师：新老师 ｜ 时长：01:00\n\n## 课程重点\n\n- 甲\n'
mt = docs.merge_note(old_n, new_n)[0]
check('老师改名后重新剪藏：旧老师的标签去掉，自己加的标签保留', '  - 新老师' in mt and '  - 旧老师' not in mt and '  - 我的标签' in mt, mt[:200])
# 老师由用户自己在 Obsidian 里填：重新剪藏保留；以前软件写的「老师」（术语表名字）去掉
o1 = '---\n老师: "峰级分析"\n视频文件: "x.mp4"\ntags:\n  - 猛人学习\n  - 峰级分析\n---\n\n# 课\n\n## 课程重点\n\n- 甲\n'
n1 = '---\n视频文件: "x.mp4"\ntags:\n  - 猛人学习\n  - 峰级分析\n---\n\n# 课\n\n## 课程重点\n\n- 甲\n'
check('旧笔记里软件写的「老师」（术语表名字）去掉', '老师:' not in docs.merge_note(o1, n1, None, {'峰级分析'})[0])
o2 = o1.replace('老师: "峰级分析"', '老师: "咖米大葱老师"')
check('自己在 Obsidian 里填的老师：重新剪藏保留', '老师: "咖米大葱老师"' in docs.merge_note(o2, n1, None, {'峰级分析'})[0])
check('1.7.8 起剪藏的笔记：「老师」属性一律当成用户填的', '老师: "峰级分析"' in docs.merge_note(o1, n1, ['猛人学习', '峰级分析'], {'峰级分析'})[0])
o3 = o1.replace('  - 峰级分析\n', '  - 旧术语表\n  - 我的标签\n')
m3 = docs.merge_note(o3, n1, ['猛人学习', '旧术语表'], ())[0]
check('上次软件写的标签这次不写了就去掉，自己加的标签保留', '  - 旧术语表' not in m3 and '  - 我的标签' in m3 and '  - 峰级分析' in m3, m3[:200])
o4 = '---\n视频文件: "x.mp4"\n状态: "待审计"\ntags:\n  - 猛人学习\n---\n\n# 课\n\n## 课程重点\n\n- 甲\n'
check('旧笔记里软件写的「状态: 待审计」去掉', '状态' not in docs.merge_note(o4, n1, None, ())[0])
check('旧笔记里自己改过的状态保留', '状态: "已确认-资料"' in docs.merge_note(o4.replace('待审计', '已确认-资料'), n1, None, ())[0])
check('课程重点模板：不让 AI 用标注框（留给用户写理解）', '不要用「> [!…]」这种标注框' in llm.DEFAULT_TEMPLATE)
check('插图非必要不用：最多 3 张', '最多 3 张' in llm.DEFAULT_TEMPLATE)
llm.complete = orig_complete
check('看图的 AI 都去掉了（2026-11-11）：没有写图片说明、AI 重画', not hasattr(frames, 'describe') and not hasattr(frames, 'redraw')
      and 'vision' not in config.TASK_SLOT and not hasattr(api, 'do_frames_describe') and not hasattr(api, 'do_frames_redraw'))

# 以前留下的 AI辅助理解图（2026-10-15 起有，2026-11-11 起不再新画）：照常显示、照常剪藏，SVG 要清理过
bad_svg = ('```svg\n<svg width="10" height="10" onload="alert(1)"><script>alert(2)</script><a href="https://evil.example/x">'
           '<rect width="10" height="10" fill="url(https://evil.example/p.png)"/></a><image href="file:///C:/x.png"/><use href="#ok"/></svg>\n```')
clean_svg = docs.sanitize_svg(bad_svg)
check('AI 画的 SVG：去掉脚本、事件、外部链接和外部图片，保留图内引用', clean_svg.startswith('<svg xmlns=') and 'script' not in clean_svg
      and 'onload' not in clean_svg and 'evil' not in clean_svg and '<image' not in clean_svg and 'href="#ok"' in clean_svg, clean_svg)
check('不是 SVG 的不要', docs.sanitize_svg('这不是图') == '')
rd = [{'t': 5.0, 'note': 'a', 'figure': True, 'redraw': {'kind': 'mermaid', 'code': 'flowchart LR\n  A[破级] --> B[首峰]', 'note': '破级到首峰'}},
      {'t': 10.0, 'note': 'b', 'figure': True,
       'redraw': {'kind': 'svg', 'code': docs.sanitize_svg('<svg width="100" height="50"><path d="M0 50 L50 0" stroke="#000"/></svg>')}},
      {'t': 15.0, 'note': 'c', 'figure': True}]
check('课程重点知道哪张已经有 AI辅助理解图', '（00:05）' not in frames.notes_text(rd) and '已有 AI辅助理解图' in frames.notes_text(rd))
note_dir = TMP / 'redraw-note'
placed = docs.place_figures('要点一\n![[画面 00:05]]\n要点二\n![[画面 00:10]]\n要点三\n![[画面 00:15]]', rd, note_dir, '测试课',
                            lambda t: frames.grab(mp4, t))
svg_file = note_dir / 'image' / '测试课__00-10__AI辅助理解图.svg'
check('剪藏：有重画的放 AI辅助理解图并标注（Mermaid 代码块 / SVG 文件），没有的放截图',
      placed.count('AI辅助理解图｜根据老师讲解和画面整理，非原画面') == 2 and '```mermaid\nflowchart LR' in placed
      and '![[image/测试课__00-10__AI辅助理解图.svg]]' in placed and svg_file.read_text(encoding='utf-8').startswith('<svg')
      and '![[image/测试课__00-15.jpg]]' in placed and (note_dir / 'image' / '测试课__00-15.jpg').is_file(), placed)
# 字幕里手动插的截图（2026-10-30）：挂在哪一句后面按「那一句的开始时间」找，剪藏时插进完整字幕对应的位置
_ss_segs = [{'start': 0.0, 'end': 4.0, 'text': '第一句', 'tr': ''}, {'start': 4.0, 'end': 8.0, 'text': '第二句', 'tr': ''},
            {'start': 8.0, 'end': 12.0, 'text': '第三句', 'tr': ''}]
check('字幕截图：挂在开始时间不晚于它的最后一句后面；-1 是第一句前面；句子删了挂到前一句',
      docs.sub_shot_index(_ss_segs, 4.0) == 1 and docs.sub_shot_index(_ss_segs, -1) == -1 and docs.sub_shot_index(_ss_segs[:1] + _ss_segs[2:], 4.0) == 0)
_ss_doc = {'title': '截图课', 'media': str(mp4), 'segments': _ss_segs, 'summary': '要点',
           'sub_shots': [{'t': 5.0, 'at': 4.0}, {'t': 1.0, 'at': -1}]}
_ss_dir = TMP / 'subshot-note'
_ss_imgs = docs.sub_shot_images(_ss_doc, _ss_dir, '截图课', lambda t: frames.grab(mp4, t))
_ss_md = docs.to_markdown(dict(_ss_doc, _sub_imgs=_ss_imgs))
_full = _ss_md.split('## 完整字幕')[1]
check('字幕截图：剪藏时插进「完整字幕」，在挂的那一句下面（第一句前面的也在）',
      _full.index('![[image/截图课__00-01.jpg]]') < _full.index('第一句') < _full.index('第二句') < _full.index('![[image/截图课__00-05.jpg]]') < _full.index('第三句')
      and (_ss_dir / 'image' / '截图课__00-05.jpg').is_file(), _full)
check('字幕截图：截图变了媒体库提示「待更新剪藏」；没有截图的旧字幕文件指纹不变',
      docs.note_hash(_ss_doc) != docs.note_hash(dict(_ss_doc, sub_shots=[{'t': 5.0, 'at': 8.0}, {'t': 1.0, 'at': -1}]))
      and docs.note_hash(dict(_ss_doc, sub_shots=[])) == docs.note_hash({k: v for k, v in _ss_doc.items() if k != 'sub_shots'}))
# 编辑截图：裁剪、调整大小（2026-11-02）
check('裁剪范围：不合法、太小、整张都当没裁剪；宽度 80～1600 之外当自动', media.norm_crop([0.1, 0.2, 0.6, 0.7]) == [0.1, 0.2, 0.6, 0.7]
      and media.norm_crop([0, 0, 1, 1]) is None and media.norm_crop([0.5, 0.5, 0.51, 0.9]) is None and media.norm_crop('x') is None
      and media.norm_width(360) == 360 and media.norm_width(20) is None and media.norm_width(None) is None)


def _dims(f):
    r = media.run([media.tool('ffprobe'), '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', str(f)])
    return tuple(int(x) for x in r.stdout.strip().split(','))


_full_f, _crop_f = frames.grab(mp4, 3.0), frames.grab(mp4, 3.0, crop=[0.25, 0.25, 0.75, 0.75])
_fw, _fh = _dims(_full_f)
_cw, _ch = _dims(_crop_f)
check('界面显示裁剪后的截图：从整张截图裁出框的那一块，另存一张、原图不变', _crop_f != _full_f and abs(_cw - _fw / 2) <= 2 and abs(_ch - _fh / 2) <= 2
      and _dims(_full_f) == (_fw, _fh) and _crop_f.parent == _full_f.parent, (_fw, _fh, _cw, _ch))
_ed_dir = TMP / 'shot-edit-note'
_placed = docs.place_figures('- 甲 [00:03]\n\n![[画面 00:03]]\n\n![[画面 00:06]]', [], _ed_dir, '编辑课', lambda t: frames.grab(mp4, t),
                             {'3': {'crop': [0.25, 0.25, 0.75, 0.75], 'w': 360}, '6': {'w': 500}})
check('剪藏：课程重点里裁剪过的图另存「…__裁剪.jpg」，宽度写进 Obsidian 的图片链接', '![[image/编辑课__00-03__裁剪.jpg|360]]' in _placed
      and '![[image/编辑课__00-06.jpg|500]]' in _placed and abs(_dims(_ed_dir / 'image' / '编辑课__00-03__裁剪.jpg')[0] - _fw / 2) <= 2, _placed)
_ed_imgs = docs.sub_shot_images({'segments': _ss_segs, 'sub_shots': [{'t': 5.0, 'at': 4.0, 'crop': [0, 0, 0.5, 1], 'w': 300}]}, _ed_dir, '编辑课',
                                lambda t: frames.grab(mp4, t))
check('剪藏：字幕里裁剪过的截图另存「…__字幕裁剪.jpg」，带宽度', _ed_imgs == {1: ['![[image/编辑课__00-05__字幕裁剪.jpg|300]]']}
      and (_ed_dir / 'image' / '编辑课__00-05__字幕裁剪.jpg').is_file(), _ed_imgs)
check('裁剪、改大小后媒体库提示「待更新剪藏」；没编辑过的指纹不变', docs.note_hash(dict(_ss_doc, fig_edits={'3': {'w': 360}})) != docs.note_hash(_ss_doc)
      and docs.note_hash(dict(_ss_doc, fig_edits={'3': {}})) == docs.note_hash(_ss_doc)
      and docs.note_hash(dict(_ss_doc, sub_shots=[{'t': 5.0, 'at': 4.0, 'crop': [0, 0, 0.5, 1]}, {'t': 1.0, 'at': -1}])) != docs.note_hash(_ss_doc))
# 编辑截图：画标注、翻译、复制、保存（2026-11-11，照猛人截图；core/shotedit.py）
from PIL import Image  # noqa: E402
from core import ocr, ppocr, shotedit, youdao  # noqa: E402
_W, _H = Image.open(_full_f).size
check('标注数据：不合法的、空的当没编辑；不认识的条目丢掉；只镜像也算编辑', shotedit.norm_marks(None) is None and shotedit.norm_marks({'wh': [_W, _H], 'items': []}) is None
      and shotedit.norm_marks({'wh': 'x', 'items': [{'k': 'pen', 'p': [[1, 1]]}]}) is None
      and shotedit.norm_marks({'wh': [_W, _H], 'items': [{'k': 'bad'}, {'k': 'text', 't': '  '}, {'k': 'rect', 'p': [[1, 1]]}, {'k': 'pen', 'c': 'red', 'w': 3, 'p': [[1, 2]]}]})
      == {'wh': [_W, _H], 'items': [{'k': 'pen', 'w': 3.0, 'p': [[1.0, 2.0]], 'c': '#ff3b30'}]}
      and shotedit.norm_marks({'wh': [_W, _H], 'flip': 1, 'items': []}) == {'wh': [_W, _H], 'items': [], 'flip': True})
_mk = {'wh': [_W, _H], 'items': [{'k': 'fill', 'c': '#00ff00', 'w': 1, 'p': [[0, 0], [_W * 0.3, _H * 0.3]]},
                                 {'k': 'erase', 'w': 10, 'p': [[_W * 0.15, _H * 0.15]]},
                                 {'k': 'text', 'c': '#0000ff', 's': 30, 'x': _W * 0.5, 'y': _H * 0.5, 't': '中文\n第二行'}]}
_e_f = frames.grab(mp4, 3.0, marks=_mk)
_e_img = Image.open(_e_f).convert('RGB')
_orig = Image.open(_full_f).convert('RGB')
_px = lambda im, x, y: im.getpixel((int(x), int(y)))  # noqa: E731
_near = lambda a, b, d=40: all(abs(x - y) <= d for x, y in zip(a, b))  # noqa: E731
check('画标注：另存「…_e指纹.jpg」，实心框是绿的、橡皮擦过的地方露出原图、原截图不变',
      _e_f.name.startswith(_full_f.stem + '_e') and _e_f.parent == _full_f.parent and _near(_px(_e_img, _W * 0.05, _H * 0.25), (0, 255, 0))
      and _near(_px(_e_img, _W * 0.15, _H * 0.15), _px(_orig, _W * 0.15, _H * 0.15)) and Image.open(_full_f).size == (_W, _H),
      (_px(_e_img, _W * 0.05, _H * 0.25), _px(_e_img, _W * 0.15, _H * 0.15), _px(_orig, _W * 0.15, _H * 0.15)))
_txt = [_e_img.getpixel((x, y)) for x in range(int(_W * 0.5), int(_W * 0.5 + 60)) for y in range(int(_H * 0.5), int(_H * 0.5 + 80))]
check('画标注：文字画在左上角 (x, y) 往右下（有蓝色的字）', any(p[2] > 150 and p[0] < 90 and p[1] < 90 for p in _txt))
_fl = shotedit.render_image(_full_f, {'wh': [_W, _H], 'flip': True, 'items': []}, [0.0, 0.0, 0.5, 1.0])
check('镜像 + 裁剪：先左右翻转再裁（裁出来的是原图右半边翻过来）', _fl.size == (round(_W / 2), _H)
      and _near(_px(_fl, 3, _H / 2), _px(_orig, _W - 4, _H / 2), 30), (_fl.size, _px(_fl, 3, _H / 2), _px(_orig, _W - 4, _H / 2)))
_shot = lambda t, crop=None, marks=None: frames.grab(mp4, t, crop=crop, marks=marks)  # noqa: E731
_placed2 = docs.place_figures('![[画面 00:03]]', [], _ed_dir, '编辑课', _shot, {'3': {'crop': [0, 0, 0.5, 0.5], 'marks': _mk, 'w': 300}})
_ed_imgs2 = docs.sub_shot_images({'segments': _ss_segs, 'sub_shots': [{'t': 3.0, 'at': 0.0, 'marks': _mk}]}, _ed_dir, '编辑课', _shot)
check('剪藏：画了标注的图另存「…__编辑.jpg」/「…__字幕编辑.jpg」（画好、裁好的），带宽度',
      _placed2 == '![[image/编辑课__00-03__编辑.jpg|300]]' and _ed_imgs2 == {0: ['![[image/编辑课__00-03__字幕编辑.jpg]]']}
      and abs(_dims(_ed_dir / 'image' / '编辑课__00-03__编辑.jpg')[0] - _fw / 2) <= 2
      and _near(Image.open(_ed_dir / 'image' / '编辑课__00-03__字幕编辑.jpg').convert('RGB').getpixel((3, 3)), (0, 255, 0)), [_placed2, _ed_imgs2])
_mk2 = dict(_mk, items=_mk['items'][:1])
check('画了标注、改了标注：媒体库提示「待更新剪藏」', docs.note_hash(dict(_ss_doc, fig_edits={'3': {'marks': _mk}})) != docs.note_hash(_ss_doc)
      and docs.note_hash(dict(_ss_doc, fig_edits={'3': {'marks': _mk}})) != docs.note_hash(dict(_ss_doc, fig_edits={'3': {'marks': _mk2}}))
      and docs.note_hash(dict(_ss_doc, sub_shots=[{'t': 5.0, 'at': 4.0, 'marks': _mk}])) != docs.note_hash(dict(_ss_doc, sub_shots=[{'t': 5.0, 'at': 4.0}])))
check('界面取编辑后的图：frame_url 带上标注', '_e' in api.call('frame_url', {'path': str(mp4), 't': 3.0, 'marks': _mk})['url'])
_save_to = TMP / '另存的截图.png'
_sv = api.call('shot_save', {'path': str(mp4), 't': 3.0, 'crop': [0, 0, 0.5, 0.5], 'marks': _mk, 'dest': str(_save_to)})
check('另存为图片：画好、裁好的 PNG', _sv.get('path') == str(_save_to) and Image.open(_save_to).size == (round(_W / 2), round(_H / 2))
      and _near(Image.open(_save_to).convert('RGB').getpixel((3, _H * 0.25)), (0, 255, 0)), _sv)
# 认字后的段落合并（照猛人截图 text_blocks）
_lines = [{'text': 'Writing with AI is', 'box': [100, 100, 400, 130]}, {'text': 'easy', 'box': [410, 102, 470, 130]},
          {'text': 'and fast for everyone.', 'box': [100, 140, 430, 170]},
          {'text': '1. First item', 'box': [100, 220, 300, 250]}, {'text': '2. Second item', 'box': [100, 260, 320, 290]},
          {'text': '中文标题', 'box': [600, 40, 760, 80]}]
_bl = shotedit.group_blocks(_lines)
check('认字结果合并：同一行被拆开的接回去、相邻的行合成一段、列表每条单独一段（序号留着）',
      [(b['prefix'], b['text']) for b in _bl] == [('', '中文标题'), ('', 'Writing with AI is easy and fast for everyone.'), ('1. ', 'First item'), ('2. ', 'Second item')], _bl)
check('哪些段要翻译：外文翻，中文和夹着几个英文名的中文不翻', shotedit.is_foreign('Cut losses short') and not shotedit.is_foreign('中文标题')
      and not shotedit.is_foreign('我们用 ChatGPT 来校对字幕'))
_ov_img = Image.new('RGB', (800, 400), (250, 250, 240))
_ov = shotedit.overlay_items(_ov_img, _bl[1:2], ['用人工智能写作对每个人来说都简单快捷，这是一句比较长的译文，要换行'])
check('译文盖回原处：一个原底色的实心框盖住原文 + 换好行、在框里的中文',
      [x['k'] for x in _ov] == ['fill', 'text'] and _ov[0]['c'] == '#fafaf0' and _ov[0]['p'] == [[98, 98], [472, 172]]
      and '\n' in _ov[1]['t'] and _ov[1]['x'] > 98 and _ov[1]['s'] >= 9
      and max(shotedit.font(_ov[1]['s']).getlength(ln) for ln in _ov[1]['t'].split('\n')) <= 472 - _ov[1]['x'] + 1, _ov)
# 翻译：认字 + 有道 / AI（假的，不联网）
_keep_ocr, _keep_yd_post, _keep_complete = shotedit.ocr_lines, youdao._post, llm.complete
shotedit.ocr_lines = lambda img: [{'text': 'Cut losses short', 'box': [10, 10, 200, 40]}, {'text': '中文不用翻', 'box': [10, 300, 200, 330]}]
_yd_sent = []


def _fake_yd(s, url, data):
    _yd_sent.append((url, data))
    q = [v for k, v in data if k == 'q']
    if s['providers']['youdao']['app_id'] == 'bad':
        return {'errorCode': '202'}
    return {'errorCode': '0', 'translateResults': [{'translation': '截断亏损（有道）'} for _ in q]}


youdao._post = _fake_yd
llm.complete = lambda s_, n_, msgs, json_mode=False: json.dumps({'译文': {k: '截断亏损（AI）' for k in json.loads(msgs[-1]['content'].split('\n', 1)[1])}}, ensure_ascii=False)
_st = config.load()
_tr_ai = shotedit.translate_items(dict(_st, shot_translate='auto'), _full_f, wh=[_W, _H])
_st_yd = copy.deepcopy(_st); _st_yd['providers']['youdao'].update(app_id='appid1', key='secret1')
_tr_yd = shotedit.translate_items(dict(_st_yd, shot_translate='auto'), _full_f, wh=[_W * 2, _H * 2])
_sign_ok = dict(_yd_sent[0][1])['sign'] == youdao._sign('appid1', 'secret1', 'Cut losses short', dict(_yd_sent[0][1])['salt'], dict(_yd_sent[0][1])['curtime'])
check('截图翻译：没填有道用 AI；填了有道先用有道（批量接口、v3 签名对），只翻外文那一段；坐标按界面给的大小换算',
      _tr_ai['service'] != '有道翻译' and '截断亏损（AI）' in [x.get('t') for x in _tr_ai['items']] and _tr_ai['blocks'] == 1
      and _tr_yd['service'] == '有道翻译' and '截断亏损（有道）' in [x.get('t') for x in _tr_yd['items']] and _sign_ok
      and _yd_sent[0][0] == youdao.BATCH_ENDPOINT and _tr_yd['items'][0]['p'][1][0] == 404, [_tr_ai, _tr_yd])
_st_bad = copy.deepcopy(_st_yd); _st_bad['providers']['youdao']['app_id'] = 'bad'
_tr_fb = shotedit.translate_items(dict(_st_bad, shot_translate='auto'), _full_f)
try:
    shotedit.translate_items(dict(_st_bad, shot_translate='youdao'), _full_f)
    _only_yd = ''
except shotedit.ShotEditError as e:
    _only_yd = str(e)
check('有道出错：「自动」改用 AI；「只用有道」报出有道的原因（签名不对 → 检查密钥）', _tr_fb['service'] != '有道翻译' and '应用密钥' in _only_yd, _only_yd)
shotedit.ocr_lines = lambda img: [{'text': '全是中文', 'box': [10, 10, 200, 40]}]
try:
    shotedit.translate_items(_st, _full_f)
    _zh_err = ''
except shotedit.ShotEditError as e:
    _zh_err = str(e)
check('图里只有中文：提示不用翻译', '已经是中文' in _zh_err, _zh_err)
shotedit.ocr_lines, youdao._post, llm.complete = _keep_ocr, _keep_yd_post, _keep_complete
_pub = config.public(_st_yd)['providers']['youdao']
check('有道应用密钥和别的密钥一样只给界面看后四位', _pub['key'].startswith('••••') and _pub['app_id'] == 'appid1' and _pub['has_key'])
# PP-OCRv6 认字小进程（真的跑一次：英文图）
_en = Image.new('RGB', (900, 200), (255, 255, 255))
from PIL import ImageDraw, ImageFont  # noqa: E402
ImageDraw.Draw(_en).text((40, 60), 'Cut losses short and let profits run', font=ImageFont.truetype(r'C:\Windows\Fonts\arial.ttf', 40), fill=(0, 0, 0))
_en_p = TMP / 'ocr-en.png'; _en.save(_en_p)
_t0 = time.time()
try:
    _pp = ppocr.recognize(_en_p)
except Exception as e:
    _pp = [{'text': f'出错：{e}', 'box': [0, 0, 0, 0]}]
check('PP-OCRv6 认字（单独的小进程）：英文认得对、带位置；结果文件用完删掉', ' '.join(x['text'] for x in _pp).replace(' ', '').lower() == 'cutlossesshortandletprofitsrun'
      and _pp[0]['box'][0] < 60 and not _en_p.with_suffix('.json').exists(), [_pp, round(time.time() - _t0, 1)])
_keep_rec, _keep_win = ppocr.recognize, shotedit.win_ocr_lines
ppocr.recognize = lambda p, timeout=120: (_ for _ in ()).throw(RuntimeError('假装认字进程坏了'))
shotedit.win_ocr_lines = lambda img: [{'text': 'windows', 'box': [0, 0, 1, 1]}]
check('PP-OCRv6 出错时退回 Windows 自带认字，临时图片删掉', shotedit.ocr_lines(_en) == [{'text': 'windows', 'box': [0, 0, 1, 1]}]
      and not list((ocr.OCR_DIR).glob('shot-*')))
ppocr.recognize, shotedit.win_ocr_lines = _keep_rec, _keep_win
# 课程重点里手动插的截图（2026-11-02）：重新生成时放回去
_new = '一句话。\n\n## 一、甲\n\n- 甲 [00:10]\n  接着说 [00:12]\n- 乙 [01:00]\n\n| 项 | 时间 |\n|---|---|\n| 丙 | 02:00 |\n\n```\n03:00 代码里\n```\n\n## 二、丁\n\n- 丁 [05:00]'
_old = '旧的\n\n![[画面 00:30]]\n\n![[画面 02:30]]\n\n![[画面 03:30]]\n\n![[画面 00:05]]\n\n![[画面 09:00]]'
_out, _keep = docs.keep_sum_shots(_old, _new, [30, 150, 210, 5, 540, 600])
check('课程重点截图放回：跟在出处时间不晚于它的那一条后面（一条重点多行不拆开、表格整张、代码块里的时间不算）',
      '  接着说 [00:12]\n\n![[画面 00:30]]\n\n- 乙' in _out and '| 丙 | 02:00 |\n\n![[画面 02:30]]\n\n![[画面 03:30]]\n\n```' in _out
      and '## 一、甲\n\n![[画面 00:05]]\n\n- 甲 [00:10]' in _out and _out.endswith('- 丁 [05:00]\n\n![[画面 09:00]]')
      and _keep == [30, 150, 210, 5, 540], _out)
check('课程重点截图放回：新的里面已经有就不重复；没有要放回的原样返回', docs.keep_sum_shots('![[画面 00:30]]', _new + '\n\n![[画面 00:30]]', [30])[0].count('00:30]]') == 1
      and docs.keep_sum_shots('无图', _new + '\n\n\n', [30]) == (_new + '\n\n\n', []))

# 课程重点：老师自述、口述与课件不一致、未讲明
T = llm.DEFAULT_TEMPLATE
check('课程重点：老师自述（含课程安排）一律保留并标「老师自述：」', '老师自述一律保留，不评价、不核实、不删除' in T and '课程安排也按老师自述处理' in T and '原创' in T and '出版社' in T)
check('课程重点：口述与课件不一致时分别保留并加整理者注', '老师口述：……' in T and '整理者注：口述与课件不一致' in T)
check('课程重点：没讲明的标（未讲明），只标一次，不补写', '标「（未讲明）」，只标这一次' in T and '不补写、不推测' in T)
check('课程重点：对别人的看法不算自述；没有不一致时不写「老师口述」', '不是自述' in T and '没有不一致时不要写「老师口述：」' in T)
check('查漏补缺也照这几条写', '「老师自述：」' in llm.REVIEW_SYSTEM and '（未讲明）' in llm.REVIEW_SYSTEM and '口述与课件不一致' in llm.REVIEW_SYSTEM)

check('AI 提示里档案名写成「术语表：」，不当成老师名字（可以是课程体系，例如峰级）', llm.teacher_block({'name': '峰级', 'terms': ''}).startswith('术语表：峰级'))

# 逐课积累术语表
sp_ = llm.fix_spans([{'t': 3.0, 'before': '这个风机线很重要', 'after': '这个峰级线很重要', 'by': 'ai'},
                     {'t': 9.0, 'before': '甲乙丙丁戊', 'after': '甲乙', 'by': 'manual'}])
check('校对改动 → 换掉的字（拆分、删字不算）', [(x['wrong'], x['right']) for x in sp_] == [('风机', '峰级')], sp_)
md_terms = '| 术语 | 首次出现 | 老师原话 |\n| --- | --- | --- |\n| 棍态 | 《第4课》[01:00] | 原话 |\n\n| ASR常见识别 | 正确术语 | 出处 |\n| --- | --- | --- |\n| 风机线 | 峰级线 | 《第4课》[05:13] |\n'
tm = llm.terms_from_markdown(md_terms)
check('术语表文档：逐课补充的新术语表和识别错误表都认得', '棍态' in tm and '风机线 => 峰级线' in tm, tm)
tm3 = llm.parse_terms(llm.terms_from_markdown('| ASR常见识别 | 正确术语 | 出处 |\n| --- | --- | --- |\n| 圆你就、原起初，趋势 | 原始趋势 | x |\n'))
check('识别错误表：错写里的中文逗号不拆开（不会多出「趋势 => 原始趋势」）', ('原起初趋势', '原始趋势') in tm3[1]
      and not any(w == '趋势' for w, _ in tm3[1]), tm3)
tm4 = llm.parse_terms(llm.terms_from_markdown('| 直接替换的错写 | 正确术语 |\n| --- | --- |\n| 风极线、风级线 | 峰级线 |\n| 托破旋 | 拓扑学 |\n'))
check('术语表文档：「直接替换」表识别完直接替换（不当成参考）', ('风极线', '峰级线') in tm4[2] and ('托破旋', '拓扑学') in tm4[2]
      and not tm4[1] and llm.apply_fixes('这条风级线', tm4[2]) == '这条峰级线', tm4)
tm5 = llm.parse_terms('风极 => 峰级\n托破旋 =>! 拓扑学\n风极 => 峰级\n托破旋 =>! 拓扑学')
check('手写的和文件里的同一条只算一次', tm5[1] == [('风极', '峰级')] and tm5[2] == [('托破旋', '拓扑学')], tm5)

from core import glossary  # noqa: E402
base = '---\ntitle: 术语表\n---\n\n# 一、峰\n\n正确写法：\n\n> **峰**\n\n# 二、级\n\n正确写法：\n\n> **级**\n'
m1, nt, ne = glossary.merge_markdown(base, [{'term': '棍态', 't': 60, 'quote': '这叫棍态'}],
                                     [{'wrong': '风机线', 'right': '峰级线', 't': 313, 'quote': '风机线'}], '4、基本功-峰级分析')
check('写进术语表：原来的内容一个字不动，末尾加「逐课补充」一节', m1.startswith(base.rstrip('\n')) and '# 三、逐课补充（猛人学习）' in m1 and nt == 1 and ne == 1, m1[-500:])
check('写进术语表：表格行带出处', '| 棍态 | 《4、基本功-峰级分析》[01:00] | 这叫棍态 |' in m1 and '| 风机线 | 峰级线 | 《4、基本功-峰级分析》[05:13] |' in m1, m1[-500:])
m2, nt2, ne2 = glossary.merge_markdown(m1, [{'term': '棍态', 't': 1}, {'term': '夹棍', 't': 2}],
                                       [{'wrong': '风级线', 'right': '峰级线', 't': 5}, {'wrong': '风机线', 'right': '峰级线', 't': 6}], '5、下一课')
check('再加一课：重复的不加，同一个正确写法的错写并进一行', nt2 == 1 and ne2 == 1 and m2.count('| 棍态 |') == 1 and '| 风机线、风级线 | 峰级线 |' in m2
      and m2.count('逐课补充（猛人学习）') == 1 and '《5、下一课》[00:05]' in m2, m2[-600:])
m3 = glossary.merge_markdown(base.replace('\n', '\r\n'), [{'term': '棍态', 't': 1}], [], 'x')[0]
check('写进术语表：保留原来的换行格式', '\r\n' in m3 and '\n' not in m3.replace('\r\n', ''))
tm2 = llm.terms_from_markdown(m2)
check('写进去的内容下次就能用上', '棍态' in tm2 and '夹棍' in tm2 and '风机线, 风级线 => 峰级线' in tm2, tm2)

gfile = TMP / '课程术语表.md'
gfile.write_text(base, encoding='utf-8')
gt = config.save_teacher({'name': '术语积累测试', 'terms_file': str(gfile)})
orig_check, orig_c = llm.check, llm.complete
llm.check = lambda *a, **k: None
seen3 = {}


def fake_terms(s_, n_, msgs, **k):
    seen3['u'] = msgs[-1]['content']
    return json.dumps({'新术语': [{'术语': '峰', '时间': '00:01', '原话': '峰'}, {'术语': '棍态', '时间': '01:00', '原话': '这叫棍态'}],
                       '识别错误': [{'错写': '风机', '正确': '峰级', '时间': '00:03', '原话': '风机线'}, {'错写': '峰', '正确': '峰', '时间': '00:01'}]})


llm.complete = fake_terms
tdoc = {'title': '第4课', 'teacher': gt['id'], 'segments': [{'start': 3.0, 'end': 5.0, 'text': '这个峰级线很重要', 'tr': ''}, {'start': 60.0, 'end': 62.0, 'text': '这叫棍态', 'tr': ''}],
        'fixes': [{'t': 3.0, 'before': '这个风机线很重要', 'after': '这个峰级线很重要', 'by': 'manual'},
                  {'t': 60.0, 'before': '这叫滚态', 'after': '这叫棍态了', 'by': 'ai'}]}
tj = llm.suggest_terms(config.load(), 'deepseek', tdoc, config.get_teacher(gt['id']))
llm.check, llm.complete = orig_check, orig_c
check('找新术语：去掉术语表里已有的', [x['term'] for x in tj['terms']] == ['棍态']
      and [(x['wrong'], x['right'], x['t']) for x in tj['errors']] == [('风机', '峰级', 3.0)], tj)
check('找新术语：把校对改动交给 AI，撤销掉的不算', '「风机」→「峰级」（人工改）' in seen3['u'] and '滚态' not in seen3['u'], seen3['u'][:600])
ta = api.call('terms_add', {'teacher': gt['id'], 'title': '第4课', 'terms': tj['terms'], 'errors': tj['errors']})
gtext = gfile.read_text(encoding='utf-8')
check('加进关联的术语表文件', ta['file'] == str(gfile) and ta['terms'] == 1 and ta['errors'] == 1 and '| 棍态 | 《第4课》[01:00] | 这叫棍态 |' in gtext and gtext.startswith(base.rstrip('\n')), ta)
check('写之前先备份', any((config.DATA_DIR / 'backups' / '术语表').glob('课程术语表-*.md')))
rt = config.get_teacher(gt['id'])
check('老师档案下次读到新术语和识别错误', '棍态' in rt['terms'] and '风机 => 峰级' in rt['terms'], rt['terms'][-200:])
nt_ = config.save_teacher({'name': '没关联文件的老师', 'terms': '峰级'})
ta2 = api.call('terms_add', {'teacher': nt_['id'], 'terms': [{'term': '棍态'}, {'term': '峰级'}], 'errors': [{'wrong': '风机', 'right': '峰级'}]})
check('没关联文件时加进老师档案', ta2['file'] == '' and ta2['terms'] == 1 and config.get_teacher(nt_['id'])['terms'] == '峰级\n棍态\n风机 => 峰级', config.get_teacher(nt_['id'])['terms'])
config.delete_teacher(gt['id'])
config.delete_teacher(nt_['id'])
(config.CACHE_DIR / 'frames' / 'old').mkdir(parents=True, exist_ok=True)
oldf = config.CACHE_DIR / 'frames' / 'old' / 'x.jpg'
oldf.write_bytes(b'0')
os.utime(oldf, (time.time() - 40 * 86400, time.time() - 40 * 86400))
cache.cleanup()
check('30 天没用的截图自动清掉', not oldf.exists() and g.exists())

# ---------------------------------------------------------------- 1.6 书籍 ----
from core import book  # noqa: E402
import zipfile  # noqa: E402
if not (ROOT / 'test-media' / '测试书籍.pdf').exists():
    import subprocess
    subprocess.run([sys.executable, str(ROOT / 'tests' / 'make_test_book.py')], check=True)
BOOKS = TMP / 'books'
BOOKS.mkdir()
pdfp = BOOKS / '《测试书籍》测试作者.pdf'
shutil.copy(ROOT / 'test-media' / '测试书籍.pdf', pdfp)
info = book.read(str(pdfp))
check('PDF：读出每页文字', len(info['pages']) == 8 and '三段结构' in info['pages'][3]['text'])
check('PDF：认出书上的页码（PDF 第 3 页 = P1）', info['shift'] == 2 and book.page_ref(3, 2) == 'P1' and book.page_ref(1, 2) == 'PDF 第 1 页')
check('PDF：认出有图的页', info['pages'][3]['figure'] and not info['pages'][4]['figure'])
chs = book.detect_chapters(info)
check('PDF：按「第X章」分章，目录页不算', [(c['title'], c['start'], c['end']) for c in chs] == [('第一章 趋势的起点', 3, 5), ('第二章 仓位的分配', 6, 8)], chs)
check('页码范围写法', book.range_ref(3, 5, 2) == 'P1-P3' and book.range_ref(3, 5, None) == 'PDF 第 3-5 页')
nd = book.new_doc(str(pdfp), info)
check('书名、作者从文件名「《书名》作者」读出', nd['title'] == '测试书籍' and nd['author'] == '测试作者' and len(nd['chapters']) == 2 and nd['segments'] == [])
pg = book.render_page(str(pdfp), 4)
check('渲染页面图', pg.exists() and pg.stat().st_size > 5000)
check('引用到的页', book.cited_pages('……（P1-P2）……（PDF 第 8 页）', 2) == {3, 4, 8})
check('没被引用的页', [p['n'] for p in book.uncovered_pages(info, chs[0], '- 定义（P1）')] == [] and
      [p['n'] for p in book.uncovered_pages(dict(info, pages=[dict(p, text=p['text'] * 5) for p in info['pages']]), chs[0], '- 定义（P1）')] == [4, 5])
# Word
docx = BOOKS / '讲义.docx'
W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
paras = ''.join(f'<w:p><w:pPr><w:pStyle w:val="{st}"/></w:pPr><w:r><w:t>{t}</w:t></w:r></w:p>' if st else f'<w:p><w:r><w:t>{t}</w:t></w:r></w:p>'
                for st, t in [('Heading1', '第一章 开始'), ('', '正文一' * 50), ('Heading1', '第二章 继续'), ('', '正文二' * 50)])
table = '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>模型</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>比例</w:t></w:r></w:p></w:tc></w:tr><w:tr><w:tc><w:p><w:r><w:t>金字塔</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>40%</w:t></w:r></w:p></w:tc></w:tr></w:tbl>'
with zipfile.ZipFile(docx, 'w') as z:
    z.writestr('word/document.xml', f'<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="{W}"><w:body>{paras}{table}</w:body></w:document>')
    z.writestr('docProps/core.xml', '<?xml version="1.0"?><cp:coreProperties xmlns:cp="x" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>讲义标题</dc:title><dc:creator>某作者</dc:creator></cp:coreProperties>')
dinfo = book.read(str(docx))
dch = book.detect_chapters(dinfo)
check('Word：按标题分章、表格转成 Markdown', [c['title'] for c in dch] == ['第一章 开始', '第二章 继续'] and '| 金字塔 | 40% |' in dinfo['pages'][-1]['text'] and dinfo['title'] == '讲义标题', (dch, dinfo['pages'][-1]['text'][-60:]))
txt = BOOKS / '文章.md'
txt.write_text('# 第一部分\n\n' + '甲' * 300 + '\n\n# 第二部分\n\n' + '乙' * 300, encoding='utf-8')
check('文本：按 # 标题分章', [c['title'] for c in book.detect_chapters(book.read(str(txt)))] == ['第一部分', '第二部分'])
# 打开、整理（AI 用假的）、剪藏
ob = api.call('open', {'path': str(pdfp)})
check('打开 PDF 进入书籍模式', ob['ok'] and ob['kind'] == 'book' and ob['viewer'].startswith('file:///') and ob['book']['pages'] == 8 and len(ob['doc']['chapters']) == 2, ob.get('error'))
api.call('settings', {'settings': {'chat': 'openai', 'providers': {'openai': {'key': 'sk-test-1234567890'}}}})
calls = []


def fake_complete(s_, n_, msgs, **k):
    text = json.dumps([m['content'] if isinstance(m['content'], str) else [p.get('text', '[图]') for p in m['content']] for m in msgs], ensure_ascii=False)
    calls.append(text)
    if '查漏员' in text:
        return json.dumps({'补充': []})
    return '## 一、本章主题\n\n讲趋势。（P1）\n\n## 十三、一句话概括\n\n三段。（P1-P3）\n\n![[原书图示 第4页 图1-1 三段结构 @0.1,0.3,0.9,0.6]]\n*原书图示｜图 1-1 三段结构（P2）*'


llm.complete = fake_complete
jb = run_steps(pdfp, ['organize'], chapters=[0])
bmd = docs.load(str(pdfp))['chapters'][0]['md']
check('整理一章（写进书旁边的整理结果）', jb['status'] == 'completed' and bmd.startswith('## 一、本章主题') and not docs.load(str(pdfp))['chapters'][1]['md'], jb)
check('有图表的页附上页面图、锚点写法正确', '[图]' in calls[0] and '锚点写作（P2）' in calls[0] and '【PDF 第 4 页' in calls[0])
# 2026-10-29 改成提炼：不设固定栏目、篇幅写成具体字数（约原文 1/5）、不逐段标页码、每章最多 1 张图；不再查漏补页
check('整理要求是提炼：不设固定栏目、要留的四样、每章挑最关键的 1～2 张图', '十三、' not in book.DEFAULT_RULES and '提炼笔记' in book.DEFAULT_RULES
      and '照着做' in book.DEFAULT_RULES and '原话' in book.DEFAULT_RULES and '最关键的 1～2 张' in book.DEFAULT_RULES)
check('插原书图示：看不准位置可以不写，软件用整页（不要因此不插图）', '看不准位置就不写' in book.FIGURE_RULE)
import urllib.parse  # noqa: E402
import urllib.request  # noqa: E402
_f1 = api.call('book_fig', {'path': str(pdfp), 'n': 4, 'region': '0.1,0.3,0.9,0.6'})
_f2 = api.call('book_fig', {'path': str(pdfp), 'n': 4, 'region': ''})
check('整理笔记里的原书图示在软件里直接显示：按位置裁出来；没写位置就整页', _f1['ok'] and _f2['ok'] and _f1['src'] != _f2['src']
      and all(Path(urllib.request.url2pathname(urllib.parse.urlparse(x['src']).path)).is_file() for x in (_f1, _f2)), (_f1, _f2))
check('篇幅写成具体字数：约原文 1/5，最多 1/4', '篇幅：这一章原文约' in calls[0] and '字左右，最多不超过' in calls[0], calls[0][:400])
check('不再查漏补页', not any('查漏员' in c for c in calls), len(calls))
_lr = book.length_rule({'pages': [{'n': 1, 'text': '字' * 10000}]}, {'start': 1, 'end': 1})
check('篇幅：1 万字的一章写 2000 字左右、最多 2500', '原文约 10000 字' in _lr and '2000 字左右' in _lr and '不超过 2500' in _lr, _lr)
rules = TMP / '规范.md'
rules.write_text('# 外部书籍与文档整理规范 V9\n只回答原书讲了什么。', encoding='utf-8')
_rv = book._rules({'book_rules_file': str(rules)})
check('关联知识库里的书籍整理规范：只作补充，冲突时以软件的提炼要求为准', '规范 V9' in _rv and _rv.index('提炼笔记') < _rv.index('规范 V9') and '规范 V9' not in book._rules({}))
llm.complete = orig_complete
bdoc = ob['doc']
bdoc['chapters'][0]['md'] = bmd
bdoc['overview'] = '## 一、书籍基本信息\n\n测试。'
api.call('save', {'path': str(pdfp), 'doc': bdoc})
check('书籍整理结果存进旁边的文件', json.loads(docs.sidecar(str(pdfp)).read_text(encoding='utf-8'))['chapters'][0]['md'].startswith('## 一'))
api.call('settings', {'settings': {'obsidian': dict(config.load()['obsidian'], vault=str(vault), book_folder='资料/书籍')}})
bc = api.call('clip', {'doc': bdoc}) if False else api.call('book_clip', {'doc': bdoc})
bdir = vault / '资料' / '书籍' / '《测试书籍》测试作者'
ch1 = bdir / '01、第一章 趋势的起点.md'
check('剪藏书籍：总览 + 章节文件', bc['ok'] and (bdir / '00、全书总览.md').exists() and ch1.exists() and not (bdir / '02、第二章 仓位的分配.md').exists(), bc)
cb = ch1.read_text(encoding='utf-8')
check('章节笔记：属性、来源说明、页码范围', '类型: 书籍章节整理' in cb and '页码范围: "P1-P3"' in cb and '状态:' not in cb and '整理范围：P1-P3（PDF 第 3-5 页）' in cb , cb[:500])
figp = bdir / 'image' / '原书图示-图1-1-三段结构.jpg'
check('原书图示按位置裁剪、压缩', '![[image/原书图示-图1-1-三段结构.jpg]]' in cb and figp.exists() and figp.stat().st_size < 60000, cb[-300:])
from PIL import Image  # noqa: E402
with Image.open(figp) as im:
    check('裁剪后的图比整页小', im.width <= 960 and im.height < im.width, im.size)
ch1.write_text(cb.replace('类型: 书籍章节整理', '类型: 书籍章节整理\nstatus: "已确认-资料"'), encoding='utf-8')  # 以前的英文属性，用户改过
api.call('book_clip', {'doc': bdoc})
check('再次剪藏书籍保留状态（以前英文的 status 也认得）', '状态: "已确认-资料"' in ch1.read_text(encoding='utf-8'))

# 书籍重新剪藏：和视频笔记一样，保留用户在 Obsidian 里加的小节、标注和属性
md_orig = bdoc['chapters'][0]['md']
bdoc['chapters'][0]['md'] = '## 一、本章主题\n\n本章讲趋势的起点（P1）。\n\n## 二、核心内容\n\n- 趋势由三段构成（P2）\n\n## 十三、一句话概括\n\n趋势从三段开始。'
bc2 = api.call('book_clip', {'doc': bdoc})
bdoc['clip'] = {'dir': bc2['dir'], 'time': bc2['time'], 'files': bc2['records']}
rec1 = bc2['records']['01、第一章 趋势的起点']
check('书籍剪藏记下每篇笔记软件写的小节和指纹', '一、本章主题' in rec1['sections'] and rec1['file_hash'].startswith('v2:') and '00、全书总览' in bc2['records'], rec1)
lines = ch1.read_text(encoding='utf-8').split('\n')
i1 = lines.index('## 一、本章主题')
first = next(ln for ln in lines[i1 + 1:] if ln.strip())
i2 = next(k for k, ln in enumerate(lines) if ln.startswith('## 二、'))
lines[i2:i2] = ['## 我的笔记', '', '这一章对照 [[峰级线]] 看', '']
lines[i1 + 1 + lines[i1 + 1:].index(first) + 1:i1 + 1 + lines[i1 + 1:].index(first) + 1] = ['', '> [!note] 我的理解', '> 先看本章主题', '']
txt = '\n'.join(lines).replace('\ntags:\n', '\n关联课程: "[[第4课]]"\ntags:\n', 1).replace('  - 书籍\n', '  - 书籍\n  - 我的书单\n', 1)
ch1.write_text(txt, encoding='utf-8')
bc3 = api.call('book_clip', {'doc': bdoc})
t3 = ch1.read_text(encoding='utf-8')
check('书籍：只加了自己的东西，重新剪藏不弹窗', not bc3.get('conflict'), bc3)
check('书籍：自己加的小节留在原来的位置', t3.index('## 一、本章主题') < t3.index('## 我的笔记') < t3.index('## 二、') and '这一章对照 [[峰级线]] 看' in t3, t3[:1500])
check('书籍：标注跟着那一行', t3.index(first) < t3.index('> [!note] 我的理解') < t3.index('## 我的笔记'), t3[:1500])
check('书籍：自己加的属性和标签保留', '关联课程: "[[第4课]]"' in t3 and '  - 我的标签' not in t3 and '  - 我的书单' in t3 and t3.count('  - 猛人学习') == 1)
check('书籍：之前保留的状态还在', '状态: "已确认-资料"' in t3)
bdoc['clip'] = {'dir': bc3['dir'], 'time': bc3['time'], 'files': bc3['records']}
md0 = bdoc['chapters'][0]['md']
bdoc['chapters'][0]['md'] = md0.replace(first, '（本章主题重新整理过）', 1)
bc4 = api.call('book_clip', {'doc': bdoc})
t4 = ch1.read_text(encoding='utf-8')
check('书籍：标注上面那一行没了，标注挪到这一节最后，不丢', '> [!note] 我的理解' in t4 and bc4['moved'] == 1 and t4.index('（本章主题重新整理过）') < t4.index('> [!note] 我的理解') < t4.index('## 我的笔记'), t4[:1500])
bdoc['clip'] = {'dir': bc4['dir'], 'time': bc4['time'], 'files': bc4['records']}
ch1.write_text(t4.replace('（本章主题重新整理过）', '（我在 Obsidian 里直接改了这句）'), encoding='utf-8')
bc5 = api.call('book_clip', {'doc': bdoc})
check('书籍：直接改了软件写的小节，先问再覆盖', bc5.get('conflict') and bc5['changed'] == ['01、第一章 趋势的起点'] and '（我在 Obsidian 里直接改了这句）' in ch1.read_text(encoding='utf-8'), bc5)
bc6 = api.call('book_clip', {'doc': bdoc, 'force': True})
check('书籍：确认后先备份再更新，自己的内容照样保留', bc6['backups'] == 1 and '（我在 Obsidian 里直接改了这句）' not in ch1.read_text(encoding='utf-8')
      and '## 我的笔记' in ch1.read_text(encoding='utf-8') and any((config.DATA_DIR / 'backups' / '笔记').glob('01、第一章 趋势的起点-*.md')), bc6)
bdoc['chapters'][0]['md'] = md_orig
bdoc['clip'] = {'dir': bc6['dir'], 'time': bc6['time'], 'files': bc6['records']}
check('笔记文件名：前言、目录不编号，正文从 01 开始', book.chapter_files([{'title': '前言与目录'}, {'title': '第一章 甲'}, {'title': '第二章 乙'}]) == ['前言与目录', '01、第一章 甲', '02、第二章 乙'])
# 每页顶上印着部名（页眉）：不能每页都当成新的一章（2026-10-29《研究是一门艺术》被分成 121 章）；页眉下面一行才是章名的也要认出来
_hp = lambda n, t: {'n': n, 'label': None, 'text': t + '\n正文内容' * 120, 'images': 0, 'figure': False}
_hdr = [_hp(1, '前言\n一些说明'), _hp(2, '第一部分\n研究与读者'), _hp(3, '第1章 思想的足迹'), _hp(4, '第一部分 研究与读者'), _hp(5, '第一部分 研究与读者i'),
        _hp(6, '第一部分 研究与读者\n第2章 与读者建立联系'), _hp(7, '第一部分 研究与读者'), _hp(8, '第二部分\n提问题'), _hp(9, '第二部分提问题'), _hp(10, '第二部分 提问题')]
check('页眉不算新的一章，页眉下面的章名照样认出', [(c['title'], c['start'], c['end']) for c in book.detect_chapters({'pages': _hdr, 'toc': []})]
      == [('前言与目录', 1, 1), ('第一部分 研究与读者', 2, 2), ('第1章 思想的足迹', 3, 5), ('第2章 与读者建立联系', 6, 7), ('第二部分 提问题', 8, 10)],
      book.detect_chapters({'pages': _hdr, 'toc': []}))
# AI 读目录分章要和原书目录一致（2026-10-29）：开篇、结语这些单独成篇，部分的标题页并进它的第一篇，每篇记下属于哪个部分
_toc_reply = {'部分': [{'标题': '第一部分 甲', '书上页码': 2}, {'标题': '第二部分  乙', '书上页码': 10}],
              '篇': [{'标题': '前言', '书上页码': 2, 'PDF': True, '部分': ''}, {'标题': '开篇 丙', '书上页码': 3, '部分': '第一部分 甲'},
                     {'标题': '第1章 丁', '书上页码': 6, '部分': '第一部分 甲'}, {'标题': '第2章 戊', '书上页码': 12, '部分': '第二部分 乙'},
                     {'标题': '第3章 己', '书上页码': 14}, {'标题': '结语', '书上页码': 16, '部分': ''}]}
_oc = llm.complete
llm.complete = lambda *a, **k: json.dumps(_toc_reply, ensure_ascii=False)
_tinfo = {'pages': [{'n': k, 'text': '正文' * 100} for k in range(1, 21)], 'shift': 2}
_tch = book.ai_chapters({}, 'x', _tinfo)
llm.complete = _oc
check('AI 读目录：和原书目录一致，开篇单独一篇、部分的标题页并进开篇、没写部分的按页码归、结语不属于部分、前言前面的封面并进前言',
      [(c['title'], c['start'], c['end'], c.get('part', '')) for c in _tch] == [
          ('前言', 1, 3, ''), ('开篇 丙', 4, 7, '第一部分 甲'), ('第1章 丁', 8, 11, '第一部分 甲'),
          ('第2章 戊', 12, 15, '第二部分 乙'), ('第3章 己', 16, 17, '第二部分 乙'), ('结语', 18, 20, '')], _tch)
check('全书总览拿到的全书结构按部分分组', book.structure(_tch) == '前言；第一部分 甲：开篇 丙、第1章 丁；第二部分 乙：第2章 戊、第3章 己；结语', book.structure(_tch))
# 书自带的目录（书签、EPUB 目录）按完整层次分章：最上一层是部分时按部分分组、下一层每项单独成篇；最上一层是章时节不拆开
_bm = [{'level': 1, 'title': '前言', 'n': 2}, {'level': 1, 'title': '第一部分 甲', 'n': 4}, {'level': 2, 'title': '开篇 丙', 'n': 5},
       {'level': 2, 'title': '第1章 丁', 'n': 8}, {'level': 3, 'title': '1.1 一节', 'n': 9}, {'level': 1, 'title': '第二部分 乙', 'n': 12},
       {'level': 2, 'title': '第2章 戊', 'n': 14}, {'level': 1, 'title': '附录', 'n': 18}]
check('书签是「部分 → 章 → 节」：按部分分组，开篇单独一篇，节不拆开', [(c['title'], c['start'], c['end'], c.get('part', '')) for c in book.detect_chapters(dict(_tinfo, toc=_bm))] == [
    ('前言', 1, 3, ''), ('开篇 丙', 4, 7, '第一部分 甲'), ('第1章 丁', 8, 11, '第一部分 甲'), ('第2章 戊', 12, 17, '第二部分 乙'), ('附录', 18, 20, '')],
    book.detect_chapters(dict(_tinfo, toc=_bm)))
_bm2 = [{'level': 1, 'title': '第一章 甲', 'n': 1}, {'level': 2, 'title': '第一节', 'n': 2}, {'level': 1, 'title': '第二章 乙', 'n': 10}, {'level': 2, 'title': '第一节', 'n': 11}]
check('书签是「章 → 节」：一章一篇，节不拆开、不分组', [(c['title'], c['start'], c['end'], c.get('part', '')) for c in book.detect_chapters(dict(_tinfo, toc=_bm2))] == [
    ('第一章 甲', 1, 9, ''), ('第二章 乙', 10, 20, '')], book.detect_chapters(dict(_tinfo, toc=_bm2)))
# 目录页自动找：目录排在第 30 页以后、而且很长，整份目录都要交给 AI（以前只看前 25 页、每页前 1500 字）
_lp = [{'n': k, 'text': '序言正文' * 60} for k in range(1, 61)]
_lp[31] = {'n': 32, 'text': '目 录\n' + '\n'.join(f'第{k}章 ' + '很长的章名' * 6 + f'……{k * 10}' for k in range(1, 60))}
_lp[32] = {'n': 33, 'text': '\n'.join(f'第{k}章 后面一页的章名……{k * 10}' for k in range(60, 80)) + '\n附录 最后一项……900'}
check('自动找到目录页：从带「目录」的那页起，连着的目录页都算', [p['n'] for p in book.toc_pages(_lp)] == [32, 33], [p['n'] for p in book.toc_pages(_lp)])
# 两栏排的目录 OCR 后：「第一节」一栏、节名一栏、页码单独一行，「目」「录」两个字分在后面（2026-10-29《K线动能理论》）
_tc = [{'n': k, 'text': '正文' * 100} for k in range(1, 21)]
_tc[8] = {'n': 9, 'text': '\n'.join(['第一章', '第一节', '第二节', '第二章', '第一节', '目', '录', '基本概念', '客观规律', '3', '产生背景', '6',
                                     '特性和应用', '作用', '19', '1'])}
_tc[9] = {'n': 10, 'text': '\n'.join(['第三章', '第一节', '第二节', '形态概念', '分界线', '51', '引力效应', '60', '2'])}
check('两栏排的目录（节名和页码分在不同行）也认得出是目录页', [p['n'] for p in book.toc_pages(_tc)] == [9, 10], [p['n'] for p in book.toc_pages(_tc)])
check('AI 读目录：章没写页码时用下面第一节的页码', '用它下面第一节的页码' in book.TOC_PROMPT and '两栏' in book.TOC_PROMPT)
_seen = {}
llm.complete = lambda s_, n_, msgs, **k: _seen.setdefault('u', msgs[-1]['content']) and json.dumps({'部分': [], '篇': []})
book.ai_chapters({}, 'x', {'pages': _lp, 'shift': None})
llm.complete = _oc
check('AI 读目录：整份目录都交给 AI（目录很长、排在第 30 页以后也不漏）', '第59章 很长的章名' in _seen['u'] and '附录 最后一项' in _seen['u'] and '目录页' in _seen['u'], len(_seen.get('u', '')))
# 外文书：整理稿统一用中文写、术语附原文（2026-10-29）；中文书不加这条
_en = {'pages': [{'n': k, 'text': 'Research is a craft that anyone can learn. ' * 8} for k in range(1, 6)], 'kind': 'pdf', 'shift': None}
_ch = {'title': 'Chapter 1', 'start': 1, 'end': 2}
check('外文书：整理要求里写明用中文写、术语附原文；中文书没有这条', not book.is_chinese(_en) and book.is_chinese(_tinfo)
      and book.LANG_RULE in book._book_head({}, _ch, _en, None) and book.LANG_RULE not in book._book_head({}, _ch, dict(_tinfo, kind='pdf'), None))
_seen.clear()
llm.complete = lambda s_, n_, msgs, **k: _seen.setdefault('u', msgs[-1]['content']) and '## 一、书籍基本信息'
book.overview({}, 'x', {'title': 'The Craft of Research'}, [dict(_ch, md='整理稿', range='P1-P2')], ['01、Chapter 1'], _en)
llm.complete = _oc
check('外文书：全书总览也要求用中文写', book.LANG_RULE in _seen.get('u', ''))
# 书的 AI 对话（2026-10-29）：问这一章读这一章原文全文 + 笔记；问整本书读全部笔记 + 本机挑的相关原文页；问答由后台存
_cinfo = {'pages': [{'n': 1, 'text': '第一章 趋势\n趋势从三段开始，第一段是试探。' * 6}, {'n': 2, 'text': '第二段是确认。' * 15},
                    {'n': 3, 'text': '仓位要按风险来分配，每次不超过百分之二。' * 6}], 'shift': None}
_cdoc = {'title': '测试书', 'chapters': [{'title': '第一章 趋势', 'start': 1, 'end': 2, 'md': '> 一句话：趋势分三段。'},
                                       {'title': '第二章 仓位', 'start': 3, 'end': 3, 'md': '> 一句话：按风险分仓。'}]}
_m = book.chat_messages(_cinfo, _cdoc, 'chapter', 0, [{'role': 'user', 'content': '第一段是什么？'}])
check('书的 AI 对话·问这一章：给这一章的原文全文和笔记，不给别的章', '第二段是确认' in _m[0]['content'] and '趋势分三段' in _m[0]['content']
      and '仓位要按风险' not in _m[0]['content'] and _m[-1]['content'] == '第一段是什么？')
_m = book.chat_messages(_cinfo, _cdoc, 'book', -1, [{'role': 'user', 'content': '仓位怎么按风险分配？'}])
check('书的 AI 对话·问整本书：给全部笔记，再挑和问题相关的原文页', '趋势分三段' in _m[0]['content'] and '按风险分仓' in _m[0]['content']
      and '每次不超过百分之二' in _m[0]['content'], _m[0]['content'][-300:])
_os = llm.stream
llm.stream = lambda s_, n_, msgs, cancel=None, json_mode=False: iter(['趋势', '分三段（P1）。'])
_j = wait(api.call('book_chat', {'path': str(pdfp), 'scope': 'chapter', 'i': 0, 'key': 'ch:3-5', 'messages': [{'role': 'user', 'content': '讲了什么？'}]})['job'])
llm.stream = _os
_bc = (docs.load(str(pdfp)).get('book_chat') or {}).get('ch:3-5')
check('书的 AI 对话：问答由后台存进书的整理结果', _j['status'] == 'done'
      and _bc == [{'role': 'user', 'content': '讲了什么？'}, {'role': 'assistant', 'content': '趋势分三段（P1）。'}], (_j, _bc))
api.call('book_chat_clear', {'path': str(pdfp), 'key': 'ch:3-5'})
check('书的 AI 对话：可以清空', 'ch:3-5' not in (docs.load(str(pdfp)).get('book_chat') or {}))
# 扫描书识别文字（2026-10-29，core/ocr.py）：只有图片的 PDF → 可搜索 PDF（页面不变，下面一层看不见的文字），原文件挪进「_OCR前的原件」
from core import ocr  # noqa: E402
import pypdfium2 as _pdfium  # noqa: E402
_scan = BOOKS / '扫描书' / '《扫描测试》.pdf'
_scan.parent.mkdir(exist_ok=True)
_srcpdf, _new = _pdfium.PdfDocument(str(pdfp)), _pdfium.PdfDocument.new()
for _i in range(len(_srcpdf)):  # 每页渲染成图片，做成一本只有图片的「扫描书」
    import io as _io
    _pg = _srcpdf[_i]; _w, _h = _pg.get_size()
    _b = _io.BytesIO(); _pg.render(scale=1).to_pil().convert('RGB').save(_b, 'JPEG'); _b.seek(0); _pg.close()
    _np = _new.new_page(_w, _h); _im = _pdfium.PdfImage.new(_new); _im.load_jpeg(_b, inline=False, autoclose=False)
    _im.set_matrix(_pdfium.PdfMatrix().scale(_w, _h)); _np.insert_obj(_im); _np.gen_content(); _np.close()
_new.save(str(_scan)); _new.close(); _srcpdf.close()
check('扫描书：认得出是扫描版、没有文字', book.read(str(_scan))['scan'] and book.read(str(_scan))['chars'] == 0)
r = api.call('book_ocr', {'path': str(pdfp)})
check('普通 PDF（有文字的电子版）不让识别', not r['ok'] and '扫描版' in r['error'], r)
_oa, _orc = ocr.available, ocr.recognize
ocr.available = lambda: (True, '')


def _fake_recognize(images, work):  # 每页两行：标题行和正文行（y 从上往下），像 Windows 识别返回的那样带每个字的位置
    out = {}
    for f in sorted(images.glob('p*.png')):
        n = int(f.stem[1:])
        out[n] = {'w': 1000, 'h': 1400, 'lines': [
            {'text': {3: '第 一 章 趋 势 的 起 点', 6: '第 二 章 仓 位 的 分 配'}.get(n, f'第 {n} 页 的 标 题'), 'words': [{'x': 100, 'y': 100, 'w': 500, 'h': 40}]},
            {'text': f'这 是 第 {n} 页 识 别 出 来 的 正 文 。', 'words': [{'x': 100, 'y': 300, 'w': 700, 'h': 30}]}]}
    return out


ocr.recognize = _fake_recognize
_j = wait(api.call('book_ocr', {'path': str(_scan)})['job'])
ocr.available, ocr.recognize = _oa, _orc
_ri = book.read(str(_scan))
_t3 = next(p['text'] for p in _ri['pages'] if p['n'] == 3)
check('识别文字：生成可搜索 PDF，软件读得出每页的文字，行序对（标题在正文前）', _j['status'] == 'done' and _ri['chars'] > 0
      and _t3.index('第一章趋势的起点') < _t3.index('这是第3页识别出来的正文'), (_j, _t3))
_orig = _scan.parent / '_OCR前的原件（确认没问题可以删）' / _scan.name
check('识别文字：原文件挪进同一文件夹的「_OCR前的原件」，新文件用原来的名字', _orig.exists() and _scan.exists() and book.read(str(_orig))['chars'] == 0, _j)
check('识别文字：还没整理过的书按新文字重新分章', any(c['title'].startswith('第一章') for c in docs.load(str(_scan))['chapters']), docs.load(str(_scan))['chapters'])
check('识别文字：临时文件做完就删了', not [x for x in ocr.OCR_DIR.glob('*') if x.name != 'winocr.ps1'], list(ocr.OCR_DIR.glob('*')))
shutil.rmtree(_scan.parent, ignore_errors=True)
# 几页的图同时生成（朗读原文时一屏有好几页带图）：pdfium 不能同时用，要排队，不然全都「Failed to load page」
import concurrent.futures as _cf
shutil.rmtree(book.pages_dir(pdfp), ignore_errors=True)
with _cf.ThreadPoolExecutor(4) as _ex:
    _outs = list(_ex.map(lambda n: book.render_page(pdfp, n, 333), [1, 2, 3, 1, 2, 3]))
check('几页的图同时生成也不出错', all(Path(o).is_file() and Path(o).stat().st_size > 0 for o in _outs), _outs)
# 朗读原文的文字：去掉每页都有的页眉、页码，排版折断的行接成段落，有图表的页标出来
_rp = [{'n': k, 'text': f'研究是一门艺术 页眉{"i" if k % 2 else ""}\n这是第{k}页第一段的第一行，排得满满的一整行\n第一段接着写完。\n第二段只有短短一行。\n• 第{k}个要点\n'
        + ('a\n4,000,000 3,500,000 •\n如图 3 所示的流程\n' if k == 3 else '') + f'{k + 10}', 'images': []} for k in range(1, 6)]
_rd = book.reading_pages({'pages': _rp}, 2, 3)
check('朗读原文：只取这几页，去掉页眉和页码', [p['n'] for p in _rd] == [2, 3] and not any('页眉' in x or x.strip() in ('12', '13') for p in _rd for x in p['paras']), _rd)
check('朗读原文：折断的行接成段落，「•」开头另起一段', _rd[0]['paras'][:3] == ['这是第2页第一段的第一行，排得满满的一整行第一段接着写完。', '第二段只有短短一行。', '• 第2个要点'], _rd[0]['paras'])
check('朗读原文：有图表的页标出来（界面附上这一页的图，朗读跳过）', not _rd[0]['figure'] and _rd[1]['figure'], _rd)
check('朗读原文：中文书有图表的页，图里识别出的零碎字母和数字不读', not any(x in ('a', '4,000,000 3,500,000 •') for x in _rd[1]['paras'])
      and any('如图 3' in x for x in _rd[1]['paras']), _rd[1]['paras'])
check('只认出一章时按页数分段', [c['title'] for c in book.detect_chapters(dict(info, toc=[], pages=[dict(p, text=p['text'].replace('第二章', '仓位一节')) for p in info['pages']]))] == ['全文'])
# 同名 Word（WPS 做 OCR 后导出的）当正文参考
shutil.copy(docx, BOOKS / '《测试书籍》测试作者.docx')
with zipfile.ZipFile(BOOKS / '《测试书籍》测试作者.docx', 'w') as z:
    body = ''.join(f'<w:p><w:r><w:t>{t}</w:t></w:r></w:p>' for t in ['目录', '第一章 趋势的起点 (1)', '第二章 仓位的分配 (4)', '第 一 章  趋 势 的 起 点', 'Word 里第一章的正文', '第二章 仓位的分配', 'Word 里第二章的正文'])
    z.writestr('word/document.xml', f'<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="{W}"><w:body>{body}</w:body></w:document>')
book._cache.clear()
info2 = book.read(str(pdfp))
sl = book.companion_slice(info2, chs, 0)
check('找到同名 Word，按章名取出这一章的正文（跳过目录）', info2['companion'] and 'Word 里第一章的正文' in sl and 'Word 里第二章的正文' not in sl and '(1)' not in sl, sl)
# 回页面核对
md_v = '## 一、本章主题\n\n回调幅度为 30%。（P1）\n\n## 十一、需要人工确认的位置\n\n- P2：文字层写 30%，Word 写 50%。\n\n## 十三、一句话概括\n\n三段。'
llm.complete = lambda *a, **k: json.dumps({'替换': [{'原文': '回调幅度为 30%', '改为': '回调幅度为 50%'}], '已确认': ['| P2 | 文字层 30%、Word 50% | 页面图确认为 50% |'], '仍需确认': ''}, ensure_ascii=False)
mv, nv = book.verify_doubts({}, 'codex', str(pdfp), info, chs[0], md_v, {'title': 't'})
llm.complete = orig_complete
check('回页面核对：改正正文、记进 OCR 修正、清掉已确认的', nv == 1 and '回调幅度为 50%' in mv and '十一、需要人工确认' not in mv and '## 十二、已确认的 OCR 修正' in mv
      and mv.index('## 十二') < mv.index('## 十三') and '| P2 | 文字层 30%、Word 50% | 页面图确认为 50% |' in mv, mv)
(BOOKS / '_关键帧缓存').mkdir()
shutil.copy(pdfp, BOOKS / '_关键帧缓存' / '视觉资料.pdf')
lb = api.call('library_add_folder', {'path': str(BOOKS)})
names = [i['name'] for i in lb['groups'][-1]['children']]
check('媒体库列出 PDF 和 Word、不列「_」开头的辅助文件夹', '《测试书籍》测试作者' in names and '讲义' in names and '视觉资料' not in names and '文章' not in names, names)
bi = next(i for i in lb['groups'][-1]['children'] if i['name'] == '《测试书籍》测试作者')
check('媒体库显示整理进度', bi.get('book') == {'done': 1, 'total': 2}, bi)
api.call('library_remove', {'kind': 'folder', 'path': str(BOOKS)})

# 媒体库
lib = api.call('library_add_folder', {'path': str(MEDIA)})
check('添加文件夹：告诉界面加了几个视频', lib['status'] == 'added' and lib['video'] == 2 and lib['groups'][0]['count'] == 2, lib)
item = next(i for i in lib['groups'][0]['children'] if i['name'] == '演示视频')
check('媒体库显示字幕和进度', item['subs'] == 9 and item['pos'] == 12.5, item)
api.call('library_set', {'path': str(MEDIA), 'teacher': t['id']})
check('文件夹绑定老师', library.folder_teacher(str(MEDIA / '旧格式.avi')) == t['id'])
check('打开时自动用文件夹的老师', api.call('open', {'path': str(MEDIA / '旧格式.avi')})['doc']['teacher'] == t['id'])
r_ = api.call('library_add_files', {'paths': [str(MEDIA / '演示视频.mp4')]})
check('已经在加进来的文件夹里的文件，不重复加', r_['added'] == 0 and r_['inside'] == 1, r_)
single = TMP / '单独的视频.mp4'
shutil.copy(MEDIA / '演示视频.mp4', single)
r_ = api.call('library_add_files', {'paths': [str(single)]})
check('添加单个文件：和文件夹一起按加入先后排在最上层', r_['added'] == 1 and r_['groups'][-1]['type'] == 'file' and r_['groups'][-1]['top'], r_['groups'][-1])
check('移除文件夹', [n['type'] for n in api.call('library_remove', {'kind': 'folder', 'path': str(MEDIA)})['groups']] == ['file'])
api.call('library_remove', {'kind': 'file', 'path': str(single)})
api.call('teacher_delete', {'id': t['id']})
check('删除老师', api.call('settings', {})['teachers'] == [])

# ChatGPT 登录（不真正登录）
login = codex_auth._Login()
check('ChatGPT 登录网址', 'code_challenge_method=S256' in login.url and 'client_id=app_' in login.url)
check('拒绝不匹配的回调', login.accept('http://localhost:1455/auth/callback?code=x&state=wrong') and login.error)
api.call('settings', {'settings': {'chat': 'codex', 'providers': {'codex': {'chat_model': 'x'}}}})
check('选了 ChatGPT 但没登录时提示', '还没有登录ChatGPT' in api.call('chat', {'doc': {}})['error'])

# 官方「用 ChatGPT 登录」（不真正登录，2026-11-10）
from core import chatgpt_auth  # noqa: E402
g = chatgpt_auth._Login(1455)
check('官方登录：第一次用动态注册，带软件名、本机编号、会员额度权限，回调是 127.0.0.1',
      'client_id=dynamic_agent_client' in g.url and 'agent_name_hint=' in g.url and 'ext_agent_host_id=urn' in g.url
      and 'chatgpt.tokens.use.direct' in g.url.replace('%2E', '.').replace('+', ' ') and '127.0.0.1%3A1455' in g.url
      and 'resource=https' in g.url, g.url)
hid = config.load()['providers']['chatgpt']['host_id']
check('官方登录：本机编号记下来，下次还用同一个', hid.startswith('urn:uuid:') and chatgpt_auth.host_id() == hid)
g2 = chatgpt_auth._Login(1455, 'oaiapp_abc')
check('官方登录：再登录时用发给软件的应用编号，不再带软件名', 'client_id=oaiapp_abc' in g2.url and 'agent_name_hint' not in g2.url)
check('官方登录：state 对不上的回调不要', g.accept(f'{g.redirect}?code=x&state=wrong&client_id=oaiapp_1') and g.error and not g.code)
g = chatgpt_auth._Login(1455)
check('官方登录：没有应用编号的回调不要', g.accept(f'{g.redirect}?code=x&state={g.state}') and g.error and not g.code)
g = chatgpt_auth._Login(1455)
check('官方登录：正常回调收下', g.accept(f'{g.redirect}?code=x&state={g.state}&client_id=oaiapp_1') and g.code == 'x' and g.client_id == 'oaiapp_1')
g = chatgpt_auth._Login(1455)
check('官方登录：在授权页取消', g.accept(f'{g.redirect}?error=access_denied&state={g.state}') and '取消' in g.error)
try:
    chatgpt_auth._creds({'access_token': 'a', 'refresh_token': 'r', 'scope': 'openid email'}, {}, 'oaiapp_1')
    no_scope = False
except chatgpt_auth.AuthError as e:
    no_scope = '会员额度' in str(e)
check('官方登录：令牌里没有「使用会员额度」权限时报清楚', no_scope)
api.call('settings', {'settings': {'chat': 'chatgpt'}})
check('选了官方登录但没登录时提示', '还没有登录ChatGPT（官方登录）' in api.call('chat', {'doc': {}})['error'])

# 每项 AI 工作单独选服务、模型、思考强度（2026-11-10）
api.call('settings', {'settings': {'chat': 'codex', 'correct': 'deepseek', 'vision': 'codex', 'translate': 'deepseek',
                                   'providers': {'codex': {'chat_model': 'gpt-6.1-sol'}, 'deepseek': {'chat_model': 'deepseek-flash'}}}})
s_t = config.load()
check('没单独设时沿用原来的大类', config.task_ai(s_t, 'summary') == ('codex', 'gpt-6.1-sol', '')
      and config.task_ai(s_t, 'correct') == ('deepseek', 'deepseek-flash', '') and config.task_ai(s_t, 'book')[0] == 'codex')
tasks_t = copy.deepcopy(s_t['ai_tasks'])
tasks_t['correct'] = {'provider': 'codex', 'model': 'gpt-6.1-terra', 'effort': 'low'}
tasks_t['summary'] = {'provider': '', 'model': '', 'effort': 'high'}
tasks_t['translate'] = {'provider': '', 'model': '', 'effort': 'low'}  # DeepSeek 不支持思考强度
api.call('settings', {'settings': {'ai_tasks': tasks_t}})
s_t = config.load()
check('单独设的服务、模型、思考强度生效', config.task_ai(s_t, 'correct') == ('codex', 'gpt-6.1-terra', 'low')
      and config.task_ai(s_t, 'summary') == ('codex', 'gpt-6.1-sol', 'high'))
check('不支持思考强度的服务不发', config.task_ai(s_t, 'translate') == ('deepseek', 'deepseek-flash', ''))
check('保存一项工作不会冲掉别的工作', s_t['ai_tasks']['summary']['effort'] == 'high' and s_t['ai_tasks']['correct']['model'] == 'gpt-6.1-terra')
s2, n2 = llm.for_task(s_t, 'correct')
check('for_task：副本换成这项工作的模型和思考强度，原设置不变',
      n2 == 'codex' and s2['providers']['codex']['chat_model'] == 'gpt-6.1-terra' and s2['providers']['codex']['effort'] == 'low'
      and s_t['providers']['codex']['chat_model'] == 'gpt-6.1-sol' and 'effort' not in s_t['providers']['codex'])
check('任务记录里显示模型和思考强度', llm.model_label(s2, n2) == 'ChatGPT（旧登录方式） · gpt-6.1-terra · 思考 low')
body = llm._responses_body('m', [{'role': 'system', 'content': '规则'}, {'role': 'user', 'content': '你好'}], 'low')
check('ChatGPT 请求带思考强度、不保存、流式', body['reasoning'] == {'effort': 'low'} and body['store'] is False and body['stream'] is True
      and body['instructions'] == '规则' and 'reasoning' not in llm._responses_body('m', [{'role': 'user', 'content': 'x'}], ''))
sink = []
s2['_usage'] = sink
s3, n3 = llm.for_task(s2, 'summary')
llm._record_usage(s3, n3, {'input_tokens': 100, 'output_tokens': 20, 'input_tokens_details': {'cached_tokens': 40},
                           'output_tokens_details': {'reasoning_tokens': 5}})
llm._record_usage(s2, n2, {'prompt_tokens': 10, 'completion_tokens': 2})
tot = llm.usage_sum(sink)
check('用量：各项工作的副本记进同一个清单，能加总', tot['calls'] == 2 and tot['input'] == 110 and tot['cached'] == 40 and tot['output'] == 22
      and tot['reasoning'] == 5 and len(tot['models']) == 2, tot)
check('没有用量记录时为空', llm.usage_sum([]) is None)

# 一次性设置调整（2026-11-10）：校对改 Terra、中文识别默认本机，只做一次
EMPTY_TASKS = {k: {'provider': '', 'model': '', 'effort': ''} for k in s_t['ai_tasks']}
tasks_t = copy.deepcopy(EMPTY_TASKS)
tasks_t['chat'] = {'provider': '', 'model': 'gpt-6.1-sol', 'effort': ''}  # 用户自己选过模型的不动
api.call('settings', {'settings': {'migrations': [], 'chat': 'codex', 'correct': 'codex', 'translate': 'deepseek', 'asr_zh': 'doubao',
                                   'ai_tasks': tasks_t, 'providers': {'deepseek': {'key': None}, 'openai': {'key': 'sk-test-1234567890'}}}})
did = config.migrate()
s_m = config.load()
tm = s_m['ai_tasks']
check('一次性调整：ChatGPT 校对改 Terra、中文识别改本机', tm['correct']['model'] == 'gpt-6.1-terra' and s_m['asr_zh'] == 'local'
      and len(did) == 4 and set(s_m['migrations']) >= {'ai_校对_terra', '识别_本机', '推荐模型', '分区文字设置'}, did)
check('推荐模型：找新术语、书的对话改 Terra，课程重点等留空（用 Sol），自己选过的不动',
      tm['terms']['model'] == tm['book_chat']['model'] == 'gpt-6.1-terra' and tm['chat']['model'] == 'gpt-6.1-sol'
      and not tm['summary']['model'] and not tm['review']['model'] and not tm['distill']['model'], tm)
check('推荐模型：填了 OpenAI 的 Key、翻译用的服务没设置好时，翻译改用 OpenAI 的 Terra',
      tm['translate'] == {'provider': 'openai', 'model': 'gpt-6.1-terra', 'effort': ''}, tm['translate'])
api.call('settings', {'settings': {'asr_zh': 'doubao'}})
check('一次性调整只做一次：用户之后改回去的不再改', config.migrate() == [] and config.load()['asr_zh'] == 'doubao')
_original_text_settings = config._read_json(config.SETTINGS_FILE, {})
try:
    _initial_text = dict(_original_text_settings, font_size=19, line_height=1.4, cue_gap=6,
                         cue_width=480, font_family='kai', text_styles={},
                         migrations=['ai_校对_terra', '识别_本机', '推荐模型'])
    config._write_json(config.SETTINGS_FILE, _initial_text)
    config.migrate()
    _styles = config.load()['text_styles']
    _base = {'font_size': 19, 'line_height': 1.4, 'gap': 6, 'width': 480, 'font_family': 'kai'}
    check('全部内容区首次采用这台电脑当前的字幕设置，而非写死默认字号',
          set(_styles) == set(config.TEXT_AREAS) and all(v == _base for v in _styles.values()), _styles)
    config.update({'text_styles': {'summary': {'font_size': 22}}})
    _text_now = config.load()
    check('单独改课程重点字号，其他分区、行距、字幕和服务设置都保留',
          _text_now['text_styles']['summary'] == dict(_base, font_size=22)
          and all(v == _base for k, v in _text_now['text_styles'].items() if k != 'summary')
          and _text_now['font_size'] == 19 and _text_now['providers'] == _initial_text['providers'])
    config.update({'font_size': 20})
    check('重启和字幕字号再变化不会覆盖已经初始化的分区设置',
          config.migrate() == [] and config.load()['text_styles']['summary']['font_size'] == 22
          and config.load()['text_styles']['book_note']['font_size'] == 19)
finally:
    config._write_json(config.SETTINGS_FILE, _original_text_settings)
api.call('settings', {'settings': {'translate': 'deepseek', 'chat': 'deepseek', 'providers': {'openai': {'key': None}}}})
tr, _n = config.recommended_tasks(dict(config.load(), ai_tasks=EMPTY_TASKS))
check('推荐模型：没填 OpenAI、用的是 DeepSeek 时不改', not tr['translate']['model'] and not tr['terms']['model'], tr['translate'])

# 官方登录成功后，原来用旧登录、或用着没设置好的服务的工作都换过去，再按推荐补上模型
tasks_t = copy.deepcopy(EMPTY_TASKS)
tasks_t['review'] = {'provider': 'codex', 'model': '', 'effort': ''}
tasks_t['summary'] = {'provider': 'claude', 'model': 'claude-opus-5-5', 'effort': ''}  # Claude 没填 Key
api.call('settings', {'settings': {'chat': 'codex', 'correct': 'deepseek', 'translate': 'deepseek', 'ai_tasks': tasks_t,
                                   'providers': {'chatgpt': {'chat_model': ''}, 'codex': {'chat_model': 'gpt-6.1-sol'},
                                                 'deepseek': {'key': 'sk-keep-1234567890'}}}})
n_sw = api._switch_to_chatgpt()
s_sw = config.load()
tw = s_sw['ai_tasks']
check('官方登录后：用旧登录、没设置好的服务的工作换成官方登录，模型带过去', n_sw == 3 and s_sw['chat'] == 'chatgpt'
      and s_sw['correct'] == 'deepseek' and tw['review']['provider'] == 'chatgpt'
      and tw['summary'] == {'provider': 'chatgpt', 'model': '', 'effort': ''}
      and s_sw['providers']['chatgpt']['chat_model'] == 'gpt-6.1-sol', (n_sw, tw['summary']))
check('官方登录后：按推荐补上 Terra（填了 Key 的 DeepSeek 不换）', tw['terms']['model'] == tw['chat']['model'] == 'gpt-6.1-terra'
      and not tw['correct']['model'] and not tw['translate']['model'], tw)
api.call('settings', {'settings': {'providers': {'deepseek': {'key': None}}}})
api.call('settings', {'settings': {'chat': 'codex', 'vision': 'codex', 'translate': 'deepseek', 'correct': 'deepseek',
                                   'ai_tasks': {k: {'provider': '', 'model': '', 'effort': ''} for k in s_t['ai_tasks']}}})
api.call('settings', {'settings': {'translate': 'claude'}})
tt = run_steps(mp4, ['translate'], any_lang=True, translate_all=True)
check('Claude 没填密钥时提示', tt['status'] == 'failed' and '还没有填写Claude的 API Key' in stage(tt, 'translate').get('error', ''), tt)

# 缓存清理
from core import cache  # noqa: E402
import os  # noqa: E402,F811
(config.CACHE_DIR / 'audio').mkdir(parents=True, exist_ok=True)
old_wav = config.CACHE_DIR / 'audio' / 'old.wav'
old_wav.write_bytes(b'0' * 1000)
os.utime(old_wav, (time.time() - 5 * 86400, time.time() - 5 * 86400))
chunks_old = config.CACHE_DIR / 'chunks-x'
chunks_old.mkdir(exist_ok=True)
os.utime(chunks_old, (time.time() - 7200, time.time() - 7200))
chunks_fresh = config.CACHE_DIR / 'chunks-fresh'
chunks_fresh.mkdir(exist_ok=True)
fresh_part = config.CACHE_DIR / 'audio' / 'working.part.wav'
fresh_part.write_bytes(b'0' * 100)
(config.CACHE_DIR / 'play').mkdir(parents=True, exist_ok=True)
old_play, new_play = config.CACHE_DIR / 'play' / 'old.mp4', config.CACHE_DIR / 'play' / 'new.mp4'
old_play.write_bytes(b'0' * 1000)
new_play.write_bytes(b'0' * 1000)
os.utime(old_play, (time.time() - 40 * 86400, time.time() - 40 * 86400))
cache.cleanup()
check('自动清理 3 天前的音频和超过 1 小时的残留片段（并发中的新临时文件不误删）',
      not old_wav.exists() and not chunks_old.exists() and chunks_fresh.exists() and fresh_part.exists())
check('转换后的视频 30 天没打开过就删，最近用过的留着', not old_play.exists() and new_play.exists())
check('清空缓存', api.call('cache_clear', {})['cache'] == 0)

# 设置导出 / 导入
api.call('settings', {'settings': {'providers': {'deepseek': {'key': 'sk-export-test-123456'}}, 'theme': 'purple'}})
api.call('teacher_save', {'teacher': {'name': '导出测试老师', 'terms': '峰级'}})
exp = api.call('export_settings', {'dest': str(TMP / 'exp.json'), 'keys': True})
data = json.loads(Path(exp['path']).read_text(encoding='utf-8'))
check('导出设置（含密钥和老师）', data['settings']['providers']['deepseek']['key'] == 'sk-export-test-123456' and data['teachers'][0]['name'] == '导出测试老师')
exp2 = api.call('export_settings', {'dest': str(TMP / 'exp2.json'), 'keys': False})
check('导出时可以不带密钥', json.loads(Path(exp2['path']).read_text(encoding='utf-8'))['settings']['providers']['deepseek']['key'] == '')
config.save(config._merge(config.DEFAULTS, {}))           # 模拟新电脑
for t_ in config.load_teachers():
    config.delete_teacher(t_['id'])
imp = api.call('import_settings', {'path': str(TMP / 'exp.json')})
s_ = config.load()
check('导入设置', imp['imported'] and s_['providers']['deepseek']['key'] == 'sk-export-test-123456' and s_['theme'] == 'purple' and config.load_teachers()[0]['name'] == '导出测试老师')
api.call('import_settings', {'path': str(TMP / 'exp2.json')})
check('导入不带密钥的文件时保留已有密钥', config.load()['providers']['deepseek']['key'] == 'sk-export-test-123456')
(TMP / 'bad.json').write_text('{"a": 1}', encoding='utf-8')
check('拒绝不是猛人学习的文件', '不是猛人学习导出的设置文件' in api.call('import_settings', {'path': str(TMP / 'bad.json')})['error'])

# 解压即用：软件文件夹里附带的设置，第一次启动时自动导入
from core import portable  # noqa: E402
bundle = TMP / '软件文件夹'
bundle.mkdir()
shutil.copy(TMP / 'exp.json', bundle / '猛人学习设置.json')
check('这台电脑已有设置时不自动导入', portable.import_bundled(api, bundle) is None and (bundle / '猛人学习设置.json').exists())
config.SETTINGS_FILE.unlink()
for t_ in config.load_teachers():
    config.delete_teacher(t_['id'])
rb = portable.import_bundled(api, bundle)
check('新电脑第一次启动：自动导入附带的设置', rb and rb['imported'] and config.load()['providers']['deepseek']['key'] == 'sk-export-test-123456'
      and config.load_teachers()[0]['name'] == '导出测试老师', rb)
check('导入后设置文件改名，提醒删除', not (bundle / '猛人学习设置.json').exists() and (bundle / '猛人学习设置（已导入，可删除）.json').exists())

# AI 校对：改动和存疑通过任务推给界面（1.6.1 曾因为变量写错，一校对就报错）
orig_check, orig_complete2 = llm.check, llm.complete
llm.check = lambda *a, **k: None
llm.complete = lambda s_, n_, msgs, **k: json.dumps({'改动': {'0': '甲改好了'}, '存疑': {'1': '听不清'}})
cdoc = MEDIA / '校对测试.mp4'
shutil.copy(MEDIA / '演示视频.mp4', cdoc)
docs.save(str(cdoc), dict(docs.new(str(cdoc), {'duration': 40}), segments=[{'start': 1.0, 'end': 2.0, 'text': '甲', 'tr': ''}, {'start': 2.0, 'end': 3.0, 'text': '乙', 'tr': ''}]))
cj = run_steps(cdoc, ['correct'], allow_no_teacher=True)
cd = docs.load(str(cdoc))
check('AI 校对任务正常完成，改动和存疑写进字幕文件', cj['status'] == 'completed' and cd['segments'][0]['text'] == '甲改好了'
      and cd['doubts'] == [{'t': 2.0, 'reason': '听不清', 'text': '乙'}] and cd['corrected'] and stage(cj, 'correct')['result'] == {'fixed': 1, 'doubts': 1}, (cj, cd))
llm.check, llm.complete = orig_check, orig_complete2

# 豆包流式识别：边发边收，并报告发送进度
import gzip, queue, struct, wave  # noqa: E402,E401
import websocket  # noqa: E402
from core import tasks  # noqa: E402


class FakeWS:
    def __init__(self):
        self.q, self.n = queue.Queue(), 0

    def send_binary(self, b):
        self.q.put(b[1] & 0x0F)

    def recv(self):
        last = bool(self.q.get(timeout=10) & 0x2)
        self.n += 1
        data = {'result': {'text': '你好世界。', 'utterances': [{'start_time': 0, 'end_time': 1000, 'text': '你好世界。'}]}} if last else {}
        body = gzip.compress(json.dumps(data).encode())
        return bytes([0x11, (0x9 << 4) | (0x3 if last else 0x1), 0x11, 0]) + struct.pack('>i', -self.n if last else self.n) + struct.pack('>I', len(body)) + body

    def close(self):
        pass


wav12 = TMP / 'stream.wav'
with wave.open(str(wav12), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(b'\0\0' * 16000 * 12)
orig_conn = websocket.create_connection
websocket.create_connection = lambda *a, **k: FakeWS()
ss = config.load()
ss['providers']['doubao'].update(model='stream2', key='test-key', stream_speed=20)
seen_p = []
t0 = time.time()
st = asr.doubao_stream(ss, wav12, 0, 12, 'zh', threading.Event(), '', seen_p.append)
websocket.create_connection = orig_conn
check('流式识别拿到最终结果', st[0].startswith('你好世界') and st[1][0]['end'] == 1.0, st)
check('流式识别报告发送进度，最后到 100%', seen_p and seen_p[-1] == 1.0 and len(seen_p) == 60, (len(seen_p), seen_p[-1:]))
check('流式识别 20 倍速：12 秒音频不到 2 秒发完', time.time() - t0 < 2, time.time() - t0)

# 流式识别中途收到服务端 55 开头的错误：只重发出错的那一段（2026-10-15，实测发到 92% 时出过 55000000 remote or network error）
conns = []


class FlakyWS(FakeWS):
    def __init__(self, err):
        super().__init__()
        self.err = err
        conns.append(self)

    def recv(self):
        if self.err and self.n == 3:  # 发到一半出错
            self.n += 1
            body = gzip.compress(self.err[1].encode())
            return bytes([0x11, 0xF0, 0x11, 0]) + struct.pack('>II', self.err[0], len(body)) + body
        return super().recv()


HICCUP = (55000000, '{"error":"kiteX processing ... remote or network error[remote]: error_code=1204"}')
plan_ws = []
websocket.create_connection = lambda *a, **k: FlakyWS(plan_ws.pop(0) if plan_ws else None)
orig_wait = asr._retry_wait
asr._retry_wait = lambda *a, **k: 0.01
plan_ws[:] = [HICCUP]
a1 = asr.doubao_stream(ss, wav12, 0, 6, 'zh', threading.Event())
n1 = len(conns)
a2 = asr.doubao_stream(ss, wav12, 6, 12, 'zh', threading.Event())
check('流式识别：一段中途出 55 错误，只重发这一段（连了 2 次），下一段照常只连 1 次',
      a1[0].startswith('你好世界') and a2[0].startswith('你好世界') and n1 == 2 and len(conns) == 3, (n1, len(conns)))
conns.clear()
plan_ws[:] = [(55000001, 'account balance insufficient')]
try:
    asr.doubao_stream(ss, wav12, 0, 6, 'zh', threading.Event()); e_ = None
except asr.AsrError as e:
    e_ = e
check('流式识别：55 错误里说的是额度用完，马上停、不重发', isinstance(e_, asr.QuotaError) and len(conns) == 1
      and tasks.classify(e_)[:2] == ('quota', False), (e_, len(conns)))
conns.clear()
plan_ws[:] = [HICCUP] * (asr.RETRIES + 1)
try:
    asr.doubao_stream(ss, wav12, 0, 6, 'zh', threading.Event()); e_ = None
except asr.AsrError as e:
    e_ = e
check('流式识别：一直出 55 错误，重发几次后放弃，报成可以重试的错误', e_ is not None and len(conns) == asr.RETRIES + 1
      and '55000000' in str(e_) and tasks.classify(e_)[:2] == ('overloaded', True), (e_, len(conns)))
conns.clear()
plan_ws[:] = [(45000001, 'invalid audio format')]
try:
    asr.doubao_stream(ss, wav12, 0, 6, 'zh', threading.Event()); e_ = None
except asr.AsrError as e:
    e_ = e
check('流式识别：别的错误（45 开头）不重发', e_ is not None and len(conns) == 1 and not isinstance(e_, asr.QuotaError), (e_, len(conns)))
asr._retry_wait = orig_wait
websocket.create_connection = orig_conn

# ChatGPT 回答到一半在数据流里报的错：太忙可以重试，用量限额马上停
busy = llm._codex_error({'type': 'response.failed', 'response': {'error': {'code': 'server_is_overloaded',
                         'message': 'Our servers are currently overloaded. Please try again later.'}}})
limit = llm._codex_error({'type': 'error', 'error': {'type': 'usage_limit_reached', 'message': 'The usage limit has been reached'}})
check('ChatGPT 数据流里的「太忙」：可以重试', str(busy).startswith('ChatGPT 出错') and tasks.classify(busy)[:2] == ('overloaded', True), busy)
check('ChatGPT 数据流里的用量限额：认成额度不足，不重试', str(limit).startswith('ChatGPT 额度不足') and tasks.classify(limit)[:2] == ('quota', False), limit)

# 豆包：只留四种模型，几个账号 × 每种模型按顺序自动换（2026-10-14；1.0 标准版 2026-10-15 加回）
check('豆包只留四种模型，顺序是流式 2.0 → 极速版 1.0 → 录音文件 1.0 → 录音文件 2.0',
      list(asr.DOUBAO_MODELS) == ['stream2', 'flash', 'std1', 'std2'] and asr.DOUBAO_ORDER == ('stream2', 'flash', 'std1', 'std2')
      and asr.DOUBAO_MODELS['std1']['resource'] == 'volc.bigasr.auc' and asr.DOUBAO_MODELS['std1']['kind'] == 'task')
dp = {'key': 'main-key-123456', 'name': '', 'more_keys': [{'id': 'b1', 'name': '小号', 'key': 'second-key-123456'},
                                                          {'id': 'b2', 'name': '', 'key': ''}], 'spent': {'main|stream2': '2026-10-14'}}
check('账号：主账号叫「账号 1」，没填密钥的备用账号不算', [(a['id'], a['name']) for a in asr.doubao_accounts(dp)] == [('main', '账号 1'), ('b1', '小号')])
check('顺序：每种模型先把所有账号用完再换下一种，跳过用完的',
      [(a['id'], m) for a, m in asr.doubao_plan(dp)] == [('b1', 'stream2'), ('main', 'flash'), ('b1', 'flash'), ('main', 'std1'), ('b1', 'std1'), ('main', 'std2'), ('b1', 'std2')])
check('用户选定一种模型：只用这一种（账号照样换），不换别的模型；旧设置里的 model 字段不算选定',
      [(a['id'], m) for a, m in asr.doubao_plan(dict(dp, pick='std1'))] == [('main', 'std1'), ('b1', 'std1')]
      and [(a['id'], m) for a, m in asr.doubao_plan(dict(dp, pick='stream2'))] == [('b1', 'stream2')]
      and len(asr.doubao_plan(dict(dp, model='stream2'))) == 7 and len(asr.doubao_plan(dict(dp, pick='nosuch'))) == 7)
try:
    asr.recognise('x.mp4', 10, 'doubao', 'zh', {'providers': {'doubao': dict(dp, pick='stream2', more_keys=[])}}, None, lambda *a, **k: None, lambda c: None)
    e_ = ''
except asr.QuotaError as e:
    e_ = str(e)
check('用户选定一个账号：只用这个账号（模型照样按顺序换）；账号删了就当自动',
      [(a['id'], m) for a, m in asr.doubao_plan(dict(dp, pick_account='b1'))] == [('b1', 'stream2'), ('b1', 'flash'), ('b1', 'std1'), ('b1', 'std2')]
      and [(a['id'], m) for a, m in asr.doubao_plan(dict(dp, pick_account='main', pick='flash'))] == [('main', 'flash')]
      and len(asr.doubao_plan(dict(dp, pick_account='gone'))) == 7)
check('账号可以用名字、第几个、id 来指定', asr.doubao_account_id(dp, '小号') == 'b1' and asr.doubao_account_id(dp, '2') == 'b1'
      and asr.doubao_account_id(dp, '1') == 'main' and asr.doubao_account_id(dp, 'auto') == '' and asr.doubao_account_id(dp, '没有这个') is None)
try:
    asr.recognise('x.mp4', 10, 'doubao', 'zh', {'providers': {'doubao': dict(dp, pick_account='main', pick='stream2')}}, None, lambda *a, **k: None, lambda c: None)
    e2_ = ''
except asr.QuotaError as e:
    e2_ = str(e)
check('选定的账号用完了：直接报错，写明是哪个账号，不换别的账号', '账号 1' in e2_ and '换一个账号' in e2_, e2_)
check('选定的模型在所有账号上都用完了：直接报错，写明是哪一种，不换别的', '流式识别 2.0' in e_ and '换一种模型' in e_, e_)
try:
    asr.check_ready({'providers': {'doubao': {'more_keys': [{'id': 'x', 'key': 'k'}]}}}, 'doubao'); e_ = ''
except asr.AsrError as e:
    e_ = str(e)
check('只填了备用账号也能识别', e_ == '', e_)

# 换账号 / 模型：额度用完记下来、换下一个、前面收到的字幕作废；没开通跳过
config.update({'providers': {'doubao': {'key': 'main-key-123456', 'more_keys': [{'id': 'b1', 'name': '小号', 'key': 'second-key-123456'}], 'spent': {}}}})
orig_once = asr._recognise_once
tried, got, prog = [], [], []


def fake_once(path, duration, provider, lang, s, cancel, progress, on_cues, teacher=None, title=''):
    d = s['providers']['doubao']
    tried.append((d['key'][:4], d['model']))
    on_cues([{'start': 0, 'end': 1, 'text': '半截'}])
    if (d['key'][:4], d['model']) == ('main', 'stream2'):
        raise asr.QuotaError('豆包额度不足或账户欠费：quota exceeded')
    if (d['key'][:4], d['model']) == ('seco', 'stream2'):
        raise asr.AuthError('豆包鉴权失败：没开通')
    return [{'start': 0, 'end': 1, 'text': '好了'}]


asr._recognise_once = fake_once
ss = config.load()
cues = asr.recognise('x.mp4', 10, 'doubao', 'zh', ss, threading.Event(), lambda f, m, extra=None: prog.append((m, extra)), got.append)
check('额度用完和没开通的都换下一个：主账号流式 → 小号流式 → 主账号极速版',
      tried == [('main', 'stream2'), ('seco', 'stream2'), ('main', 'flash')] and cues[0]['text'] == '好了', tried)
check('换之前通知前面收到的字幕作废', got.count(None) == 2 and got[-1][0]['text'] == '半截', got)
check('识别完告诉调用方用的是哪个、中途换过什么', prog[-1][1] == {'used': '账号 1 · 极速版 1.0', 'notes': ['账号 1 · 流式识别 2.0 的额度用完了', '小号 · 流式识别 2.0 用不了（没开通这种模型，或密钥不对）']}, prog[-1])
check('换的时候进度里说清楚', any('换成 小号 · 流式识别 2.0 重新识别' in (m or '') for m, _ in prog), prog)
spent = config.load()['providers']['doubao']['spent']
check('额度用完的记进设置（没开通的不记）', list(spent) == ['main|stream2'], spent)
tried.clear()
asr.recognise('x.mp4', 10, 'doubao', 'zh', config.load(), threading.Event(), lambda *a: None, lambda c: None)
check('下次直接跳过用完的', tried[0] == ('seco', 'stream2'), tried)

asr._recognise_once = lambda *a, **k: (_ for _ in ()).throw(asr.QuotaError('豆包额度不足或账户欠费：x'))
try:
    asr.recognise('x.mp4', 10, 'doubao', 'zh', config.load(), threading.Event(), lambda *a: None, lambda c: None); e_ = ''
except asr.QuotaError as e:
    e_ = str(e)
check('全都用完：报额度不足，说清楚怎么重新启用', e_.startswith('豆包额度不足') and '重新启用' in e_, e_)
from core import tasks  # noqa: E402
check('全都用完的错误归为额度问题，不自动重试', tasks.classify(asr.QuotaError(e_))[:2] == ('quota', False))
try:
    asr.recognise('x.mp4', 10, 'doubao', 'zh', config.load(), threading.Event(), lambda *a: None, lambda c: None); e_ = ''
except asr.QuotaError as e:
    e_ = str(e)
check('都标记成用完以后，不再去试', '都标记成用完了' in e_, e_)
asr._recognise_once = orig_once

# 设置：备用账号的密钥打码、保存时不冲掉、换了密钥清掉「用完了」
pub = config.public(config.load())['providers']['doubao']
check('给界面看的备用账号密钥只显示后四位', pub['more_keys'][0]['key'] == '••••3456' and pub['has_key'], pub['more_keys'])
config.update({'providers': {'doubao': {'more_keys': [{'id': 'b1', 'name': '小号改名', 'key': '••••3456'}, {'name': '新号', 'key': 'third-key-123456'}]}}})
mk = config.load()['providers']['doubao']['more_keys']
check('密钥是掩码表示不改；新加的账号自动给一个编号', mk[0] == {'id': 'b1', 'name': '小号改名', 'key': 'second-key-123456'}
      and mk[1]['name'] == '新号' and mk[1]['key'] == 'third-key-123456' and mk[1]['id'], mk)
check('只改名字不清「用完了」', 'main|stream2' in config.load()['providers']['doubao']['spent'])
config.update({'providers': {'doubao': {'spent': {'main|stream2': '2026-10-14', 'b1|flash': '2026-10-14'}}}})
config.update({'providers': {'doubao': {'more_keys': [{'id': 'b1', 'name': '小号', 'key': 'changed-key-123456'}]}}})
check('换了密钥（等于换了账号）、删掉的账号：以前的「用完了」作废', config.load()['providers']['doubao']['spent'] == {'main|stream2': '2026-10-14'}
      and len(config.load()['providers']['doubao']['more_keys']) == 1, config.load()['providers']['doubao'])
config.update({'providers': {'doubao': {'key': 'new-main-key-123456'}}})
check('主账号换了密钥，它的「用完了」也作废', config.load()['providers']['doubao']['spent'] == {})
exp3 = api.call('export_settings', {'dest': str(TMP / 'exp3.json'), 'keys': False})
d3 = json.loads(Path(exp3['path']).read_text(encoding='utf-8'))['settings']['providers']['doubao']
check('导出设置（不含密钥）：备用账号的密钥也清掉', d3['more_keys'][0]['key'] == '' and d3['key'] == '' and 'tos_sk' not in d3, d3)
api.call('import_settings', {'path': exp3['path']})
check('导入不含密钥的设置：保留这台电脑上的备用账号密钥', config.load()['providers']['doubao']['more_keys'][0]['key'] == 'changed-key-123456')

# 录音文件 2.0：直接发 base64 音频，不用对象存储；403 但说的是额度时算额度用完
import requests as _rq  # noqa: E402
sent_body, calls_, res_ids = {}, [], []


class FakeResp:
    def __init__(self, status, code, msg='', data=None):
        self.status_code, self.headers, self._d, self.text = status, {'X-Api-Status-Code': code, 'X-Api-Message': msg}, data or {}, msg

    def json(self):
        return self._d


def fake_post(url, json=None, headers=None, **k):
    calls_.append(url.rsplit('/', 1)[-1])
    res_ids.append((headers or {}).get('X-Api-Resource-Id'))
    if url.endswith('submit'):
        sent_body.update(json)
        return FakeResp(200, '20000000')
    if len(calls_) < 3:
        return FakeResp(200, '20000001')
    return FakeResp(200, '20000000', data={'result': {'text': '你好。', 'utterances': [{'start_time': 0, 'end_time': 900, 'text': '你好。'}]}})


orig_post, orig_sleep = _rq.post, time.sleep
_rq.post, asr.time.sleep = fake_post, lambda x: None
mp3 = TMP / 'std2.mp3'
mp3.write_bytes(b'ID3fake')
ts = asr.with_account(config.load(), {'key': 'k', 'app_id': '', 'access_token': ''}, 'std2')
txt, segs = asr.doubao_task(ts, mp3, 'zh', threading.Event())
check('录音文件 2.0：直接发音频（base64），提交后查询到结果', sent_body['audio'].get('data') and 'url' not in sent_body['audio']
      and calls_ == ['submit', 'query', 'query'] and txt == '你好。', (calls_, list(sent_body.get('audio', {}))))
_rq.post = lambda *a, **k: FakeResp(403, '45000000', 'resource quota exhausted')
try:
    asr.doubao_task(ts, mp3, 'zh', threading.Event()); e_ = None
except asr.AsrError as e:
    e_ = e
check('403 但说的是额度用完：算额度用完（换下一个、记下来）', isinstance(e_, asr.QuotaError), e_)
_rq.post = lambda *a, **k: FakeResp(401, '45000000', 'invalid api key')
try:
    asr.doubao_task(ts, mp3, 'zh', threading.Event()); e_ = None
except asr.AsrError as e:
    e_ = e
check('401 密钥不对：算鉴权失败', isinstance(e_, asr.AuthError) and '录音文件识别 2.0' in str(e_), e_)
calls_.clear()
_rq.post = fake_post
ts1 = asr.with_account(config.load(), {'key': 'k', 'app_id': '', 'access_token': ''}, 'std1')
txt1, _ = asr.doubao_task(ts1, mp3, 'zh', threading.Event())
check('录音文件 1.0 标准版：同样的提交 + 查询，用 1.0 的资源编号', txt1 == '你好。' and calls_ == ['submit', 'query', 'query']
      and res_ids[-1] == 'volc.bigasr.auc', (calls_, res_ids[-1:]))
_rq.post, asr.time.sleep = orig_post, orig_sleep
mp3.unlink()

# 选择文件对话框的筛选写法：pywebview 只认「文字和空格 (*.扩展名;…)」，说明里有「/」等符号会直接报错、打不开对话框
# （2026-10-15 关联术语表文件时出过「Markdown / 文本 (*.md;*.txt) is not a valid file filter」）
import ast, re  # noqa: E402,E401
from webview.util import parse_file_type  # noqa: E402
bad = []
_dlg_files = [ROOT / 'app' / 'bridge.py'] + sorted((ROOT / 'app' / 'api').glob('*.py'))
for _df in _dlg_files:
    for node in ast.walk(ast.parse(_df.read_text(encoding='utf-8'))):
        if isinstance(node, ast.Constant) and isinstance(node.value, str) and re.search(r'\(\*\.[^)]*\)$', node.value):
            try:
                parse_file_type(node.value)
            except ValueError:
                bad.append(node.value)
check('选择文件对话框的筛选写法都是对的', not bad, bad)

# 老师工作台（core/mentor.py）：导入蒸馏好的老师文件夹，按老师画像对话，收藏到 Obsidian
from core import jobs, llm as _llm, mentor  # noqa: E402
KB = TMP / 'kb'
(KB / '.obsidian').mkdir(parents=True)
(KB / '03、收集箱').mkdir()
(KB / '03、收集箱' / '演示课.md').write_text(f'---\n视频文件: "{(MEDIA / "演示视频.mp4").as_posix()}"\n人工校对: false\n---\n\n# 演示课\n', encoding='utf-8')
TEACHER = KB / '04、外部知识转化库' / '测试老师'
TEACHER.mkdir(parents=True)
(TEACHER / '01、观点库（逐节提取）.md').write_text(
    '# 测试老师：观点库\n\n## 来源\n\n| 编号 | 课程 | 笔记 |\n| --- | --- | --- |\n| S01 | 演示课 | [[演示课]] |\n| S02 | 不存在的课 | [[没有这篇笔记]] |\n\n'
    '### 观点\n\n| 编号 | 观点 | 条件 / 边界 | 出处 | 类型 |\n| --- | --- | --- | --- | --- |\n'
    '| S01-01 | 峰级的入门很重要，要先学会画峰级线。 | — | S01 00:02–00:04 | 观点 |\n'
    '| S01-02 | 止损要设在结构外面。 | 只适用于日内 | S01 00:06 | 方法 |\n\n'
    '### 老师自述\n\n| 编号 | 内容 | 出处 |\n| --- | --- | --- |\n| S01-A1 | 自己偏做日内。 | S01 00:00 |\n', encoding='utf-8')
(TEACHER / '03、老师画像（对话用）.md').write_text('# 测试老师画像\n\n## 一、规则\n出处写成 ［S01 00:02］。\n', encoding='utf-8')
mt = mentor.add(str(TEACHER))
check('老师工作台：导入老师文件夹，按来源表找到课程笔记里的视频（找不到的标出来）', mt['name'] == '测试老师'
      and [(s['sid'], s['found']) for s in mt['sources']] == [('S01', True), ('S02', False)], mt['sources'])
try:
    mentor.add(str(TEACHER))
    check('同一位老师不能重复导入', False)
except mentor.MentorError:
    check('同一位老师不能重复导入', True)
ov = mentor.overview(mt['id'])
check('读出观点库每一条（编号、出处时间），老师自述也算', ov['atoms']['S01-01']['t'] == 2 and ov['atoms']['S01-02']['src'] == 'S01 00:06'
      and 'S01-A1' in ov['atoms'], ov['atoms'])
msgs, used = mentor.build_messages(mentor.get(mt['id']), [], '峰级线怎么画')
sysmsg = msgs[0]['content']
check('交给 AI 的资料：老师画像 + 观点库 + 相关的课程原文 + 出处规则', '# 测试老师画像' in sysmsg and '[S01-01]' in sysmsg
      and '# 和这个问题相关的课程原文' in sysmsg and '只能引用上面给出的编号和时间' in sysmsg and msgs[-1]['content'] == '峰级线怎么画'
      and used['atoms'] == 3, used)
check('挑相关的：字词重合多的排前面', mentor.rank('止损设在哪', [{'t': '峰级线的画法'}, {'t': '止损要设在结构外面'}], lambda x: x['t'], 1)[0]['t'] == '止损要设在结构外面')
check('出处那一秒前后的原话（鼠标停在出处上显示）', mentor.quote(mt['id'], 'S01', 2)['text'].startswith('[00:'))
_old_stream, _old_check = _llm.stream, _llm.check
_llm.stream = lambda s, n, m, cancel=None, json_mode=False: iter(['峰级线要先找高低点', '［S01 00:02］。'])
_llm.check = lambda *a, **k: None
c = api.call('mentor_chat', {'id': mt['id']})['chat']
r = api.call('mentor_ask', {'id': mt['id'], 'cid': c['id'], 'question': '峰级线怎么画？'})
for _ in range(100):
    j = jobs.get(r['job'])
    if j.status != 'running':
        break
    time.sleep(0.05)
_llm.stream, _llm.check = _old_stream, _old_check
c = mentor.load_chat(mt['id'], c['id'])
check('提问：问答都存进对话记录，第一句问题当标题，记下用的模型', r['ok'] and [m['role'] for m in c['messages']] == ['user', 'assistant']
      and c['messages'][1]['content'] == '峰级线要先找高低点［S01 00:02］。' and c['title'] == '峰级线怎么画？' and c['messages'][1].get('model'), c)
check('搜索对话：按内容也能找到', [x['id'] for x in mentor.search(mt['id'], '高低点')] == [c['id']] and mentor.search(mt['id'], '没有这句') == [])
sv = api.call('mentor_save', {'id': mt['id'], 'cid': c['id'], 'index': 1})
fav = (TEACHER / '对话精选.md').read_text(encoding='utf-8')
check('收藏：问答追加到老师文件夹的「对话精选.md」，标记已收藏', sv['ok'] and '峰级线怎么画？' in fav and '峰级线要先找高低点' in fav
      and sv['chat']['messages'][1].get('saved'), fav[:200])
api.call('mentor_save', {'id': mt['id'], 'cid': c['id'], 'index': 1})
check('再收藏前先备份原来的对话精选（最多留 30 份）', len(list((config.DATA_DIR / 'backups' / '对话精选').glob('测试老师-*.md'))) == 1
      and (TEACHER / '对话精选.md').read_text(encoding='utf-8').count('**问：**') == 2)
check('只能收藏老师的回答', not api.call('mentor_save', {'id': mt['id'], 'cid': c['id'], 'index': 0})['ok'])
c = mentor.append(mt['id'], c['id'], {'role': 'user', 'content': '第二问'}, {'role': 'assistant', 'content': '第二答'},
                  {'role': 'user', 'content': '第三问'}, {'role': 'assistant', 'content': '第三答'})
sa = api.call('mentor_save_all', {'id': mt['id'], 'cid': c['id']})
fav = (TEACHER / '对话精选.md').read_text(encoding='utf-8')
check('一键收藏整个对话：没收藏的一次写进去，已经收藏的不重复', sa['ok'] and sa['count'] == 2 and fav.count('**问：**') == 4
      and fav.index('第二问') < fav.index('第三问') and all(x.get('saved') for x in sa['chat']['messages'] if x['role'] == 'assistant'), (sa, fav[-300:]))
check('一键收藏：都收藏过了就什么都不写', api.call('mentor_save_all', {'id': mt['id'], 'cid': c['id']})['count'] == 0
      and (TEACHER / '对话精选.md').read_text(encoding='utf-8').count('**问：**') == 4)
fv = api.call('mentor_favorites', {'id': mt['id']})
check('打开对话精选：给出在 Obsidian 里打开的链接', fv['exists'] and fv['uri'].startswith('obsidian://open?vault=kb&file=')
      and '%E5%AF%B9%E8%AF%9D%E7%B2%BE%E9%80%89.md' in fv['uri'], fv)
(KB / '03、收集箱' / '深层' / '更深').mkdir(parents=True)
(KB / '03、收集箱' / '深层' / '更深' / '另一课.md').write_text('# x\n', encoding='utf-8')
_walks = []
_old_walk = mentor.os.walk
mentor.os.walk = lambda top, *a, **k: (_walks.append(top), _old_walk(top, *a, **k))[1]
found = mentor._find_notes(str(KB), ['演示课', '另一课', '没有这篇'])
mentor.os.walk = _old_walk
check('导入老师更快：整个库只翻一遍，一次找齐几篇笔记', set(found) == {'演示课', '另一课'} and len(_walks) == 1, (found, _walks))
api.call('mentor_chat_rename', {'id': mt['id'], 'cid': c['id'], 'title': '画线'})
check('对话改名', mentor.list_chats(mt['id'])[0]['title'] == '画线')
api.call('mentor_chat_delete', {'id': mt['id'], 'cid': c['id']})
check('删除对话', mentor.list_chats(mt['id']) == [])
api.call('mentor_remove', {'id': mt['id']})
check('移除老师：软件里的记录删掉，Obsidian 里的文件不动', api.call('mentor_list', {})['mentors'] == []
      and (TEACHER / '01、观点库（逐节提取）.md').is_file() and (TEACHER / '对话精选.md').is_file())

# 老师蒸馏（core/distill.py）：从媒体库的课自动生成观点库、课程蒸馏、老师画像（假 AI）
from core import distill, fake_ai, library, workflow  # noqa: E402
config.update({'obsidian': dict(config.load().get('obsidian') or {}, vault=str(KB))})
DS = TMP / 'distill-media'
DS.mkdir()
for n in ('第一课', '第二课'):
    shutil.copy(ROOT / 'test-media' / '演示视频.mp4', DS / f'{n}.mp4')
    d_ = docs.load(str(MEDIA / '演示视频.mp4'))
    d_['title'] = n
    docs.save(str(DS / f'{n}.mp4'), d_)
library.add_folder(str(DS))
check('蒸馏：测试用的课在媒体库里', workflow.allowed(str(DS / '第一课.mp4')))
try:
    distill.create('蒸馏老师', [str(MEDIA / '旧格式.avi')])
    e_ = ''
except distill.DistillError as e:
    e_ = str(e)
check('蒸馏：没有字幕的课不能选', '还没有字幕' in e_ or '不在媒体库' in e_, e_)
_old_stream, _old_check = _llm.stream, _llm.check
_llm.stream, _llm.check = fake_ai.stream, (lambda *a, **k: None)
dm = api.call('distill_create', {'name': '蒸馏老师', 'paths': [str(DS / '第一课.mp4')]})['mentor']
DT = KB / '04、外部知识转化库' / '01、老师分身蒸馏资料' / '蒸馏老师'
check('蒸馏：新建老师只记下用哪些课，结果写到「04、外部知识转化库/01、老师分身蒸馏资料/老师名」', dm['folder'] == str(DT) and dm.get('distilled')
      and [x['state'] for x in distill.status(dm['id'])['lessons']] == ['todo'])
res = distill.run(dm['id'], jobs.Job('distill'))
A = (DT / '01、观点库（逐节提取）.md').read_text(encoding='utf-8')
P = (DT / '03、老师画像（对话用）.md').read_text(encoding='utf-8')
D = (DT / '02、课程蒸馏.md').read_text(encoding='utf-8')
check('蒸馏：观点库和人间落叶的格式一样（程序编号、出处带课程编号、说得很满标 ⚠️、自述 A1、存疑）',
      '| S01 | 第一课 | （还没剪藏到 Obsidian：第一课.mp4） |' in A and '| S01-01 | 风险要先算好（假 AI）。 | — | S01 00:02–00:05 | 观点 |' in A
      and '| S01-02 | 「截断亏损」。 | 未讲明 | S01 00:10 | 方法 ⚠️ |' in A and '| S01-A1 | 我是假老师。 | S01 00:01 |' in A
      and '- 先算风险（S01-01）' in A and '- S01 00:08 假 AI 标的存疑' in A, A[:1500])
_rv = bool(docs.load(str(DS / '第一课.mp4')).get('reviewed'))
check('蒸馏：三份文件都注明来源有几节人工校对过，没校对的在观点库开头说明（蒸馏规范 V2.0 第四节）',
      all(f'来源人工校对: {int(_rv)}/1 节' in t for t in (A, P, D)) and (('还没人工校对' in A) != _rv), A[:700])
check('蒸馏：老师画像第一节是程序固定写的规则，后面是 AI 写的', '## 一、你的身份和规则（给 AI）' in P and '「**蒸馏老师**」的数字分身' in P
      and '1 节课（S01～S01' in P and P.index('## 一、') < P.index('## 二、他是谁'), P[:800])
check('蒸馏：课程蒸馏有说明和 AI 合并的正文', D.startswith('---\n老师: 蒸馏老师\n类型: 课程蒸馏') and '## 一、一句话' in D and '程序检查' not in D, D[:600])
check('蒸馏：做完能直接在老师工作台对话（没剪藏的课也能对上视频）', res['points'] == 2 and mentor.get(dm['id'])['distill_done']
      and [(s['sid'], s['found']) for s in mentor.get(dm['id'])['sources']] == [('S01', True)]
      and mentor.build_messages(mentor.get(dm['id']), [], '风险')[1]['atoms'] == 3, mentor.get(dm['id'])['sources'])
calls = []
_llm.stream = lambda s, n, m, cancel=None, json_mode=False: (calls.append(m[0]['content']), fake_ai.stream(s, n, m, cancel, json_mode))[1]
api.call('distill_add', {'id': dm['id'], 'paths': [str(DS / '第一课.mp4'), str(DS / '第二课.mp4')]})
st_ = distill.status(dm['id'])
check('蒸馏：加新课，已经在的不重复加，新课接着编号', [(x['sid'], x['state']) for x in st_['lessons']] == [('S01', 'done'), ('S02', 'todo')], st_['lessons'])
res = distill.run(dm['id'], jobs.Job('distill'))
check('蒸馏：更新时只提取新课，再重新合并、写画像', calls.count(distill.EXTRACT_SYSTEM) == 1 and distill.MERGE_SYSTEM in calls
      and distill.PERSONA_SYSTEM in calls and res['extracted'] == 1 and '| S02-01 |' in (DT / '01、观点库（逐节提取）.md').read_text(encoding='utf-8'), (res, len(calls)))
check('蒸馏：覆盖前把原来的三份文件备份', len(list((config.DATA_DIR / 'backups' / '蒸馏').glob('蒸馏老师-*'))) == 1)
calls.clear()
distill.run(dm['id'], jobs.Job('distill'))
check('蒸馏：什么都没变时再蒸馏，不再调用 AI（结果存着）', calls == [], len(calls))
(DT / '02、课程蒸馏.md').write_text(D + '\n我在 Obsidian 里加的话\n', encoding='utf-8')
r_ = api.call('distill_start', {'id': dm['id']})
check('蒸馏：在 Obsidian 里改过要覆盖的文件，先问用户', r_['ok'] and r_.get('conflict') == ['02、课程蒸馏.md'], r_)
d2 = docs.load(str(DS / '第二课.mp4'))
d2['segments'][0]['text'] = '改过的字幕'
docs.save(str(DS / '第二课.mp4'), d2)
check('蒸馏：字幕改过的课标「改过」，再蒸馏时重新提取', [x['state'] for x in distill.status(dm['id'])['lessons']] == ['done', 'changed'])
_old_limit, distill.MERGE_LIMIT, distill.GROUP_CHARS = distill.MERGE_LIMIT, 10, 10
calls.clear()
distill.run(dm['id'], jobs.Job('distill'))
distill.MERGE_LIMIT, distill.GROUP_CHARS = _old_limit, 60000
check('蒸馏：观点库太大（几十节的大课）先分组小结再合并', calls.count(distill.GROUP_SYSTEM) == 2 and calls.count(distill.EXTRACT_SYSTEM) == 1, calls)
check('蒸馏：查出 AI 写的、观点库里没有的编号', distill.bad_refs('见（S01-01、02、09）和 S02-A1、S07-03、2024 年', mentor.parse_atoms(A + '| S02-A1 | x | S02 00:01 |')) == ['S01-09', 'S07-03'])
check('蒸馏：出处时间超出课程长度的标「时间待核对」', distill._fix_src('S03', '99:00', 600) == ('S03 99:00（时间待核对）', False)
      and distill._fix_src('S03', 'S03 01:00-02:00', 600) == ('S03 01:00–02:00', True))
_llm.stream, _llm.check = _old_stream, _old_check
api.call('mentor_remove', {'id': dm['id']})
OLD = KB / '04、外部知识转化库' / '搬家老师'
shutil.copytree(TEACHER, OLD)
mv = mentor.add(str(OLD))
shutil.move(str(OLD), str(KB / '04、外部知识转化库' / '01、老师分身蒸馏资料' / '搬家老师'))
check('老师文件夹挪进「01、老师分身蒸馏资料」后，软件自己找到新位置、改好记录',
      mentor.get(mv['id'])['folder'] == str(KB / '04、外部知识转化库' / '01、老师分身蒸馏资料' / '搬家老师')
      and mentor.overview(mv['id'])['files']['atoms'].endswith('01、观点库（逐节提取）.md'), mentor.get(mv['id'])['folder'])
mentor.remove(mv['id'])

# 新老师的第一节课：找专用术语 → 填老师名字 → 建老师档案和 Obsidian 术语表、绑定文件夹（core/glossary.py create）
from core import glossary  # noqa: E402
L1 = str(DS / '第一课.mp4')
pl = glossary.plan(L1)
check('建术语表之前：告诉界面建在知识库哪里、能绑定哪个文件夹（默认加进媒体库的那个）',
      pl['folder'].endswith('02、规则体系\\02、课程专用规则') and pl['binds'][-1]['path'] == str(DS) and pl['binds'][-1]['top'], pl)
d_ = docs.load(L1)
check('没选老师时：命令行照旧不找新术语，界面上（建术语表）照样找',
      workflow.why_skip('terms', d_, workflow.Facts(config.load(), teacher=None)) is not None
      and workflow.why_skip('terms', d_, workflow.Facts(config.load(), opts={'new_glossary': True}, teacher=None), force=True) is None)
gc = api.call('glossary_create', {'name': '喜悦老师', 'bind': str(DS), 'title': '第一课',
                                  'terms': [{'term': '觉知', 't': 3, 'quote': '保持觉知'}], 'errors': [{'wrong': '绝知', 'right': '觉知', 't': 5, 'quote': '绝知'}]})
GF = KB / '02、规则体系' / '02、课程专用规则' / '喜悦老师课程术语表.md'
gtxt = GF.read_text(encoding='utf-8') if GF.is_file() else ''
gt = config.get_teacher(gc.get('teacher'))
check('建术语表：新老师档案关联知识库里新建的术语表（结构照峰级：怎么用 / 术语 / 识别错误对照 / 逐课补充），勾选的写进逐课补充',
      gc['ok'] and gc['created'] and gc['file_created'] and gc['file'] == str(GF) and '# 一、怎么用' in gtxt and '# 三、识别错误对照' in gtxt
      and '# 四、逐课补充（猛人学习）' in gtxt and '| 觉知 | 《第一课》' in gtxt and '| 绝知 | 觉知 |' in gtxt, (gc, gtxt[-600:]))
check('建术语表：软件读得出新术语表（觉知当热词，绝知 → 觉知 作校对参考），这个文件夹里的课以后都用这位老师',
      gt and '觉知' in gt['terms'] and '绝知 => 觉知' in gt['terms'] and library.folder_teacher(str(DS / '第二课.mp4')) == gc['teacher'], gt and gt['terms'])
gc2 = api.call('glossary_create', {'name': '喜悦老师', 'title': '第二课', 'terms': [{'term': '臣服', 't': 1, 'quote': '臣服'}], 'errors': []})
check('再填同一个老师名字：加进他原来的术语表，不另建', gc2['ok'] and not gc2['created'] and not gc2['file_created'] and gc2['teacher'] == gc['teacher']
      and '| 臣服 | 《第二课》' in GF.read_text(encoding='utf-8') and '| 觉知 |' in GF.read_text(encoding='utf-8'))

# 术语表去重（2026-10-28）：写之前看整份文件；打开对话框前再筛；「查看」报告重复在第几行；读的时候重复的只算一次
DT_TEXT = glossary.template('去重老师').replace('| 术语 | 含义 |\n| --- | --- |\n', '| 术语 | 含义 |\n| --- | --- |\n| 觉知 | 作者整理的 |\n') \
    .replace('| ASR常见识别 | 正确术语 | 说明 |\n| --- | --- | --- |\n', '| ASR常见识别 | 正确术语 | 说明 |\n| --- | --- | --- |\n| 绝知 | 觉知 | |\n') \
    .replace('| 直接替换的错写 | 正确术语 |\n| --- | --- |\n', '| 直接替换的错写 | 正确术语 |\n| --- | --- |\n| 绝知 | 觉知 |\n')
new_, nt_, ne_ = glossary.merge_markdown(DT_TEXT, [{'term': '觉知', 't': 1}, {'term': ' 新词 ', 't': 2}], [{'wrong': '绝知', 'right': '觉知'}, {'wrong': '新错', 'right': '新词'}], '第三课')
sec4_ = new_[new_.index('# 四、逐课补充（猛人学习）'):]
check('去重：作者整理在「二、术语」「识别错误对照」里的，不再重复加进逐课补充', nt_ == 1 and ne_ == 1 and '| 觉知 |' not in sec4_ and '| 绝知 |' not in sec4_
      and '| 新词 | 《第三课》' in sec4_ and '| 新错 | 新词 |' in sec4_, sec4_)
w_, h_, f_ = _llm.parse_terms('绝知 => 觉知\n绝知 =>! 觉知\n觉知, 觉知')
check('去重：同一条在参考对照和直接替换里都有，读的时候只算直接替换', h_ == [] and f_ == [('绝知', '觉知')] and w_ == ['觉知'], (w_, h_, f_))
DUP = TMP / '去重术语表.md'
DUP.write_text(new_.replace('| 新词 | 《第三课》', '| 觉知 | 又写了一遍 |  |\n| 新词 | 《第三课》'), encoding='utf-8')
ck_ = glossary.check_file(str(DUP))
check('查看术语表：报告重复的术语和识别错误在第几行（只报告，不改文件）', [d['term'] for d in ck_['dup_terms']] == ['觉知']
      and len(ck_['dup_terms'][0]['where']) == 2 and any(d['wrong'] == '绝知' and len(d['where']) == 2 and '直接替换' in d['where'][1] for d in ck_['dup_errors'])
      and '新词' in ck_['words'], ck_['dup_terms'] + ck_['dup_errors'])
ft_ = config.save_teacher({'name': '筛选老师', 'terms': '觉知\n绝知 => 觉知'})
fp_ = api.call('terms_pending_filter', {'teacher': ft_['id'], 'terms': [{'term': '觉知'}, {'term': '臣服'}, {'term': '臣服 '}],
                                       'errors': [{'wrong': '绝知', 'right': '觉知'}, {'wrong': '陈服', 'right': '臣服'}]})
check('去重：打开新术语对话框前，去掉术语表里已经有的和候选里重复的', [x['term'] for x in fp_['terms']] == ['臣服']
      and [x['wrong'] for x in fp_['errors']] == ['陈服'] and fp_['removed'] == 3, fp_)
config.delete_teacher(ft_['id'])
library.set_folder(str(DS), teacher='')
config.delete_teacher(gc['teacher'])

# 圆桌讨论和主题蒸馏（core/roundtable.py，假 AI）
from core import roundtable  # noqa: E402
MS = KB / '04、外部知识转化库' / '01、老师分身蒸馏资料'
pair = []
for n in ('甲老师', '乙老师'):
    shutil.copytree(TEACHER, MS / n)
    (MS / n / '03、老师画像（对话用）.md').write_text(f'# {n}画像\n', encoding='utf-8')
    pair.append(mentor.add(str(MS / n))['id'])


def _wait(job_id):
    for _ in range(400):
        if jobs.get(job_id).status != 'running':
            return jobs.get(job_id)
        time.sleep(0.05)
    return jobs.get(job_id)


try:
    roundtable.new_round(pair[:1])
    e_ = ''
except roundtable.RoundError as e:
    e_ = str(e)
check('圆桌：至少两位老师', '至少选两位' in e_, e_)
calls, asks = [], []
_llm.stream, _llm.check = (lambda s, n, m, cancel=None, json_mode=False: (calls.append(m[0]['content']), asks.append(m[-1]['content']), fake_ai.stream(s, n, m, cancel, json_mode))[2]), (lambda *a, **k: None)
rc = api.call('round_new', {'mentors': pair})['chat']
r_ = api.call('round_ask', {'cid': rc['id'], 'question': '风险怎么定？'})
j_ = _wait(r_['job'])
rc = roundtable.load_round(rc['id'])
check('圆桌：每位老师各自回答（只带他自己的画像），最后 AI 总结', j_.status == 'done'
      and [(x['role'], x.get('name')) for x in rc['messages']] == [('user', None), ('teacher', '甲老师'), ('teacher', '乙老师'), ('summary', 'AI 总结')]
      and '# 甲老师画像' in calls[0] and '乙老师画像' not in calls[0] and '你只代表「甲老师」' in calls[0]
      and '# 乙老师画像' in calls[1] and calls[2] == roundtable.ROUND_SUMMARY_SYSTEM and rc['title'] == '风险怎么定？', [x['role'] for x in rc['messages']])
check('圆桌：边写边推给界面（谁在说、写了什么）', any(isinstance(x, dict) and x.get('kind') == 'start' and x.get('who') == pair[1] for x in j_.items)
      and any(isinstance(x, dict) and x.get('kind') == 'text' and x.get('who') == 'summary' for x in j_.items))
calls.clear()
j_ = _wait(api.call('round_reply', {'cid': rc['id']})['job'])
rc = roundtable.load_round(rc['id'])
check('圆桌：互相回应一轮（看到别的老师的回答），再重新总结', j_.status == 'done'
      and [x.get('round') for x in rc['messages'] if x['role'] == 'teacher'] == [1, 1, 2, 2] and rc['messages'][-1]['role'] == 'summary'
      and '## 乙老师的回答' in asks[-3] and '## 甲老师的回答' in asks[-2] and '风险怎么定？' in asks[-3] and len(calls) == 3, asks[-3:])
sv = api.call('round_save', {'cid': rc['id'], 'folder': roundtable.TOPIC_FOLDERS[3]})
RF = Path(sv['file'])
check('圆桌：收藏到「02、主题蒸馏资料/04、操作技术相关资料/日期、问题、多位老师讨论.md」', sv['ok'] and RF.parent.name == '04、操作技术相关资料'
      and RF.parent.parent.name == '02、主题蒸馏资料' and RF.name.endswith('、风险怎么定、多位老师讨论.md')
      and '### 乙老师（回应其他老师）' in RF.read_text(encoding='utf-8') and '### AI 总结' in RF.read_text(encoding='utf-8'), sv)
api.call('round_save', {'cid': rc['id'], 'folder': roundtable.TOPIC_FOLDERS[3]})
check('圆桌：再收藏更新同一个文件，覆盖前备份', len(list(RF.parent.glob('*.md'))) == 1
      and len(list((config.DATA_DIR / 'backups' / '圆桌讨论').glob('*.md'))) == 1)
calls.clear()
tp = api.call('topic_start', {'topic': '止损', 'mentors': pair, 'folder': roundtable.TOPIC_FOLDERS[0]})
j_ = _wait(tp['job'])
tg = api.call('topic_get', {'id': tp['topic']['id']})
check('主题蒸馏：每位老师先整理一次，再合并；写进「02、主题蒸馏资料/对应主题/日期、主题、跨来源蒸馏.md」', j_.status == 'done'
      and calls == [roundtable.TOPIC_TEACHER_SYSTEM, roundtable.TOPIC_TEACHER_SYSTEM, roundtable.TOPIC_MERGE_SYSTEM]
      and tg['text'].replace('\r\n', '\n').startswith('---\n类型: 主题蒸馏\n主题: 止损') and '## 一、一句话' in tg['text'] and tg['topic']['file'].endswith('、止损、跨来源蒸馏.md')
      and tg['names'] == {'甲老师': pair[0], '乙老师': pair[1]}, (j_.status, j_.error, {k: v for k, v in tg.items() if k != 'text'}, tg.get('text', '')[:300]))
_llm.stream, _llm.check = _old_stream, _old_check
check('主题蒸馏：查出出处里老师不对、编号不存在的', roundtable.bad_refs('［甲老师 S01-01］［甲老师 S09-01］［丙 S01-01］［乙老师 S01 00:02］',
      {'甲老师': mentor.get(pair[0]), '乙老师': mentor.get(pair[1])}) == ['丙 S01-01', '甲老师 S09-01'])
pm = roundtable.prompts_markdown()
check('提示词：软件用的每一种都能显示、能生成知识库文件，和代码里的一字不差', len(roundtable.prompt_list()) == 11
      and distill.EXTRACT_SYSTEM.strip() in pm and roundtable.TOPIC_MERGE_SYSTEM.strip() in pm and mentor.CHAT_RULES in pm)
api.call('round_delete', {'cid': rc['id']})
api.call('topic_delete', {'id': tp['topic']['id']})
check('删除圆桌讨论、主题蒸馏记录（Obsidian 里写好的文件不动）', roundtable.list_rounds() == [] and roundtable.list_topics() == [] and RF.is_file())
for mid in pair:
    mentor.remove(mid)

# 朗读（core/tts.py）：中括号里的视频时间不读
from core import tts  # noqa: E402
check('朗读：去掉 [01:50]、[1:00:29]、[01:42]-[02:23] 这类时间，别的方括号照读',
      tts.clean('交易难不难 [01:50]，看技术[1:00:29]。[01:42]-[02:23] 结束 [注意]') == '交易难不难 ，看技术。 结束 [注意]', tts.clean('交易难不难 [01:50]，看技术[1:00:29]。[01:42]-[02:23] 结束 [注意]'))
try:
    tts.speak('edge', '[01:50]')
    e_ = ''
except tts.TtsError as e:
    e_ = str(e)
check('朗读：只有时间、没有文字时不去联网', '没有要读的文字' in e_, e_)
_calls = []
def _slow_then_fast(text):
    _calls.append(time.time())
    time.sleep(3 if len(_calls) == 1 else 0.05)  # 第一次很慢（像 Edge 偶尔一句要十几秒），第二次很快
    return b'ok' + str(len(_calls)).encode()
_old_hedge, tts.HEDGE_AFTER = tts.HEDGE_AFTER, 0.3
t0 = time.time()
got = tts._hedged(_slow_then_fast, 'x')
tts.HEDGE_AFTER = _old_hedge
check('朗读：一句迟迟不回来就再要一次，用先回来的（不干等）', got == b'ok2' and len(_calls) == 2 and time.time() - t0 < 1.5, (got, time.time() - t0))
r = api.call('tts_voices', {})
check('朗读：Edge 在线声音列表（晓晓在第一个）', r['ok'] and r['edge'][0]['id'] == 'zh-CN-XiaoxiaoNeural' and len(r['edge']) == 5)
# 英文句子自动换英文声音（2026-10-29，外文书朗读原文）；中文句子夹几个英文词还是中文声音
check('朗读：英文句子算英文，中文句子夹英文词不算', tts.is_english('Research is a craft.') and not tts.is_english('研究是一门 craft。') and not tts.is_english('P42'))
_old_edge = tts._edge
tts._edge = lambda text, voice, proxy: voice.encode()
check('朗读：Edge 读英文句子用英文声音（没选就用 Aria），中文句子用选的中文声音',
      tts.speak('edge', 'Research is a craft.', 'zh-CN-YunxiNeural') == b'en-US-AriaNeural'
      and tts.speak('edge', 'Research is a craft.', 'zh-CN-YunxiNeural', None, 'en-GB-SoniaNeural') == b'en-GB-SoniaNeural'
      and tts.speak('edge', '研究是一门艺术。', 'zh-CN-YunxiNeural', None, 'en-GB-SoniaNeural') == b'zh-CN-YunxiNeural')
tts._edge = _old_edge
check('朗读：声音列表里有英文声音', r['edge_en'][0]['id'] == 'en-US-AriaNeural' and len(r['edge_en']) == 5)

# 从资源管理器拖文件进来：浏览器内核记下完整路径（FilesDropped），界面按文件名取（2026-10-19 起不再用 pywebview 的 DOM 拖放事件）
from webview.dom import _dnd_state  # noqa: E402
_dnd_state['paths'][:] = [('甲.mp4', r'D:\课\甲.mp4')]
r = api.call('dropped', {'names': ['甲.mp4']})
check('拖进来的文件：按文件名取到完整路径，用过就清掉', r['ok'] and r['path'] == r'D:\课\甲.mp4' and not _dnd_state['paths'], r)
t0 = time.time()
r = api.call('dropped', {'names': ['乙.mp4']})
check('没找到时等一会儿就返回空的，不会一直等', r['ok'] and r['path'] == '' and time.time() - t0 < 3)

# 检查更新（2026-11-02）：问 GitHub 最新版本；直接连不上、填了代理时再走代理；版本号按数字比（1.10.0 比 1.9.2 新）
import requests as _rq  # noqa: E402


class _Resp:
    status_code = 200

    def json(self):
        return {'tag_name': 'v1.10.0', 'html_url': 'https://github.com/longpeng1413/mengren-learning/releases/tag/v1.10.0',
                'body': '## 1.10.0\n\n- 新功能', 'published_at': '2026-11-03T08:00:00Z'}


_seen, _keep_get, _keep_ver = [], _rq.get, api._version


def _fake_get(url, **kw):
    _seen.append(kw.get('proxies'))
    if not kw.get('proxies'):
        raise _rq.ConnectionError('直接连不上')
    return _Resp()


_rq.get = _fake_get
try:
    api._version = '1.9.2'
    config.update({'proxy': 'http://127.0.0.1:7890'})
    r = api.call('check_update', {'auto': True})
    check('检查更新：直接连不上时走代理再试；1.10.0 比 1.9.2 新；自动检查记下日期', r['ok'] and r['newer'] and r['latest'] == '1.10.0'
          and r['date'] == '2026-11-03' and _seen == [None, {'http': 'http://127.0.0.1:7890', 'https': 'http://127.0.0.1:7890'}]
          and config.load()['update_checked'] == time.strftime('%Y-%m-%d'), (r, _seen))
    api._version = '1.10.0'
    check('检查更新：已经是最新版本', not api.call('check_update', {})['newer'])
    config.update({'proxy': ''})
    r = api.call('check_update', {})
    check('检查更新：连不上 GitHub 时说清楚原因和办法', not r['ok'] and '连不上 GitHub' in r['error'] and '网络代理' in r['error'], r)
finally:
    _rq.get, api._version = _keep_get, _keep_ver
    config.update({'proxy': ''})

# 软件内更新（2026-11-03，照猛人快传的办法）：选附件、核对校验值、下载解压、替换脚本按真实方式启动
from core import jobs, update  # noqa: E402
import hashlib  # noqa: E402
import io  # noqa: E402
import zipfile as _zf  # noqa: E402

_rel = {'tag_name': 'v1.10.0', 'assets': [
    {'name': 'mengren-learning-1.10.0-windows-with-ffmpeg.zip', 'browser_download_url': 'https://x/full.zip', 'size': 100, 'digest': 'sha256:' + 'a' * 64},
    {'name': 'mengren-learning-1.10.0-windows-update.zip', 'browser_download_url': 'https://x/upd.zip', 'size': 30, 'digest': 'sha256:' + 'B' * 64},
    {'name': 'SHA256SUMS-1.10.0.txt', 'browser_download_url': 'https://x/sums.txt'}]}
a_up = update.pick_asset(_rel, '1.10.0')
check('更新：优先下载不带 ffmpeg 的更新包，读出 GitHub 自带的校验值', a_up['name'].endswith('-windows-update.zip') and a_up['digest'] == 'b' * 64, a_up)
_rel['assets'].pop(1)
check('更新：没有更新包时用完整包', update.pick_asset(_rel, '1.10.0')['name'].endswith('with-ffmpeg.zip'))
check('更新：找到校验值清单', update._sums_asset(_rel, '1.10.0') == 'https://x/sums.txt')
check('更新：校验值清单的格式', update.parse_sums(('C' * 64) + '  a.zip\n' + ('d' * 64) + ' *b.zip\n坏的一行') == {'a.zip': 'c' * 64, 'b.zip': 'd' * 64})
_errs = []
for _d, _s in (('a' * 64, 'b' * 64), (None, None)):
    try:
        update.expected_sha(_d, _s)
    except update.UpdateError as e:
        _errs.append(str(e))
check('更新：两份校验值不一致、一份都没有时都停下', len(_errs) == 2 and '不一致' in _errs[0] and '没有' in _errs[1], _errs)
check('更新：只有一份校验值时用那一份', update.expected_sha(None, 'c' * 64) == 'c' * 64)
check('更新：从源码运行时不能自动更新', update.can_update() == (False, '从源码运行时不能自动更新'))
check('更新：替换脚本只有英文字符（PowerShell 5.1 按系统编码读）', all(ord(c) < 128 for c in update.PS_SCRIPT))

# 下载、核对、解压：用假的下载，软件文件夹换成临时文件夹
UPD = TMP / "更新 测试's 文件夹"
shutil.rmtree(UPD, ignore_errors=True)
(UPD / 'app' / '_internal').mkdir(parents=True)
_buf = io.BytesIO()
with _zf.ZipFile(_buf, 'w') as z:
    z.writestr('猛人学习/猛人学习.exe', 'new exe')
    z.writestr('猛人学习/_internal/new.txt', 'new')
    z.writestr('猛人学习/ffmpeg/ffmpeg.exe', 'ffmpeg')
    z.writestr('猛人学习/缓存（可随时删除）/x.txt', 'x')
_zip = _buf.getvalue()
_good = hashlib.sha256(_zip).hexdigest()


class _Stream:
    status_code, url = 200, 'https://objects.githubusercontent.com/x'

    def __init__(self, data):
        self.data, self.headers = data, {'Content-Length': str(len(data))}

    def iter_content(self, n):
        for i in range(0, len(self.data), 7):
            yield self.data[i:i + 7]

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


_keep_wd, _keep_can = update.work_dir, update.can_update
update.work_dir = lambda: UPD / 'app' / update.WORK_NAME
update.can_update = lambda: (True, '')
_keep_appdir = config.app_dir
config.app_dir = lambda: UPD / 'app'
_rq.get = lambda url, **kw: _Stream(_zip)
try:
    _job = jobs.Job('update')
    _info = {'current': '1.9.2', 'latest': '1.10.0', 'asset': {'name': 'u.zip', 'url': 'https://x/u.zip', 'size': len(_zip), 'digest': _good}}
    _plan = update.prepare(_info, _job)
    _root = Path(_plan['staging'])
    check('更新：下载、核对、解压好；ffmpeg、缓存文件夹不换；压缩包用完删掉', (_root / '猛人学习.exe').read_text() == 'new exe'
          and (_root / '_internal' / 'new.txt').exists() and not (_root / 'ffmpeg').exists() and not (_root / config.CACHE_NAME).exists()
          and not list(update.work_dir().glob('*.zip*')) and _job.progress > 0.9, (_plan, list(_root.iterdir())))
    _info['asset']['digest'] = 'e' * 64
    try:
        update.prepare(_info, jobs.Job('update')); _e = ''
    except update.UpdateError as e:
        _e = str(e)
    check('更新：校验不对就停下，下载的文件删掉', '校验不对' in _e and not list(update.work_dir().glob('*.part')), _e)
    _j = jobs.Job('update'); _j.cancel.set(); _info['asset']['digest'] = _good
    try:
        update.prepare(_info, _j); _e = ''
    except update.UpdateError as e:
        _e = str(e)
    check('更新：点「停止」就停下', '已停止' in _e and not list(update.work_dir().glob('*.part')), _e)
finally:
    _rq.get, update.can_update, config.app_dir = _keep_get, _keep_can, _keep_appdir


def _apply(target, staging, work, exe='猛人学习.exe', restart=False, pid=None, retries=None, launch_wait=120):
    """按软件真实的启动方式（中转 PowerShell + 已启动标记）跑替换脚本，等它做完。"""
    plan = {'staging': str(staging), 'target': str(target), 'work': str(work), 'exe': exe, 'version': '1.10.0'}
    if retries:
        _real = update.PS_SCRIPT
        update.PS_SCRIPT = _real.replace('[int]$Retries = 40', f'[int]$Retries = {retries}')
    try:
        update.launch(plan, pid=pid if pid is not None else 0, restart=restart, launch_wait=launch_wait)
    finally:
        if retries:
            update.PS_SCRIPT = _real
    end = time.time() + 90
    while (Path(work) / 'apply_started.txt').exists() and time.time() < end:
        time.sleep(0.3)
    return json.loads((Path(work) / 'update_result.json').read_text(encoding='utf-8'))


if os.name == 'nt':
    T = UPD / 'app'
    (T / '猛人学习.exe').write_text('old exe', encoding='utf-8')
    (T / '_internal' / 'stale.txt').write_text('old', encoding='utf-8')
    (T / 'ffmpeg').mkdir(); (T / 'ffmpeg' / 'ffmpeg.exe').write_text('ffmpeg', encoding='utf-8')
    (T / config.LOG_NAME).mkdir(); (T / config.LOG_NAME / 'app.log').write_text('log', encoding='utf-8')
    _sleeper = subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(2)'])
    r_up = _apply(T, _root, update.work_dir(), pid=_sleeper.pid)
    check('更新：等软件退出后换上新版本（路径带中文、空格、单引号）；旧版本多出来的文件没了；ffmpeg、日志不动',
          r_up['ok'] and _sleeper.poll() is not None and (T / '猛人学习.exe').read_text() == 'new exe' and (T / '_internal' / 'new.txt').exists()
          and not (T / '_internal' / 'stale.txt').exists() and (T / 'ffmpeg' / 'ffmpeg.exe').exists() and (T / config.LOG_NAME / 'app.log').exists()
          and (update.work_dir() / 'backup' / '_internal' / 'stale.txt').exists(), r_up)

    # 复制中途失败：锁住旧版本里的一个文件，整个 _internal 挪不动 → 已经换掉的（a.txt）退回旧的
    (_root / 'a.txt').write_text('new a', encoding='utf-8')
    (T / 'a.txt').write_text('old a', encoding='utf-8')
    _lockf = open(T / '_internal' / 'new.txt', 'rb')
    try:
        r_up = _apply(T, _root, update.work_dir(), retries=2)
    finally:
        _lockf.close()
    check('更新：中途失败时全部退回旧版本，结果记成失败', not r_up['ok'] and r_up['code'] == 'apply_failed' and (T / 'a.txt').read_text() == 'old a'
          and (T / '猛人学习.exe').read_text() == 'new exe' and (T / '_internal' / 'new.txt').exists(), r_up)

    # 换完打开新版本：新版本写了 launched.txt 就算成功；新版本一打开就出错退出时退回旧版本再打开
    R = TMP / 'upd-restart'
    shutil.rmtree(R, ignore_errors=True)
    for sub in ('app', 'new', 'work'):
        (R / sub).mkdir(parents=True)
    (R / 'app' / 'run.cmd').write_text(f'@echo old> "{R / "old-ran.txt"}"\r\n', encoding='ascii')
    (R / 'new' / 'run.cmd').write_text(f'@echo new> "{R / "work" / "launched.txt"}"\r\n', encoding='ascii')
    r_up = _apply(R / 'app', R / 'new', R / 'work', exe='run.cmd', restart=True)
    check('更新：换完自动打开新版本，新版本报到了就算成功', r_up['ok'] and 'launched.txt' in (R / 'app' / 'run.cmd').read_text()
          and not (R / 'old-ran.txt').exists(), r_up)
    (R / 'app' / 'run.cmd').write_text(f'@echo old> "{R / "old-ran.txt"}"\r\n', encoding='ascii')
    (R / 'new' / 'run.cmd').write_text('@exit /b 3\r\n', encoding='ascii')
    r_up = _apply(R / 'app', R / 'new', R / 'work', exe='run.cmd', restart=True)
    for _ in range(20):
        if (R / 'old-ran.txt').exists():
            break
        time.sleep(0.3)
    check('更新：新版本打不开时自动退回旧版本、再打开旧版本', not r_up['ok'] and r_up['code'] == 'new_version_failed'
          and 'old-ran' in (R / 'app' / 'run.cmd').read_text() and (R / 'old-ran.txt').exists(), r_up)
    shutil.rmtree(R, ignore_errors=True)

# 启动时：读出上次更新的结果（只给一次），告诉替换脚本新版本打开了，再清掉更新临时文件
update.work_dir().mkdir(parents=True, exist_ok=True)
(update.work_dir() / 'update_result.json').write_text(json.dumps({'ok': False, 'code': 'new_version_failed', 'version': '1.10.0', 'message': 'x'}), encoding='utf-8')
(update.work_dir() / 'apply_started.txt').write_text('999999', encoding='utf-8')  # 进程已经不在了：异常退出留下的
update.startup()
_lr = update.last_result()
check('更新：启动时读出上次的结果，用中文说清楚，只给一次', _lr and not _lr['ok'] and '退回' in _lr['text'] and update.last_result() is None, _lr)
for _ in range(30):
    if not update.work_dir().exists():
        break
    time.sleep(0.2)
check('更新：启动后清掉更新临时文件（包括异常退出留下的）', not update.work_dir().exists())
update.work_dir = _keep_wd
shutil.rmtree(UPD, ignore_errors=True)

# 发布包里的「创建桌面快捷方式.cmd」（2026-11-03）：路径带中文、空格时也能建好；还在压缩包里、放错文件夹时说清楚
if os.name == 'nt':
    import importlib.util as _iu
    _spec = _iu.spec_from_file_location('release', ROOT / 'release.py')
    release = _iu.module_from_spec(_spec); _spec.loader.exec_module(release)
    _app = config.APP_NAME
    _cmd = release.shortcut_cmd(_app)
    check('快捷方式 cmd：CRLF 换行、先切到 UTF-8 代码页', b'\r\nchcp 65001 >nul\r\n' in _cmd and b'\n' not in _cmd.replace(b'\r\n', b''))

    def _run_shortcut(folder, desk):
        folder.mkdir(parents=True, exist_ok=True); desk.mkdir(parents=True, exist_ok=True)
        (folder / release.SHORTCUT_NAME).write_bytes(_cmd)
        r = subprocess.run(['cmd', '/c', str(folder / release.SHORTCUT_NAME)], capture_output=True, stdin=subprocess.DEVNULL,
                           env={**os.environ, 'SHORTCUT_TEST_DIR': str(desk)}, timeout=60)
        return r.stdout.decode('utf-8', 'replace')

    SC = TMP / '快捷 方式测试' / _app
    (SC.parent / 'desk').mkdir(parents=True, exist_ok=True)
    SC.mkdir(parents=True, exist_ok=True)
    shutil.copy(sys.executable, SC / f'{_app}.exe')
    _out = _run_shortcut(SC, SC.parent / 'desk')
    _lnk = SC.parent / 'desk' / f'{_app}.lnk'
    _target = ''
    if _lnk.exists():
        _target = subprocess.run(['powershell', '-NoProfile', '-Command',
                                  f"[Console]::OutputEncoding=[Text.Encoding]::UTF8; (New-Object -ComObject WScript.Shell).CreateShortcut('{_lnk}').TargetPath"],
                                 capture_output=True, timeout=30).stdout.decode('utf-8', 'replace').strip()
    check('快捷方式 cmd：路径带中文、空格时在桌面建好快捷方式，指向软件', bool(_target) and Path(_target).resolve() == (SC / f'{_app}.exe').resolve() and '已经在桌面建好快捷方式' in _out, (_target, _out))
    _out = _run_shortcut(TMP / '快捷 方式测试' / '别的文件夹', SC.parent / 'desk2')
    check('快捷方式 cmd：文件夹里没有软件时说清楚、不建快捷方式', f'没找到 {_app}.exe' in _out and not (SC.parent / 'desk2' / f'{_app}.lnk').exists(), _out)
    _out = _run_shortcut(TMP / 'Temp1_mengren-x.zip' / _app, SC.parent / 'desk3')
    check('快捷方式 cmd：还在压缩包里没解压时提示先解压', '请先把压缩包解压' in _out and not (SC.parent / 'desk3' / f'{_app}.lnk').exists(), _out)
    shutil.rmtree(TMP / '快捷 方式测试', ignore_errors=True); shutil.rmtree(TMP / 'Temp1_mengren-x.zip', ignore_errors=True)

# 代码里没有写错的变量名（pyflakes）
import importlib.util  # noqa: E402
if importlib.util.find_spec('pyflakes'):
    pf = subprocess.run([sys.executable, '-m', 'pyflakes', str(ROOT / 'app')], capture_output=True, text=True, encoding='utf-8', errors='replace')
    bad = [x for x in pf.stdout.splitlines() if 'undefined name' in x or 'syntax' in x.lower()]
    check('代码里没有未定义的变量名', not bad, bad)
else:
    print('（没装 pyflakes，跳过变量名检查：pip install pyflakes）')

# 数据文件安全：只存一项不能冲掉整份设置；读不出时不能当成空的
api.call('settings', {'settings': {'providers': {'deepseek': {'key': 'sk-safe-test-1234567'}}, 'obsidian': {'vault': str(TMP)}}})
config.save({'book_rules_file': 'x.md'})
s_safe = config.load()
check('config.save 只传一项：其他设置（密钥、Obsidian 位置）不会被冲掉', s_safe['book_rules_file'] == 'x.md'
      and s_safe['providers']['deepseek']['key'] == 'sk-safe-test-1234567' and s_safe['obsidian']['vault'] == str(TMP))
check('写设置时留上一版副本和每日快照', config.SETTINGS_FILE.with_name('settings.json.bak').exists()
      and any(config.SNAPSHOT_DIR.glob('settings-*.json')))
lib_good = config.LIBRARY_FILE.read_text(encoding='utf-8') if config.LIBRARY_FILE.exists() else None
config.save_library({'folders': [{'path': str(TMP), 'name': '安全测试'}], 'files': []})
config.save_library({'folders': [{'path': str(TMP), 'name': '安全测试2'}], 'files': []})
config.LIBRARY_FILE.write_text('{坏掉的文件', encoding='utf-8')
check('媒体库文件坏了：改用上一版副本，不当成空的', config.load_library()['folders'][0]['name'] == '安全测试')
config.LIBRARY_FILE.with_name('library.json.bak').unlink()
try:
    config.load_library(); e_safe = ''
except config.DataError as e:
    e_safe = str(e)
check('媒体库文件坏了又没有副本：明确报错，不悄悄当成空的', '读不出' in e_safe, e_safe)
r_safe = api.call('library', {})
check('界面拿到的是错误，不是空列表', r_safe.get('ok') is False and '读不出' in r_safe.get('error', ''), r_safe)
config.LIBRARY_FILE.unlink()
check('文件本来就不存在：才当成空的', config.load_library() == {'folders': [], 'files': []})
if lib_good is not None:
    config.LIBRARY_FILE.write_text(lib_good, encoding='utf-8')
config.save({'book_rules_file': ''})

# 点 × 收到右下角托盘：默认打开；托盘菜单有「打开」「退出」
check('点 × 收到右下角：默认打开', config.load().get('close_to_tray') is True)
import tray  # noqa: E402
_t = tray.Tray(on_open=lambda: None, on_quit=lambda: None)
check('托盘图标能建起来（菜单：打开、退出）', _t.start() and _t.icon is not None
      and [str(i) for i in _t.icon.menu.items] == [tray.MENU_OPEN, tray.MENU_QUIT])
_t.stop()

# 被其他打包应用（Claude 桌面版）转存走的数据：正常启动时搬回来
from core import appdata
lib_keep = config.LIBRARY_FILE.read_text(encoding='utf-8') if config.LIBRARY_FILE.exists() else None
vdir = TMP / 'local' / 'Packages' / 'Claude_test' / 'LocalCache' / 'Roaming' / config.APP_NAME
(vdir / 'backups' / '笔记').mkdir(parents=True, exist_ok=True)
(vdir / 'library.json').write_text(json.dumps({'folders': [{'path': str(TMP), 'name': '转存的媒体库'}], 'files': []}, ensure_ascii=False), encoding='utf-8')
(vdir / 'backups' / '笔记' / '旧笔记.md').write_text('x', encoding='utf-8')
old_set = config.SETTINGS_FILE.read_text(encoding='utf-8')
(vdir / 'settings.json').write_text('{"theme": "old"}', encoding='utf-8')
os.utime(vdir / 'settings.json', (1, 1))  # 转存的设置比这边旧：不能覆盖
check('找到转存的数据文件夹', appdata.virtual_dirs() == [vdir])
check('测试环境的进程没有被转存', appdata.is_virtualized() is False)
moved_v = appdata.adopt_virtual()
check('转存的媒体库搬回来了（这边旧的先备份）', config.load_library()['folders'][0]['name'] == '转存的媒体库'
      and 'library.json' in moved_v and (lib_keep is None or any((config.DATA_DIR / 'backups' / '数据').glob('搬回前-*/library.json'))), moved_v)
check('备份等其他文件也搬回来', (config.DATA_DIR / 'backups' / '笔记' / '旧笔记.md').exists())
check('转存的比这边旧的不覆盖', config.SETTINGS_FILE.read_text(encoding='utf-8') == old_set)
check('搬完把转存的文件夹改名，下次不再搬', not vdir.exists() and vdir.with_name(config.APP_NAME + appdata.ADOPTED).is_dir()
      and appdata.virtual_dirs() == [])
if lib_keep is not None:
    config.LIBRARY_FILE.write_text(lib_keep, encoding='utf-8')
else:
    config.LIBRARY_FILE.unlink()

# 这边从没真正用过（只有一份默认设置，比转存的还新）：整份采用转存的，旧的先备份
real_keep = config.DATA_DIR
config.DATA_DIR = TMP / 'appdata2' / config.APP_NAME
config.DATA_DIR.mkdir(parents=True)
(config.DATA_DIR / 'settings.json').write_text('{"theme": "默认"}', encoding='utf-8')
vdir2 = TMP / 'local' / 'Packages' / 'Claude_test2' / 'LocalCache' / 'Roaming' / config.APP_NAME
vdir2.mkdir(parents=True)
(vdir2 / 'settings.json').write_text('{"theme": "真的"}', encoding='utf-8')
(vdir2 / 'library.json').write_text('{"folders": [], "files": []}', encoding='utf-8')
os.utime(vdir2 / 'settings.json', (1, 1))
appdata.adopt_virtual()
check('这边没用过：转存的设置即使更旧也整份采用，这边的先备份',
      '真的' in (config.DATA_DIR / 'settings.json').read_text(encoding='utf-8')
      and any('默认' in f.read_text(encoding='utf-8') for f in (config.DATA_DIR / 'backups' / '数据').glob('搬回前-*/settings.json')))
config.DATA_DIR = real_keep

# 缓存和日志位置
check('缓存和日志在指定位置，文件夹名写着可随时删除', config.CACHE_DIR == TMP / 'store' / '缓存（可随时删除）' and config.LOG_DIR.name == '日志（可随时删除）')
r_ = api.call('set_storage', {'path': str(TMP / 'store2')})
check('更改缓存位置', r_['changed'] and config.load()['storage_dir'] == str(TMP / 'store2'))

# 本机识别（SenseVoice，2026-11-10）
from core import local_asr  # noqa: E402
check('本机识别：去掉「呃」和单独的「嗯」，「额度」不动', local_asr.clean('呃，今天讲一下，叫做呃小升初。嗯，额度不够。') == '今天讲一下，叫做小升初。额度不够。',
      local_asr.clean('呃，今天讲一下，叫做呃小升初。嗯，额度不够。'))
check('本机识别：数字转换的「十0年」改成「十年」，「二十0」「100」不动', local_asr.clean('读了十0年，二十0，100人') == '读了十年，二十0，100人')
js = local_asr.join_unfinished([[0, 2, '其实我们聊的就是一个比较。'], [2.3, 5, '清晰的顺序框架。'], [5.1, 6, '其实我好讨厌的。'],
                                [6.1, 8, '我觉得要清楚。'], [8.1, 9, '所以。'], [12, 13, '要看也要听。']])
check('本机识别：没说完就打了句号的接回去，以「的」结尾的完整句子不接，隔太久的不接',
      [x[2] for x in js] == ['其实我们聊的就是一个比较清晰的顺序框架。', '其实我好讨厌的。', '我觉得要清楚。', '所以。', '要看也要听。'], js)
import numpy as _np  # noqa: E402
sig = _np.concatenate([_np.ones(local_asr.SR * 12, dtype=_np.float32) * 0.3, _np.zeros(int(local_asr.SR * 0.6), dtype=_np.float32),
                       _np.ones(local_asr.SR * 20, dtype=_np.float32) * 0.3])
cp = local_asr.chunks(sig)
check('本机识别：每段不超过 20 秒，切在最安静的地方，记下切口停顿长度',
      all(b - a <= 20 * local_asr.SR for a, b, _g in cp) and abs(cp[0][1] / local_asr.SR - 12.3) < 0.2 and cp[0][2] >= 0.4, cp[:2])
ss = local_asr._sentences(['大', '家', '好。', '今', '天', '讲'], [0, 0.2, 0.4, 1.0, 1.2, 1.4], 10, 12)
check('本机识别：按句末标点切句，时间用每个字的时间', ss == [[10, 11.0, '大家好。'], [11.0, 12, '今天讲']], ss)
# 拆分一句时找准时间（2026-11-10）：光标前的字数对上重新识别出的字，识别多了「呃」、认错了字也对得上
sp_toks = ['大', '家', '好', '，', '呃', '今', '天', '奖', '一', '下', '课', '程', '。']
sp_ts = [round(0.2 * k, 2) for k in range(len(sp_toks))]
check('拆分找时间：对上后半句第一个字（识别多了「呃」、认错了字）', local_asr.align_split('大家好，今天讲', '一下课程。', sp_toks, sp_ts) == (1.4, 1.6),
      local_asr.align_split('大家好，今天讲', '一下课程。', sp_toks, sp_ts))
check('拆分找时间：光标正好在认错的字前面', local_asr.align_split('大家好，今天', '讲一下课程。', sp_toks, sp_ts) == (1.2, 1.4),
      local_asr.align_split('大家好，今天', '讲一下课程。', sp_toks, sp_ts))
check('拆分找时间：光标在最前面 / 识别结果是空的，对不上', local_asr.align_split('', '大家好', sp_toks, sp_ts) is None and local_asr.align_split('大家', '好', [], []) is None)
_rng = _np.random.default_rng(1)
sp_sig = _np.concatenate([_rng.uniform(-0.3, 0.3, local_asr.SR * 2), _np.zeros(int(local_asr.SR * 0.6)), _rng.uniform(-0.3, 0.3, local_asr.SR * 2)]).astype(_np.float32)
qr = local_asr.quiet_runs(sp_sig)
check('拆分找时间：认得出停顿', len(qr) == 1 and abs(qr[0][0] - 2.0) < 0.05 and abs(qr[0][1] - 2.6) < 0.05, qr)
import wave as _wave  # noqa: E402
sp_wav = TMP / 'split_pause.wav'
with _wave.open(str(sp_wav), 'wb') as _w:
    _w.setnchannels(1); _w.setsampwidth(2); _w.setframerate(local_asr.SR)
    _w.writeframes((sp_sig * 32767).astype(_np.int16).tobytes())
sp_r = local_asr.split_point(str(sp_wav), 0.0, 4.6, '甲乙', '丙丁', 2.9)
check('拆分找时间：估计的时间附近有停顿，拆在停顿正中间', sp_r['t'] is not None and abs(sp_r['t'] - 2.3) < 0.1, sp_r)
check('拆分找时间：附近 3 秒内没有停顿就不改', local_asr.split_point(str(sp_wav), 0.0, 1.9, '甲乙', '丙丁', 1.0)['t'] is None)
real_kc = Path.home() / 'AppData' / 'Roaming' / 'com.personal.lantransfer' / 'lan_transfer' / 'asr_model' / local_asr.FOLDER
if not local_asr.find_model() and real_kc.is_dir():  # 测试把 APPDATA 指到了临时文件夹；这台电脑上有猛人快传的模型时只读借用
    local_asr.KUAICHUAN = real_kc
st = local_asr.status()
check('本机识别：能说出模型在不在、在哪', set(st) >= {'ready', 'where', 'own_size', 'download_mb'} and st['download_mb'] > 200, st)
if st['ready']:  # 这台电脑有模型（自己下的，或猛人快传下好的）时，真跑一段 3 秒的音频，确认整条流程能用
    tone = TMP / 'local_tone.wav'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=3', '-ac', '1', '-ar', '16000',
                    '-c:a', 'pcm_s16le', str(tone)], check=True)
    got_cues = local_asr.transcribe(tone, 'zh')
    check('本机识别：真跑一段音频不出错（纯音没有字）', isinstance(got_cues, list) and local_asr.status()['loaded'])
    local_asr.release()
    check('本机识别：用完能放掉内存', not local_asr.status()['loaded'])
else:
    print('（这台电脑没有本机识别模型，跳过真跑）')

# 解压出来的文件带「来自网络」标记（2026-11-09 朋友的电脑双击没反应）
from core import unblock  # noqa: E402
ub = TMP / 'unblock' / '猛人学习'
(ub / '_internal' / 'pythonnet' / 'runtime').mkdir(parents=True)
(ub / config.CACHE_NAME).mkdir()
ub_files = [ub / unblock.PROBE, ub / '猛人学习.exe', ub / config.CACHE_NAME / '缓存.jpg']
for f in ub_files:
    f.write_bytes(b'x')
    with open(str(f) + unblock.STREAM, 'w', encoding='utf-8') as fh:
        fh.write('[ZoneTransfer]\nZoneId=3\n')
check('认得出「来自网络」标记', all(unblock.marked(f) for f in ub_files))
r_ub = unblock.clear_app_marks(ub)
check('启动时去掉软件文件的标记（缓存文件夹不翻）', r_ub['cleared'] == 2 and r_ub['failed'] == 0
      and not unblock.marked(ub_files[0]) and not unblock.marked(ub_files[1]) and unblock.marked(ub_files[2]), r_ub)
check('没有标记时只看一个文件就返回', unblock.clear_app_marks(ub)['checked'] == 0)
check('从源码运行时不去动标记', unblock.clear_app_marks()['checked'] == 0)
check('打不开的原因说清楚：组件被拦', '解除锁定' in unblock.explain(RuntimeError(
    r'Failed to resolve Python.Runtime.Loader.Initialize from D:\x\_internal\pythonnet\runtime\Python.Runtime.dll')))
check('打不开的原因说清楚：缺 WebView2', 'WebView2' in unblock.explain(Exception('WebView2 Runtime not found')))
check('打包时在 exe 旁边放允许加载的配置', 'loadFromRemoteSources enabled="true"' in (ROOT / 'build.py').read_text(encoding='utf-8'))

# ------------------------------------------------- 里程碑 1 回归测试 ----
from core import store  # noqa: E402
import threading as _th  # noqa: E402

# 1. JsonStore 多线程并发 mutate 原子性（无丢写）
_st_file = TMP / 'store_concurrent.json'
_st = store.JsonStore(_st_file, lambda: {'n': 0}, backup=False, lock_dir=TMP / 'locks')
_st.write({'n': 0})
_errs = []


def _inc():
    try:
        for _ in range(15):
            _st.mutate(lambda d: {'n': int(d.get('n', 0)) + 1})
    except Exception as e:
        _errs.append(e)


_ts = [_th.Thread(target=_inc) for _ in range(4)]
for _t in _ts:
    _t.start()
for _t in _ts:
    _t.join(30)
check('JsonStore：多线程并发 mutate 原子读-改-写不丢更新', not _errs and _st.read()['n'] == 60, (_errs, _st.read()))

# 2. doc.save 已有 sidecar 遇瞬时占用绝不静默分裂到 fallback
_sp_media = TMP / 'split_guard.mp4'
_sp_media.write_bytes(b'x')
_sp_doc = docs.new(str(_sp_media), {'duration': 10})
_sp_doc['summary'] = '第一版'
docs.save(str(_sp_media), _sp_doc)
_orig_doc_write = docs._write


def _fail_sidecar(path, data):
    if path == docs.sidecar(str(_sp_media)):
        raise PermissionError('模拟文件瞬时被占用')
    return _orig_doc_write(path, data)


docs._write = _fail_sidecar
_raised_perm = False
try:
    _sp_doc['summary'] = '第二版'
    docs.save(str(_sp_media), _sp_doc)
except PermissionError:
    _raised_perm = True
finally:
    docs._write = _orig_doc_write
check('doc.save：已有 sidecar 遇 PermissionError 向上报错，绝不静默分裂写进 fallback',
      _raised_perm and not docs.fallback(str(_sp_media)).exists() and docs.load(str(_sp_media))['summary'] == '第一版')

# 3. distill._ask 重试保留 for_task 的模型、思考强度与 _usage
from core import distill as _distill  # noqa: E402
_s_base = config.load()
_s_base['providers']['openai']['key'] = 'sk-test-distill-retry'
_s_base['providers']['openai']['chat_model'] = 'gpt-default'
_s_base['ai_tasks']['distill'] = {'provider': 'openai', 'model': 'gpt-custom-distill', 'effort': 'high'}
config.save(_s_base)
_s_task, _t_name = llm.for_task(config.load(), 'distill')
_usage_box = []
_s_task['_usage'] = _usage_box
_seen_models = []
_orig_llm_stream, _orig_retry_wait = llm.stream, _distill.RETRY_WAIT


def _flaky_stream(settings, name, messages, cancel=None, json_mode=False):
    _seen_models.append((name, settings['providers'][name].get('chat_model'), settings['providers'][name].get('effort'), settings.get('_usage') is _usage_box))
    if len(_seen_models) == 1:
        raise ConnectionError('timed out')
    yield '重试成功'


class _FakeJob:
    cancel = _th.Event()
    progress = 0.5

    def report(self, *a):
        pass


llm.stream = _flaky_stream
_distill.RETRY_WAIT = (0.01,)
try:
    _ask_res = _distill._ask(_FakeJob(), _s_task, _t_name, [{'role': 'user', 'content': 'hi'}], '测试重试')
finally:
    llm.stream = _orig_llm_stream
    _distill.RETRY_WAIT = _orig_retry_wait
check('distill._ask：重试后保留 for_task 模型、思考强度与 _usage',
      _ask_res == '重试成功' and len(_seen_models) == 2 and _seen_models[1] == ('openai', 'gpt-custom-distill', 'high', True), _seen_models)

# 4. asr.doubao_task 无 X-Api-Status-Code 的 HTTP 400 立即报错退出 + _parse_frame 截断防御
from core import asr as _asr  # noqa: E402
import requests as _req  # noqa: E402
_mp3 = TMP / 'tiny.mp3'
_mp3.write_bytes(b'ID3\x03\x00')
_orig_post = _req.post
_poll_calls = [0]


class _FakeResp:
    def __init__(self, status, headers, text=''):
        self.status_code = status
        self.headers = headers
        self.text = text

    def json(self):
        return {}


def _fake_db_post(url, *a, **kw):
    if '/submit' in url:
        return _FakeResp(200, {'X-Api-Status-Code': _asr.DOUBAO_OK})
    _poll_calls[0] += 1
    return _FakeResp(400, {}, 'bad gateway no header')


_req.post = _fake_db_post
_db_s = config.load()
_db_s['providers']['doubao']['model'] = 'std1'
_db_s['providers']['doubao']['key'] = 'k'
_db_err = ''
try:
    _ev_c = _th.Event()
    _asr.doubao_task(_db_s, _mp3, 'zh', _ev_c)
except _asr.AsrError as e:
    _db_err = str(e)
finally:
    _req.post = _orig_post
check('asr.doubao_task：轮询遇无状态码 HTTP 400 立即报错退出，不空转 3 小时',
      _poll_calls[0] == 1 and 'HTTP 400' in _db_err, (_poll_calls[0], _db_err))
_frame_bad = 0
for _bad in (b'', b'\x11\x90', b'\x11\x90\x00\x00\x00\x00\x00\x99abc'):
    try:
        _asr._parse_frame(_bad)
    except _asr.AsrError:
        _frame_bad += 1
check('asr._parse_frame：空帧与截断帧安全抛 AsrError', _frame_bad == 3)

# 5. ocr._write 兼容 PowerShell 5.1 单 word dict 输出
from core import ocr as _ocr  # noqa: E402
import pypdfium2 as _pdfium  # noqa: E402
import pypdfium2.raw as _pdfc  # noqa: E402
_ocr_src = ROOT / 'test-media' / '测试书籍.pdf'
if _ocr_src.is_file():
    _ocr_pdf = _pdfium.PdfDocument(str(_ocr_src))
    try:
        _of, _obuf = _ocr._font(_ocr_pdf, _pdfc)
        _keep = [_obuf]
        _ocr._write(_ocr_pdf, _pdfc, _of, _keep, 1,
                    {'w': 1000, 'h': 1400, 'lines': [{'text': '单字测试', 'words': {'x': 10, 'y': 20, 'w': 80, 'h': 30}}]}, True)
        check('ocr._write：兼容 PowerShell 5.1 单 word dict 不崩溃', True)
    finally:
        _ocr_pdf.close()

# 6. shotedit.colors 倒置坐标 + llm._json_from fenced JSON + glossary._num 越界防御
import numpy as _np2  # noqa: E402
_arr = _np2.full((20, 20, 3), 240, dtype=_np2.uint8)
_bg, _fg = shotedit.colors(_arr, [15, 18, 2, 3])
check('shotedit.colors：倒置坐标安全返回底色与字色', _bg.startswith('#') and _fg.startswith('#'), (_bg, _fg))
check('llm._json_from：优先解析 fenced JSON 并忽略前后说明', llm._json_from('说明文字\n```json\n{"a": 1}\n```\n补充 {不是json}') == {'a': 1})
from core import glossary as _gloss  # noqa: E402
check('glossary._num：异常多字中文数字安全返回 0 不崩溃', _gloss._num('一二十三') == 0 and _gloss._num('二十三') == 23)

# 7. 复审返工回归：UNC 锁路径一致 + JsonStore 顶层类型校验 + 截断 WAV + _batches 兄弟中止 + mark_launched 幂等
if os.name == 'nt':
    _lp1 = store.canonical_path(r'C:\Users\Demo\AppData\Roaming\猛人学习\settings.json')
    _lp2 = store.canonical_path(r'\\localhost\C$\Users\Demo\AppData\Roaming\猛人学习\settings.json')
    check('JsonStore：C:\\ 与 \\\\localhost\\C$ 算出完全一致的锁路径键', _lp1 == _lp2, (_lp1, _lp2))

_bad_top = TMP / 'bad_top.json'
_bad_top_st = store.JsonStore(_bad_top, dict, backup=True, error_cls=config.DataError, lock_dir=TMP / 'locks')
_bad_top_st.write({'ok': 1})
_bad_top_st.write({'ok': 2})  # 生成 .bak（含 {'ok': 1}）
_bad_top.write_text('null', encoding='utf-8')
_bad_top_st.invalidate()
check('JsonStore：顶层写坏成 null 时回退读取 .bak', _bad_top_st.read() == {'ok': 1})
_bad_top.with_name(_bad_top.name + '.bak').unlink(missing_ok=True)
_bad_top_st.invalidate()
_top_err = False
try:
    _bad_top_st.read()
except config.DataError:
    _top_err = True
check('JsonStore：顶层写坏成 null 且无 .bak 时抛 DataError', _top_err)

# 截断 WAV（header 声明 30 秒，实际仅 3 秒 PCM）：_iter_wav_chunks 不抛 ValueError
import struct as _struct  # noqa: E402
_trunc_wav = TMP / 'truncated.wav'
_pcm_3s = b'\x00\x00' * (local_asr.SR * 3)
_fake_data_sz = local_asr.SR * 30 * 2
_hdr = b'RIFF' + _struct.pack('<I', 36 + _fake_data_sz) + b'WAVEfmt ' + _struct.pack('<IHHIIHH', 16, 1, 1, local_asr.SR, local_asr.SR * 2, 2, 16) + b'data' + _struct.pack('<I', _fake_data_sz)
_trunc_wav.write_bytes(_hdr + _pcm_3s)
_t_chunks = list(local_asr._iter_wav_chunks(_trunc_wav))
check('local_asr._iter_wav_chunks：截断 WAV 不抛 ValueError 且产出全部实际样本',
      len(_t_chunks) == 1 and len(_t_chunks[0][3]) == local_asr.SR * 3, [(a, b, len(c)) for a, b, _, c, _, _ in _t_chunks])

# llm._batches 单批异常时通过 stop 立即中止兄弟批次
_sibling_stopped = _th.Event()


def _batch_work(b, stop):
    if b[0] == 0:
        raise llm.LlmError('首批失败')
    if stop.wait(3.0):
        _sibling_stopped.set()
    return {}


_batch_raised = False
try:
    llm._batches([0, 1, 2], 1, 3, _batch_work, _th.Event(), lambda *a: None, lambda *a: None, '测试')
except llm.LlmError:
    _batch_raised = True
check('llm._batches：单批异常立即置位 stop 中止兄弟批次', _batch_raised and _sibling_stopped.wait(2.0))

# update.mark_launched 幂等：正在下载新更新（_clean_cancel 已置位）时不误删工作目录
_uw_keep = update.work_dir
_uw_dir = TMP / 'upd_idempotent'
_uw_dir.mkdir(exist_ok=True)
(_uw_dir / 'downloading.part').write_bytes(b'abc')
update.work_dir = lambda: _uw_dir
try:
    update._launched_once = False
    update._clean_cancel.set()
    update.mark_launched()
    update.mark_launched()
    time.sleep(0.2)
    check('update.mark_launched：下载中（_clean_cancel 置位）且重入时不误删工作目录',
          (_uw_dir / 'downloading.part').exists() and update._clean_cancel.is_set())
finally:
    update.work_dir = _uw_keep
    update._clean_cancel.clear()

# ------------------------------------------------------------ 里程碑 2 专项测试 ----
# 1. 里程碑 1 遗留 3 个边角点修复验证
from core import store as _store, chatgpt_auth as _cg_auth, codex_auth as _cx_auth  # noqa: E402
check('canonical_path：支持 \\\\localhost\\C$ 且不误转非字母盘符',
      _store.canonical_path(r'\\localhost\C$') == _store.canonical_path('C:\\')
      and _store.canonical_path(r'\\localhost\1$\abc') != _store.canonical_path('1:\\abc'))
_cg_login = _cg_auth._Login(1455)
_cg_login.code, _cg_login.done = 'ok_code', True
check('chatgpt_auth._Login.accept：done 时跳过写入防止误覆盖',
      _cg_login.accept('/auth/callback?error=access_denied') is True and _cg_login.error is None and _cg_login.code == 'ok_code')
_cx_login = _cx_auth._Login()
_cx_login.code, _cx_login.exchanging = 'ok_code2', True
check('codex_auth._Login.accept：exchanging 时跳过写入防止误覆盖',
      _cx_login.accept('/auth/callback?error=access_denied') is True and _cx_login.error is None and _cx_login.code == 'ok_code2')

# 2. retriever 本地检索引擎：术语加权、停用词抗干扰、英文完整匹配、追问衰减、重叠滑窗合并、缓存命中
from core import retriever  # noqa: E402
_r_items = [
    {'id': 1, 'text': '今天我们来讲一下怎么看天气和心情的变化，其实大家不用太在意'},
    {'id': 2, 'text': '这是关于 峰级线 和 ema20 的核心战法，突破后回踩确认'},
    {'id': 3, 'text': '普通趋势线也可以作为辅助参考'},
]
_r_hits = mentor.rank('请问老师怎么用 ema20 和峰级线', _r_items, lambda x: x['text'], 2, terms={'峰级线', 'ema20'})
check('retriever：术语加权 + 停用词过滤 + 英文完整词匹配',
      bool(_r_hits) and _r_hits[0]['id'] == 2, _r_hits)
_r_decay = mentor.rank([('均线斜率', 1.0), ('天气心情', 0.3)], [
    {'id': 'a', 'text': '天气心情很好'},
    {'id': 'b', 'text': '均线斜率决定趋势强弱'},
], lambda x: x['text'], 1)
check('retriever：多轮追问权重衰减（1.0 vs 0.3）优先命中当前问题', _r_decay and _r_decay[0]['id'] == 'b', _r_decay)
_r_segs = [{'start': float(i * 10), 'end': float(i * 10 + 9), 'text': f'第{i}句。'} for i in range(8)]
_r_wins = retriever.build_windows('S01', _r_segs, window_sec=45.0, step_sec=30.0)
_r_merged = retriever.merge_windows(_r_wins[:2])
check('retriever：45s/30s 重叠滑窗切片与合并去重',
      len(_r_wins) >= 2 and _r_wins[1]['start'] >= 30.0 and len(_r_merged) == 1 and _r_merged[0]['text'].count('第3句。') == 1,
      (_r_wins, _r_merged))
_t_bm0 = time.perf_counter()
_ = retriever.rank('峰级线 ema20', _r_items, lambda x: x['text'], 2, terms={'峰级线'}, cache_key='bm25_test')
_t_bm1 = (time.perf_counter() - _t_bm0) * 1000.0
check(f'retriever：倒排表缓存检索耗时 < 10ms（{_t_bm1:.2f}ms）', _t_bm1 < 10.0)

# 3. jobs TTL 回收与 poll_grace 保护 + distill/roundtable _running 清理
_j1 = jobs.start('test_ttl', lambda j: {'ok': 1})
_j2 = jobs.start('test_grace', lambda j: {'ok': 2})
time.sleep(0.15)
with _j1.lock:
    _j1.finished_at = time.monotonic() - 700.0
    _j1.last_polled_at = time.monotonic() - 100.0
with _j2.lock:
    _j2.finished_at = time.monotonic() - 700.0
    _j2.last_polled_at = time.monotonic()  # 刚被轮询过，受 poll_grace 保护
jobs.prune(ttl=600.0, max_finished=100, poll_grace=30.0)
check('jobs.prune：过期未轮询任务被回收，刚轮询过的终态任务保留',
      jobs.get(_j1.id) is None and jobs.get(_j2.id) is not None)

# 4. config.set_position 防抖 + flush_positions 落盘
_pos_p = str(MEDIA / '演示视频.mp4')
config.flush_positions()
_pos_before = config.POSITIONS_FILE.read_text(encoding='utf-8') if config.POSITIONS_FILE.exists() else '{}'
config.set_position(_pos_p, 77.5, 120.0)
check('config.set_position：写入后内存立即生效、防抖期未立即重写磁盘',
      config.get_position(_pos_p) == 77.5
      and (config.POSITIONS_FILE.read_text(encoding='utf-8') if config.POSITIONS_FILE.exists() else '{}') == _pos_before)
config.flush_positions()
check('config.flush_positions：强制落盘后磁盘已保存最新进度',
      json.loads(config.POSITIONS_FILE.read_text(encoding='utf-8'))[os.path.abspath(_pos_p).lower()]['t'] == 77.5)

# 5. log.SecretMaskFilter & _MaskingFormatter 密钥打码（含 traceback）
import logging as _logging, io as _io  # noqa: E402,E401
from core.log import SecretMaskFilter, _MaskingFormatter  # noqa: E402
_sio = _io.StringIO()
_sh = _logging.StreamHandler(_sio)
_sh.setFormatter(_MaskingFormatter('%(message)s', extra_secrets=('my-custom-secret-998877',)))
_sh.addFilter(SecretMaskFilter(extra_secrets=('my-custom-secret-998877',)))
_tlog = _logging.getLogger('mengren.mask_test')
_tlog.propagate = False
_tlog.handlers[:] = [_sh]
_tlog.setLevel(_logging.INFO)
_tlog.info('key=sk-1234567890abcdef12345678 custom=my-custom-secret-998877')
try:
    raise RuntimeError('Bearer secret_token_abcdef1234567890')
except RuntimeError:
    _tlog.exception('异常含密钥')
_masked_out = _sio.getvalue()
check('log.SecretMaskFilter：普通日志与异常堆栈里的密钥均已脱敏',
      'sk-1234567890abcdef12345678' not in _masked_out
      and 'my-custom-secret-998877' not in _masked_out
      and 'secret_token_abcdef1234567890' not in _masked_out
      and '••••' in _masked_out, _masked_out)

# 6. events.py 150ms 节流合并、mark_closing 停推、异常静默降级
from core import events  # noqa: E402
_ev_calls = []


class _FakeWin:
    def evaluate_js(self, js):
        _ev_calls.append(js)


events.attach(_FakeWin())
events.emit('job.items', {'id': 'j1', 'items': ['a']}, key='j1')
events.emit('job.items', {'id': 'j1', 'items': ['b', 'c']}, key='j1')
time.sleep(0.28)
check('events：150ms 节流合并同 key 的 items 列表',
      len(_ev_calls) == 1 and '"items": ["a", "b", "c"]' in _ev_calls[0], _ev_calls)
events.mark_closing()
_ev_before = len(_ev_calls)
events.emit('job.progress', {'id': 'j1', 'progress': 0.9}, key='j1', immediate=True)
time.sleep(0.1)
check('events.mark_closing：置位后立即停止推送', len(_ev_calls) == _ev_before)
events.stop()

# 7. media.silences numpy 实现与取消 + frames.grab(crop) Pillow 裁剪不调 ffmpeg
import wave as _wave, numpy as _np  # noqa: E402,E401
_sil_wav = TMP / 'sil_test.wav'
_sr = 16000
_tone = (_np.sin(2 * _np.pi * 440 * _np.arange(_sr) / _sr) * 12000).astype(_np.int16)
_zero = _np.zeros(_sr, dtype=_np.int16)
_pcm = _np.concatenate([_tone, _zero, _tone])
with _wave.open(str(_sil_wav), 'wb') as _wf:
    _wf.setnchannels(1)
    _wf.setsampwidth(2)
    _wf.setframerate(_sr)
    _wf.writeframes(_pcm.tobytes())
_mids = media.silences(_sil_wav)
check('media.silences：numpy 检出中间静音段中点约 1.5s', bool(_mids) and any(1.2 <= m <= 1.8 for m in _mids), _mids)
_sil_cancel = threading.Event()
_sil_cancel.set()
_sil_cancelled = False
try:
    media.silences(_sil_wav, cancel=_sil_cancel)
except media.MediaError as _e:
    _sil_cancelled = _e.code == 'cancelled' or '取消' in str(_e)
check('media.silences：支持 cancel 立即中断', _sil_cancelled)

_orig_media_run = media.run
_ff_called = [0]


def _no_ff_run(*a, **k):
    _ff_called[0] += 1
    return _orig_media_run(*a, **k)


_full_shot = frames.grab(mp4, 3.0)  # 先确保整图已缓存
media.run = _no_ff_run
try:
    _crop_pil = frames.grab(mp4, 3.0, crop=[0.1, 0.1, 0.6, 0.6])
finally:
    media.run = _orig_media_run
check('frames.grab(crop)：Pillow 直接裁剪已缓存整图，0 次调用 ffmpeg',
      _crop_pil.is_file() and _crop_pil.stat().st_size > 0 and _ff_called[0] == 0, (_crop_pil, _ff_called[0]))

# 8. ppocr 常驻 worker JSONL 协议 & 异常退出自动拉起重试（mock）
from core import ppocr  # noqa: E402
_pp_in = _io.StringIO(json.dumps({'cmd': 'ping'}) + '\n' + json.dumps({'img': 'fake.png'}) + '\n' + json.dumps({'cmd': 'quit'}) + '\n')
_pp_out = _io.StringIO()
ppocr.serve(idle_timeout=0, stdin=_pp_in, stdout=_pp_out, engine_factory=lambda: (lambda p: type('O', (), {'txts': ['测试'], 'boxes': [[[1, 2], [10, 2], [10, 8], [1, 8]]], 'scores': [0.99]})()))
_pp_lines = [json.loads(x) for x in _pp_out.getvalue().strip().splitlines()]
check('ppocr.serve：JSONL 协议正常响应 ping / img / quit',
      len(_pp_lines) == 3 and _pp_lines[0].get('pong') and _pp_lines[1]['lines'][0]['text'] == '测试' and _pp_lines[2].get('bye'), _pp_lines)

_spawn_cnt = [0]


class _CrashOnceClient(ppocr._WorkerClient):
    def _request_once(self, img_path, timeout):
        _spawn_cnt[0] += 1
        if _spawn_cnt[0] == 1:
            raise RuntimeError('认字进程意外退出')
        return [{'text': '恢复成功', 'box': [0, 0, 10, 10]}]


_cc = _CrashOnceClient()
_cc_res = _cc.recognize(Path('x.png'))
check('ppocr._WorkerClient：子进程意外退出时自动拉起重试 1 次成功', _spawn_cnt[0] == 2 and _cc_res[0]['text'] == '恢复成功')

# 9. ocr._WinOcrSession 长驻管道协议（mock 进程）
class _MockPipeProc:
    def __init__(self):
        self.stdin = _io.StringIO()
        self.stdout = _io.StringIO(json.dumps({'ok': True, 'w': 100, 'h': 50, 'lines': [{'text': '一页', 'words': [{'x': 1, 'y': 1, 'w': 10, 'h': 10}]}]}) + '\n')
        self.stderr = _io.StringIO()

    def poll(self):
        return None

    def wait(self, timeout=None):
        return 0

    def kill(self):
        pass


_sess = ocr._WinOcrSession('zh-Hans-CN', proc_factory=lambda lang: _MockPipeProc())
_sess_r = _sess.recognize_page(Path('p0001.png'))
_sess.close()
check('ocr._WinOcrSession：单次长驻管道识别单页 JSON 返回正确', _sess_r['w'] == 100 and _sess_r['lines'][0]['text'] == '一页', _sess_r)

# 10. llm Prompt Caching 跨批前缀一致 & Claude/Gemini _record_usage
_seen_users = []
_orig_complete = _llm.complete


def _cap_complete(settings, name, messages, json_mode=False, cancel=None):
    _seen_users.append(messages[1]['content'])
    return json.dumps({'译文': {str(i): f'译{i}' for i in range(60)}}, ensure_ascii=False)


_llm.complete = _cap_complete
try:
    _segs_pc = [(i, f'Line {i}') for i in range(45)]
    _llm.translate_all(config.load(), 'openai', _segs_pc, '缓存课', {'name': '测试老师', 'terms': 'Alpha, Beta'}, threading.Event(), lambda *a: None, lambda *a: None)
finally:
    _llm.complete = _orig_complete
check('llm Prompt Caching：跨批消息静态前缀完全字节一致',
      len(_seen_users) == 2 and _seen_users[0].split('---\n', 1)[0] == _seen_users[1].split('---\n', 1)[0], _seen_users)

_u_sink = []
_us_cfg = copy.deepcopy(config.load())
_us_cfg['_usage'] = _u_sink
_us_cfg['_task'] = 'summary'
_llm._record_usage(_us_cfg, 'claude', {'input_tokens': 100, 'output_tokens': 25, 'cache_read_input_tokens': 40})
_llm._record_usage(_us_cfg, 'gemini', {'promptTokenCount': 200, 'candidatesTokenCount': 30, 'cachedContentTokenCount': 50, 'thoughtsTokenCount': 10})
check('llm._record_usage：补齐 Claude 与 Gemini 用量及缓存命中记录',
      len(_u_sink) == 2 and _u_sink[0]['cached'] == 40 and _u_sink[1]['input'] == 200 and _u_sink[1]['reasoning'] == 10 and _u_sink[1]['cached'] == 50, _u_sink)

# 11. distill / roundtable / book 并发不丢写且按序输出
from core import distill as _distill, roundtable as _rt  # noqa: E402
_orig_ext = _distill.extract_lesson


def _fake_ext_fast(job, s, name, x, d, frac):
    time.sleep({'S01': 0.12, 'S02': 0.04, 'S03': 0.01}.get(x['sid'], 0.02))
    return {'说明': '', '观点': [{'内容': x['sid'] + '观点', '条件': '—', '出处': '00:01', '类型': '观点', '说得很满': False}],
            '自述': [], '术语': [], '实践': [], '存疑': []}


_distill.extract_lesson = _fake_ext_fast
library.add_files([str(MEDIA / '演示视频.mp4')])
_dm = _distill.create('并发老师', [str(MEDIA / '演示视频.mp4')])
_dm2_v = TMP / 'distill_v2.mp4'
_dm3_v = TMP / 'distill_v3.mp4'
shutil.copy(MEDIA / '演示视频.mp4', _dm2_v)
shutil.copy(MEDIA / '演示视频.mp4', _dm3_v)
for _dv in (_dm2_v, _dm3_v):
    docs.save(str(_dv), {'version': 1, 'media': str(_dv), 'title': _dv.stem, 'duration': 40,
                         'segments': [{'start': 0.0, 'end': 2.0, 'text': '讲了一个核心观点', 'tr': ''}]})
    library.add_files([str(_dv)])
_distill.add_lessons(_dm['id'], [str(_dm2_v), str(_dm3_v)])
_orig_stream_d = _llm.stream
_llm.stream = lambda *a, **k: iter(['## 一、一句话\n\n测试\n## 二、他是谁\n\n测试（S01-01）'])
try:
    _dj = jobs.start('distill_conc', lambda j: _distill.run(_dm['id'], j))
    _t_dj = time.time() + 15.0
    while _dj.status == 'running' and time.time() < _t_dj:
        time.sleep(0.05)
    _dst = _distill.load_state(_dm['id'])
finally:
    _distill.extract_lesson = _orig_ext
    _llm.stream = _orig_stream_d
check('distill：3节并发提取不丢写且保持 S01/S02/S03 顺序',
      _dj.status == 'done' and [x['sid'] for x in _dst['lessons'] if x.get('data')] == ['S01', 'S02', 'S03'], _dj.error)

# roundtable 主题蒸馏并发按原老师顺序合并
_dm_b = _distill.create('并发老师B', [str(_dm2_v)])
for _m_item in (_dm, _dm_b):
    _f_item = Path(_m_item['folder'])
    _f_item.mkdir(parents=True, exist_ok=True)
    (_f_item / '01、观点库（逐节提取）.md').write_text(
        '| 编号 | 课程 | 笔记 |\n| --- | --- | --- |\n| S01 | 课 | [[课]] |\n\n'
        '| 编号 | 观点 | 条件 / 边界 | 出处 | 类型 |\n| --- | --- | --- | --- | --- |\n'
        '| S01-01 | 风险控制是交易第一原则。 | — | S01 00:01 | 观点 |\n', encoding='utf-8')
    (_f_item / '03、老师画像（对话用）.md').write_text('# 画像\n', encoding='utf-8')
_orig_stream_rt = _llm.stream
_llm.stream = lambda s, n, msgs, *a, **kw: iter([
    '### 他的主要观点\n\n- 风险控制［S01-01］' if '主题蒸馏」的第一步' in str(msgs[0]['content']) else '## 一、一句话\n\n主题合并结论。\n\n## 二、每位老师怎么说\n\n### 并发老师\n\n好'
])
try:
    _rt_res = _rt.start_topic('风险控制', [_dm['id'], _dm_b['id']], _rt.TOPIC_FOLDERS[0])
    _t_rt = time.time() + 15.0
    while _rt.running(_rt_res['topic']['id']) and time.time() < _t_rt:
        time.sleep(0.05)
    _rt_doc = _rt.get_topic(_rt_res['topic']['id'])
finally:
    _llm.stream = _orig_stream_rt
check('roundtable：主题蒸馏多老师并发整理并按原顺序合并完成',
      _rt_doc['topic']['done'] is True and '主题合并结论' in _rt_doc['text'], _rt_doc)

# 12. AppError 结构化错误分类 + bridge 懒加载与非 dict 入参兜底
from core.errors import AppError  # noqa: E402
_err_c = tasks.classify(AppError('quota', '自定义限额', retryable=False))
check('AppError：tasks.classify 优先读取结构化 code 与 retryable', _err_c[:2] == ('quota', False))
_bad_body_res = api.call('settings', ['not', 'a', 'dict'])
check('Api.call：非 dict 入参返回友好中文错误而非崩溃', _bad_body_res['ok'] is False and '参数' in _bad_body_res['error'], _bad_body_res)

_lazy_probe = subprocess.run(
    [sys.executable, '-c',
     'import sys; sys.path.insert(0, r"' + str(ROOT / 'app') + '"); import bridge; '
     'heavy = [m for m in ("requests", "PIL", "core.book", "core.distill", "core.roundtable", "core.local_asr", "core.ocr", "core.shotedit") if m in sys.modules]; '
     'print(",".join(heavy))'],
    capture_output=True, text=True, encoding='utf-8',
)
check('bridge 懒加载：导入 bridge 后未加载任何重型核心模块',
      _lazy_probe.returncode == 0 and _lazy_probe.stdout.strip() == '', _lazy_probe.stdout)

# 13. 复审返工专项回归测试
# (1) ppocr.serve() 真实子进程匿名管道：fd=1 噪声隔离 + 0.5s 空闲准时自动退出
_pp_real_code = (
    f"import os, sys\n"
    f"sys.path.insert(0, {str(ROOT / 'app')!r})\n"
    "from core import ppocr\n"
    "def _eng():\n"
    "    os.write(1, b'cpp_noise_during_ocr\\n')\n"
    "    return lambda p: type('O', (), {'txts': ['ok'], 'boxes': [[[0,0],[5,0],[5,5],[0,5]]], 'scores': [0.9]})()\n"
    "sys.exit(ppocr.serve(idle_timeout=0.5, engine_factory=_eng))\n"
)
_pp_t0 = time.monotonic()
_pp_sub = subprocess.Popen(
    [sys.executable, '-c', _pp_real_code],
    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    text=True, encoding='utf-8', errors='replace',
)
_pp_sub.stdin.write(json.dumps({'cmd': 'ping'}) + '\n')
_pp_sub.stdin.flush()
_pp_ping_line = _pp_sub.stdout.readline().strip()
_pp_sub.stdin.write(json.dumps({'img': 'fake.png'}) + '\n')
_pp_sub.stdin.flush()
_pp_ocr_line = _pp_sub.stdout.readline().strip()
_pp_rc = _pp_sub.wait(timeout=4.0)
_pp_elapsed = time.monotonic() - _pp_t0
_pp_err = _pp_sub.stderr.read()
_pp_sub.stdin.close()
_pp_sub.stdout.close()
_pp_sub.stderr.close()
check('ppocr.serve 真实管道：fd=1 噪声不破坏 JSONL 且 Windows 空闲 0.5s 准时退出',
      _pp_rc == 0 and _pp_elapsed < 3.5
      and json.loads(_pp_ping_line).get('pong') is True
      and json.loads(_pp_ocr_line)['lines'][0]['text'] == 'ok'
      and 'cpp_noise_during_ocr' in _pp_err,
      (_pp_rc, _pp_elapsed, _pp_ping_line, _pp_ocr_line, _pp_err))

# (2) log.py：settings.json 损坏 + .bak 存在时打日志不递归不挂死，且 update_known_secrets 生效
_bak_file = config.SETTINGS_FILE.with_name(config.SETTINGS_FILE.name + '.bak')
_orig_settings_bytes = config.SETTINGS_FILE.read_bytes()
_bak_file.write_bytes(_orig_settings_bytes)
config.SETTINGS_FILE.write_bytes(b'{CORRUPTED_JSON_FOR_LOG_TEST')
try:
    from core import log as _log_mod  # noqa: E402
    _log_mod.update_known_secrets({'providers': {'openai': {'key': 'sk-test-log-secret-999999'}}})
    _loaded_from_bak = config.load()
    _sio_rec = _io.StringIO()
    _sh_rec = _logging.StreamHandler(_sio_rec)
    _sh_rec.setFormatter(_MaskingFormatter('%(message)s'))
    _sh_rec.addFilter(SecretMaskFilter())
    _rlog = _logging.getLogger('mengren.rec_test')
    _rlog.propagate = False
    _rlog.handlers[:] = [_sh_rec]
    _rlog.setLevel(_logging.INFO)
    _rlog.info('secret=sk-test-log-secret-999999')
    check('log.py：settings.json 损坏走 .bak 恢复不递归挂死且新密钥脱敏生效',
          isinstance(_loaded_from_bak, dict) and 'sk-test-log-secret-999999' not in _sio_rec.getvalue()
          and '••••9999' in _sio_rec.getvalue(), _sio_rec.getvalue())
finally:
    config.SETTINGS_FILE.write_bytes(_orig_settings_bytes)
    _bak_file.unlink(missing_ok=True)
    config.load()

# (3) retriever：跨边界不丢句 + 英文空格不粘连 + 纯英文短术语不误匹配 + book 重跑 OCR 刷新索引
_bnd_segs = [
    {'start': 0.0, 'end': 20.0, 'text': 'Hello world.'},
    {'start': 25.0, 'end': 50.0, 'text': 'Middle lost check.'},
    {'start': 50.0, 'end': 60.0, 'text': 'Final word.'},
]
_bnd_wins = retriever.build_windows('S99', _bnd_segs, window_sec=45.0, step_sec=30.0)
_tok_short = retriever.tokenize('market analysis', terms={'ma'})
_pa_hits = retriever.rank('price action', [
    {'id': 1, 'text': 'today we discuss price and other action items separately'},
    {'id': 2, 'text': 'this lesson teaches Price Action setup in detail'},
], lambda x: x['text'], 1, terms={'price action'})
check('retriever：跨 45s 边界不丢句、英文段间补空格不粘连、多词英文术语 price action 命中且 ma 不误匹配 market',
      len(_bnd_wins) == 2
      and _bnd_wins[0]['text'] == 'Hello world.'
      and _bnd_wins[1]['text'] == 'Middle lost check. Final word.'
      and 'ma' not in _tok_short and 'market' in _tok_short
      and _pa_hits and _pa_hits[0]['id'] == 2,
      (_bnd_wins, _tok_short, _pa_hits))

_ocr_book_p = TMP / '《重跑OCR刷新》作者.pdf'
_ocr_book_p.write_bytes(b'%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n')
_ocr_info_1 = {'kind': 'pdf', 'pages': [{'n': 1, 'text': '旧文字层内容：传统趋势分析方法。' + 'x' * 80}], 'toc': [], 'shift': 0}
_ocr_doc_1 = {'media': str(_ocr_book_p), 'title': '重跑OCR刷新', 'chapters': [{'title': '一章', 'start': 1, 'end': 1, 'md': '笔记'}], 'overview': ''}
_msgs_1 = book.chat_messages(_ocr_info_1, _ocr_doc_1, 'book', 0, [{'role': 'user', 'content': '量子纠缠'}])
_ocr_book_p.write_bytes(b'%PDF-1.4\n1 0 obj<<>>endobj\n%% updated ocr\ntrailer<<>>\n%%EOF\n')
_st_ocr = os.stat(_ocr_book_p)
os.utime(_ocr_book_p, ns=(_st_ocr.st_atime_ns, _st_ocr.st_mtime_ns + 2_000_000_000))
_ocr_info_2 = {'kind': 'pdf', 'pages': [{'n': 1, 'text': '新OCR识别结果：量子纠缠交易模型详解。' + 'y' * 80}], 'toc': [], 'shift': 0}
_msgs_2 = book.chat_messages(_ocr_info_2, _ocr_doc_1, 'book', 0, [{'role': 'user', 'content': '量子纠缠'}])
check('book.chat_messages：重跑 OCR 改变文件 mtime/size 后索引刷新命中新原文',
      '量子纠缠交易模型详解' not in _msgs_1[0]['content'] and '量子纠缠交易模型详解' in _msgs_2[0]['content'])

# (4) index.py：多线程并发 close_all()/reset() 后旧线程仍可正常读写不乒乓删库
from core import index as _idx_conc  # noqa: E402
_idx_errs = []
_idx_stop = threading.Event()


def _idx_worker(tid_idx):
    try:
        while not _idx_stop.is_set():
            _idx_conc.upsert_media_batch([{
                'path_key': f'k_{tid_idx}',
                'media_path': f'C:/fake/{tid_idx}.mp4',
                'sidecar_path': '',
                'sidecar_mtime_ns': 1,
                'sidecar_size': 10,
                'status_json': '{}',
            }])
            _idx_conc.get_media(f'C:/fake/{tid_idx}.mp4')
    except Exception as ex:  # noqa: BLE001
        _idx_errs.append(repr(ex))


_idx_threads = [threading.Thread(target=_idx_worker, args=(ti,)) for ti in range(3)]
for _t in _idx_threads:
    _t.start()
for _ in range(5):
    time.sleep(0.03)
    _idx_conc.close_all()
_idx_stop.set()
for _t in _idx_threads:
    _t.join(2.0)
check('index.py：多线程并发 close_all() 后旧线程平滑重建连接无异常', not _idx_errs, _idx_errs)

# (4b) index.py：并发写(upsert_media_batch) + load_all_media + reset() 压测无 AB-BA 死锁
_rst_errs = []
_rst_stop = threading.Event()


def _rst_writer(w_id):
    try:
        cnt = 0
        while not _rst_stop.is_set():
            cnt += 1
            _idx_conc.upsert_media_batch([{
                'path_key': f'rk_{w_id}_{cnt % 5}',
                'media_path': f'C:/fake/rst_{w_id}.mp4',
                'sidecar_path': '',
                'sidecar_mtime_ns': cnt,
                'sidecar_size': 20,
                'status_json': '{}',
            }])
            _idx_conc.load_all_media()
    except Exception as ex:  # noqa: BLE001
        _rst_errs.append(repr(ex))


def _rst_resetter():
    try:
        while not _rst_stop.is_set():
            _idx_conc.reset()
            time.sleep(0.015)
    except Exception as ex:  # noqa: BLE001
        _rst_errs.append(repr(ex))


_rst_threads = [threading.Thread(target=_rst_writer, args=(i,)) for i in range(3)] + [threading.Thread(target=_rst_resetter)]
for _t in _rst_threads:
    _t.start()
time.sleep(0.4)
_rst_stop.set()
_all_joined = True
for _t in _rst_threads:
    _t.join(5.0)
    if _t.is_alive():
        _all_joined = False
_idx_conc.upsert_media_batch([{
    'path_key': _idx_conc._key('C:/fake/rst_after.mp4'),
    'media_path': 'C:/fake/rst_after.mp4',
    'sidecar_path': '',
    'sidecar_mtime_ns': 1,
    'sidecar_size': 1,
    'status_json': '{"ok":1}',
}])
_after_row = _idx_conc.get_media('C:/fake/rst_after.mp4')
check('index.py：并发写与 reset() 压测 5 秒内全部完成无 AB-BA 死锁且库可读写',
      _all_joined and not _rst_errs and _after_row is not None and _after_row['status_json'] == '{"ok":1}',
      (_all_joined, _rst_errs, _after_row))

# (5) events.py：bgqueue.changed 合并时直接覆盖而非拼接 items
_bg_ev_calls = []


class _BgFakeWin:
    def evaluate_js(self, js):
        _bg_ev_calls.append(js)


events.attach(_BgFakeWin())
events.emit('bgqueue.changed', {'items': [{'id': '1'}], 'paused': False}, key='bgqueue')
events.emit('bgqueue.changed', {'items': [{'id': '2'}], 'paused': True}, key='bgqueue')
time.sleep(0.28)
events.stop()
check('events：bgqueue.changed 全量快照合并时覆盖而非拼接',
      len(_bg_ev_calls) == 1 and '"id": "1"' not in _bg_ev_calls[0] and '"id": "2"' in _bg_ev_calls[0] and '"paused": true' in _bg_ev_calls[0],
      _bg_ev_calls)

_bg_item_ev_calls = []


class _BgItemFakeWin:
    def evaluate_js(self, js):
        _bg_item_ev_calls.append(js)


events.attach(_BgItemFakeWin())
events.emit('bg.items', {'id': 'j1', 'path': 'a.mp4', 'items': [{'seq': 1, 'item': {'kind': 'cue'}}]}, key='j1')
events.emit('bg.items', {'id': 'j1', 'path': 'a.mp4', 'items': [{'seq': 2, 'item': {'kind': 'cue'}}]}, key='j1')
time.sleep(0.28)
events.stop()
check('events：bg.items 增量推送合并时拼接 items 而非覆盖',
      len(_bg_item_ev_calls) == 1 and '"seq": 1' in _bg_item_ev_calls[0] and '"seq": 2' in _bg_item_ev_calls[0],
      _bg_item_ev_calls)

# (6) tasks.classify：MediaError / AuthError / BookError / OcrError 分类回归
_c_ff = tasks.classify(media.MediaError('找不到 ffmpeg，请先安装 ffmpeg', code='config'))
_c_ff_plain = tasks.classify(media.MediaError('找不到 ffmpeg，请先安装 ffmpeg'))
_c_auth_net = tasks.classify(_cg_auth.AuthError('连接 OpenAI 登录服务失败：timeout'))
_c_codex_net = tasks.classify(_cx_auth.AuthError('连接 OpenAI 登录服务失败：timeout'))
_c_book_c = tasks.classify(book.BookError('已取消', code='cancelled'))
_c_ocr_c = tasks.classify(ocr.OcrError('已取消'))
check('tasks.classify：MediaError/AuthError/BookError/OcrError 分类正确不回归',
      _c_ff[:2] == ('config', False)
      and _c_ff_plain[:2] == ('config', False)
      and _c_auth_net[:2] == ('network', True)
      and _c_codex_net[:2] == ('network', True)
      and _c_book_c[:2] == ('cancelled', False)
      and _c_ocr_c[:2] == ('cancelled', False),
      (_c_ff, _c_ff_plain, _c_auth_net, _c_codex_net, _c_book_c, _c_ocr_c))

# (7) llm.py：Claude requests 直连 + cache_control + SSE usage 汇总 + refusal + 错误码 + list_models
_cl_captured = []
_cl_stream_sink = []
_orig_cl_post = _llm._post_stream
_orig_cl_get = _llm.requests.get


class _FakeClaudeSSEResp:
    def __init__(self, events, closed_flag=None):
        self._lines = ['data: ' + json.dumps(ev, ensure_ascii=False) for ev in events]
        self._closed_flag = closed_flag

    def __enter__(self):
        return self

    def __exit__(self, *a):
        if self._closed_flag is not None:
            self._closed_flag[0] = True
        return False

    def iter_lines(self, decode_unicode=True):
        return iter(self._lines)


def _fake_cl_post(url, name, settings, cancel=None, **kw):
    _cl_captured.append((url, kw.get('headers'), kw.get('json')))
    return _FakeClaudeSSEResp([
        {'type': 'message_start', 'message': {'usage': {'input_tokens': 50, 'cache_creation_input_tokens': 300, 'cache_read_input_tokens': 650, 'output_tokens': 1}}},
        {'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': '{"译文": '}},
        {'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': '{"0": "你好"}}'}},
        {'type': 'message_delta', 'delta': {'stop_reason': 'end_turn'}, 'usage': {'input_tokens': 0, 'cache_creation_input_tokens': 0, 'output_tokens': 40}},
        {'type': 'message_stop'},
    ])


_cl_cfg = copy.deepcopy(config.load())
_cl_cfg['providers']['claude']['key'] = 'sk-ant-fake-test-key-123456'
_cl_cfg['providers']['claude']['chat_model'] = 'claude-sonnet-4'
_cl_cfg['_usage'] = _cl_stream_sink
_llm._post_stream = _fake_cl_post
try:
    _tr_res_cl = _llm.translate_batch(_cl_cfg, 'claude', [(0, 'Hello')], '测试课', {'name': '师', 'terms': 'Alpha'})
finally:
    _llm._post_stream = _orig_cl_post

_cl_url, _cl_hdr, _cl_body = _cl_captured[0] if _cl_captured else ('', {}, {})
_cl_msg_blocks = (_cl_body.get('messages') or [{}])[0].get('content', [])
check('llm(claude)：requests 直连注入 cache_control 且 SSE message_start+message_delta 用量准确汇总',
      _tr_res_cl == {0: '你好'}
      and _cl_url == 'https://api.anthropic.com/v1/messages'
      and (_cl_hdr or {}).get('x-api-key') == 'sk-ant-fake-test-key-123456'
      and (_cl_hdr or {}).get('anthropic-version') == '2023-06-01'
      and _cl_body.get('stream') is True
      and isinstance(_cl_msg_blocks, list)
      and _cl_msg_blocks[0].get('cache_control') == {'type': 'ephemeral'}
      and len(_cl_stream_sink) == 1
      and _cl_stream_sink[0]['input'] == 1000
      and _cl_stream_sink[0]['cached'] == 650
      and _cl_stream_sink[0]['output'] == 40,
      (_cl_captured, _cl_stream_sink))

# Claude refusal / SSE error / cancel / list_models
_cl_err_cases = []
for _et, _want_code, _want_retry in [
    ('authentication_error', 'auth', False),
    ('permission_error', 'auth', False),
    ('not_found_error', 'model', False),
    ('rate_limit_error', 'quota', False),
    ('overloaded_error', 'overloaded', True),
    ('api_error', 'service', False),
]:
    _llm._post_stream = lambda *a, _et=_et, **kw: _FakeClaudeSSEResp([{'type': 'error', 'error': {'type': _et, 'message': 'err ' + _et}}])
    try:
        list(_llm.stream(_cl_cfg, 'claude', [{'role': 'user', 'content': 'hi'}]))
    except _llm.LlmError as _e:
        _cl_err_cases.append((_et, _e.code, _e.retryable) == (_et, _want_code, _want_retry))
    finally:
        _llm._post_stream = _orig_cl_post

_llm._post_stream = lambda *a, **kw: _FakeClaudeSSEResp([
    {'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': '部分回答'}},
    {'type': 'message_delta', 'delta': {'stop_reason': 'refusal'}, 'usage': {'output_tokens': 5}},
])
try:
    _refusal_out = ''.join(_llm.stream(_cl_cfg, 'claude', [{'role': 'user', 'content': 'hi'}]))
finally:
    _llm._post_stream = _orig_cl_post

_cl_closed = [False]
_cl_ev = threading.Event()
def _fake_cl_cancel(*a, **kw):
    _cl_ev.set()
    return _FakeClaudeSSEResp([{'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': '不应输出'}}], closed_flag=_cl_closed)
_llm._post_stream = _fake_cl_cancel
try:
    _cancel_out = list(_llm.stream(_cl_cfg, 'claude', [{'role': 'user', 'content': 'hi'}], cancel=_cl_ev))
finally:
    _llm._post_stream = _orig_cl_post

_cl_models_req = []
def _fake_cl_models_get(url, params=None, headers=None, timeout=None, proxies=None):
    _cl_models_req.append((url, params, headers))
    return type('R', (), {
        'status_code': 200,
        'text': '{}',
        'json': staticmethod(lambda: {'data': [{'id': 'claude-sonnet-4', 'display_name': 'Claude Sonnet 4'}, {'id': 'claude-haiku-4'}]}),
    })()
_llm.requests.get = _fake_cl_models_get
try:
    _cl_models = _llm.list_models(_cl_cfg, 'claude')
finally:
    _llm.requests.get = _orig_cl_get

check('llm(claude)：refusal 提示、SSE error 分类、cancel 立即中断与 list_models',
      len(_cl_err_cases) == 6 and all(_cl_err_cases)
      and _refusal_out == '部分回答\n\n（Claude 拒绝回答这个请求）'
      and _cancel_out == [] and _cl_closed[0] is True
      and _cl_models == [{'id': 'claude-sonnet-4', 'name': 'Claude Sonnet 4'}, {'id': 'claude-haiku-4', 'name': 'claude-haiku-4'}]
      and _cl_models_req[0][0] == 'https://api.anthropic.com/v1/models',
      (_cl_err_cases, _refusal_out, _cancel_out, _cl_closed, _cl_models, _cl_models_req))

_oai_bodies = []
_oai_sink = []
_orig_post_stream = _llm._post_stream


def _fake_oai_post(url, name, settings, **kw):
    _oai_bodies.append(kw.get('json'))
    lines = [
        'data: ' + json.dumps({'choices': [{'delta': {'content': '{"译文": {"0": "嗨"}}'}}], 'usage': {'prompt_tokens': 120, 'completion_tokens': 15}}),
        'data: ' + json.dumps({'choices': [], 'usage': {}}),  # 空 usage 绝不能覆盖前面的有效 usage
        'data: [DONE]',
    ]
    class _Resp:
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def iter_lines(self, decode_unicode=True): return iter(lines)
    return _Resp()


_llm._post_stream = _fake_oai_post
_oai_cfg = copy.deepcopy(config.load())
_oai_cfg['providers']['openai']['key'] = 'sk-fake-openai-123456'
_oai_cfg['_usage'] = _oai_sink
try:
    _llm.translate_batch(_oai_cfg, 'openai', [(0, 'Hi')], '测试课', {'name': '师', 'terms': 'Alpha'})
finally:
    _llm._post_stream = _orig_post_stream
check('llm(openai)：请求体不泄漏 _cache_split 且流式空 usage 不覆盖有效用量',
      len(_oai_bodies) == 1
      and all('_cache_split' not in m for m in _oai_bodies[0]['messages'])
      and len(_oai_sink) == 1 and _oai_sink[0]['input'] == 120 and _oai_sink[0]['output'] == 15,
      (_oai_bodies, _oai_sink))

_orig_req_get = _llm.requests.get
_gem_reqs = []
_gem_pages = [
    {'models': [
        {'name': 'models/gemma-3-27b-it', 'displayName': 'Gemma 3', 'supportedGenerationMethods': ['generateContent']},
        {'name': 'models/gemini-1.5-pro', 'displayName': 'Gemini 1.5 Pro', 'supportedGenerationMethods': ['generateContent']},
        {'name': 'models/gemini-2.0-flash-exp', 'displayName': 'Gemini 2.0 Flash Exp', 'supportedGenerationMethods': ['generateContent']},
        {'name': 'models/gemini-flash-latest', 'displayName': 'Gemini Flash Latest', 'supportedGenerationMethods': ['generateContent']},
        {'name': 'models/gemini-pro-latest', 'displayName': 'Gemini Pro Latest', 'supportedGenerationMethods': ['generateContent']},
    ], 'nextPageToken': 'page2'},
    {'models': [
        {'name': 'models/gemini-2.5-pro', 'displayName': 'Gemini 2.5 Pro', 'supportedGenerationMethods': ['generateContent']},
        {'name': 'models/gemini-3.8-flash', 'displayName': 'Gemini 3.8 Flash', 'supportedGenerationMethods': ['generateContent']},
        {'name': 'models/gemini-4-hydrogen', 'displayName': 'Gemini 4 Hydrogen', 'supportedGenerationMethods': ['generateContent']},
        {'name': 'models/gemini-4-neon', 'displayName': 'Gemini 4 Neon', 'supportedGenerationMethods': ['generateContent']},
        {'name': 'models/gemini-4-carbon', 'displayName': 'Gemini 4 Carbon', 'supportedGenerationMethods': ['generateContent']},
    ], 'nextPageToken': 'page2'},  # 故意返回重复 nextPageToken 验证防空转
]


def _fake_gem_get(url, **kw):
    _gem_reqs.append(kw.get('params') or {})
    tok = (kw.get('params') or {}).get('pageToken')
    payload = _gem_pages[1] if tok == 'page2' else _gem_pages[0]
    return type('R', (), {'status_code': 200, 'json': lambda self=None, p=payload: p, 'text': ''})()


_llm.requests.get = _fake_gem_get
try:
    _gem_cfg = copy.deepcopy(config.load())
    _gem_cfg['providers']['gemini']['key'] = 'AIzaSyFakeKeyForTest1234567890'
    _gem_models = _llm.list_models(_gem_cfg, 'gemini')
finally:
    _llm.requests.get = _orig_req_get
_gem_ids = [m['id'] for m in _gem_models]
check('llm.list_models(gemini)：params 分页防重复空转，4代/3.8/-latest 主力排前且 exp/gemma 靠后',
      len(_gem_reqs) == 2
      and _gem_ids[:6] == ['gemini-4-carbon', 'gemini-4-neon', 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-pro-latest', 'gemini-flash-latest']
      and _gem_ids.index('gemini-2.5-pro') < _gem_ids.index('gemini-1.5-pro') < _gem_ids.index('gemini-2.0-flash-exp') < _gem_ids.index('gemma-3-27b-it'),
      (_gem_reqs, _gem_ids))

# (8) ocr._WinOcrSession：真实 Python 子进程管道（stderr >16KB 不死锁、null JSON 包装为 OcrError 并回收、close(kill=True) 回收）
_ocr_sub_code = (
    "import json, sys\n"
    "while True:\n"
    "    line = sys.stdin.readline()\n"
    "    if not line or line.strip() == '__QUIT__':\n"
    "        break\n"
    "    for _ in range(20):\n"
    "        sys.stderr.write('STDERR_NOISE_' + 'X' * 1000 + '\\n')\n"
    "    sys.stderr.flush()\n"
    "    if 'page1' in line:\n"
    "        sys.stdout.write(json.dumps({'ok': True, 'w': 100, 'h': 50, 'lines': [{'text': '好', 'words': [{'x': 1, 'y': 1, 'w': 5, 'h': 5}]}]}) + '\\n')\n"
    "    else:\n"
    "        sys.stdout.write('null\\n')\n"
    "    sys.stdout.flush()\n"
)
_real_ocr_procs = []


def _real_ocr_factory(_lang):
    p = subprocess.Popen(
        [sys.executable, '-u', '-c', _ocr_sub_code],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        text=True, encoding='utf-8', errors='replace',
    )
    _real_ocr_procs.append(p)
    return p


_real_sess = ocr._WinOcrSession('zh-Hans-CN', proc_factory=_real_ocr_factory)
_r_ok_ocr = _real_sess.recognize_page(Path('page1.png'))
_null_ocr_err = False
try:
    _real_sess.recognize_page(Path('page2.png'))
except ocr.OcrError:
    _null_ocr_err = True
_proc_after_null = _real_ocr_procs[0].poll()

_kill_sess = ocr._WinOcrSession('zh-Hans-CN', proc_factory=_real_ocr_factory)
_kill_sess.start()
_kill_sess.close(kill=True)
_proc_after_kill = _real_ocr_procs[1].poll()
check('ocr._WinOcrSession 真实管道：stderr >16KB 不死锁、null JSON 抛 OcrError 且 kill 后 wait 回收进程',
      _r_ok_ocr['w'] == 100 and _null_ocr_err and _proc_after_null is not None and _proc_after_kill is not None,
      (_r_ok_ocr, _null_ocr_err, _proc_after_null, _proc_after_kill))

# (9) bridge.Api.call：实例打桩 do_xxx 优先生效
_stub_api = Api()
_stub_api.do_settings = lambda b: {'stubbed': True, 'got': b.get('k')}
_stub_res = _stub_api.call('settings', {'k': 42})
check('Api.call：优先分派实例 __dict__ 中的 do_* 兼容打桩', _stub_res.get('ok') and _stub_res.get('stubbed') is True and _stub_res.get('got') == 42, _stub_res)

# (10) Gemini 思考强度解锁与 thinkingLevel 兼容映射 + thought 过滤
_expected_plan_a = {
    'correct': ('gemini', 'gemini-4-hydrogen', 'low'),
    'translate': ('gemini', 'gemini-3.8-flash', 'low'),
    'cue_translate': ('gemini', 'gemini-3.5-flash-lite', 'low'),
    'summary': ('gemini', 'gemini-4-carbon', 'high'),
    'review': ('gemini', 'gemini-4-carbon', 'high'),
    'terms': ('gemini', 'gemini-4-hydrogen', 'medium'),
    'chat': ('gemini', 'gemini-4-neon', 'high'),
    'book': ('gemini', 'gemini-4-carbon', 'high'),
    'book_chat': ('gemini', 'gemini-4-neon', 'high'),
    'mentor': ('gemini', 'gemini-4-neon', 'high'),
    'distill': ('gemini', 'gemini-4-carbon', 'high'),
}
_plan_a_ok = (
    'gemini' in config.EFFORT_PROVIDERS
    and len(config.GEMINI_PLAN_A) == 11
    and all(
        (config.GEMINI_PLAN_A[k]['provider'], config.GEMINI_PLAN_A[k]['model'], config.GEMINI_PLAN_A[k]['effort']) == v
        for k, v in _expected_plan_a.items()
    )
)
_settings_res = Api().call('settings', {})
check('config.EFFORT_PROVIDERS 包含 gemini 且 GEMINI_PLAN_A 全部 10 项与 Api.settings 一致',
      _plan_a_ok
      and 'gemini' in (_settings_res.get('effort_providers') or [])
      and _settings_res.get('gemini_plan_a') == config.GEMINI_PLAN_A,
      (config.EFFORT_PROVIDERS, config.GEMINI_PLAN_A, _settings_res.get('effort_providers')))

_gem_task_s = config.merge_dict(config.DEFAULTS, {
    'providers': {'gemini': {'key': 'AIza-test-key', 'chat_model': 'gemini-flash-latest'}},
    'ai_tasks': {'chat': {'provider': 'gemini', 'model': 'gemini-4-neon', 'effort': 'xhigh'}},
})
_tn, _tm, _te = config.task_ai(_gem_task_s, 'chat')
check('config.task_ai：gemini 任务保留 effort',
      (_tn, _tm, _te) == ('gemini', 'gemini-4-neon', 'xhigh'),
      (_tn, _tm, _te))

_gem_stream_Bodies = []
_orig_post_stream_gem = llm._post_stream


class _FakeGemResp:
    def __init__(self, lines):
        self._lines = lines

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def _fake_gem_post_stream(url, name, settings, cancel=None, **kw):
    _gem_stream_Bodies.append((url, kw.get('json')))
    return _FakeGemResp([
        {'candidates': [{'content': {'parts': [{'text': '内部思考', 'thought': True}, {'text': '正式答案'}]}}], 'usageMetadata': {'promptTokenCount': 10, 'candidatesTokenCount': 5}},
        {'candidates': [{'content': {'parts': [{'text': '继续'}]}}], 'usageMetadata': {}},
    ])


_orig_sse_lines_gem = llm._sse_lines
llm._post_stream = _fake_gem_post_stream
llm._sse_lines = lambda r: iter(r._lines)
try:
    def _run_gem_case(model, effort, json_mode=False):
        _gem_stream_Bodies.clear()
        s_case = config.merge_dict(config.DEFAULTS, {
            'providers': {'gemini': {'key': 'AIza-test-key', 'chat_model': model}},
            'ai_tasks': {'chat': {'provider': 'gemini', 'model': model, 'effort': effort}},
        })
        s_case['_usage'] = []
        scoped, _ = llm.for_task(s_case, 'chat')
        out = ''.join(llm.stream(scoped, 'gemini', [{'role': 'user', 'content': 'hi'}], json_mode=json_mode))
        return _gem_stream_Bodies[-1][1], out, scoped.get('_usage')

    _b_empty, _o1, _u1 = _run_gem_case('gemini-4-neon', '')
    _b_none, _, _ = _run_gem_case('gemini-4-neon', 'none')
    _b_neon_x, _, _ = _run_gem_case('gemini-4-neon', 'xhigh')
    _b_neon_upper, _, _ = _run_gem_case('GEMINI-4-NEON', 'xhigh')
    _b_neon_m, _, _ = _run_gem_case('gemini-4-neon', 'max')
    _b_neon_prev, _, _ = _run_gem_case('gemini-4-neon-preview', 'xhigh')
    _b_hyd_m, _, _ = _run_gem_case('gemini-4-hydrogen', 'max')
    _b_carb_x, _, _ = _run_gem_case('gemini-4-carbon', 'xhigh')
    _b_carb_pref, _, _ = _run_gem_case('models/gemini-4-carbon', 'xhigh')
    _pref_url = _gem_stream_Bodies[-1][0]
    _b_45_m, _, _ = _run_gem_case('gemini-4.5-pro', 'max')
    _b_38_m, _, _ = _run_gem_case('gemini-3.8-flash', 'max')
    _b_38_l, _, _ = _run_gem_case('gemini-3.8-flash', 'low')
    _b_lat_m, _, _ = _run_gem_case('gemini-flash-latest', 'medium', json_mode=True)
    _b_lite_m, _, _ = _run_gem_case('gemini-flash-lite-latest', 'low')
    _b_old15, _, _ = _run_gem_case('gemini-1.5-pro', 'high')
    _b_old25, _, _ = _run_gem_case('gemini-2.5-pro', 'high')
    _b_gemma, _, _ = _run_gem_case('gemma-3-27b', 'high')
    _b_img3, _, _ = _run_gem_case('gemini-3-pro-image-preview', 'high')
    _b_tts38, _, _ = _run_gem_case('gemini-3.8-flash-tts', 'high')
    _b_live38, _, _ = _run_gem_case('gemini-3.8-live', 'high')
    _b_img4, _, _ = _run_gem_case('gemini-4-image', 'high')

    check('llm.stream(gemini)：思考强度映射、降级、非对话/旧模型省略 thinkingConfig、models/剥离与 thought 过滤',
          'thinkingConfig' not in (_b_empty.get('generationConfig') or {})
          and 'thinkingConfig' not in (_b_none.get('generationConfig') or {})
          and _b_neon_x['generationConfig']['thinkingConfig']['thinkingLevel'] == 'xhigh'
          and _b_neon_upper['generationConfig']['thinkingConfig']['thinkingLevel'] == 'xhigh'
          and _b_neon_m['generationConfig']['thinkingConfig']['thinkingLevel'] == 'xhigh'
          and _b_neon_prev['generationConfig']['thinkingConfig']['thinkingLevel'] == 'xhigh'
          and _b_hyd_m['generationConfig']['thinkingConfig']['thinkingLevel'] == 'xhigh'
          and _b_carb_x['generationConfig']['thinkingConfig']['thinkingLevel'] == 'high'
          and _b_carb_pref['generationConfig']['thinkingConfig']['thinkingLevel'] == 'high'
          and 'models/models/' not in _pref_url
          and _b_45_m['generationConfig']['thinkingConfig']['thinkingLevel'] == 'high'
          and _b_38_m['generationConfig']['thinkingConfig']['thinkingLevel'] == 'high'
          and _b_38_l['generationConfig']['thinkingConfig']['thinkingLevel'] == 'low'
          and _b_lat_m['generationConfig']['thinkingConfig']['thinkingLevel'] == 'medium'
          and _b_lite_m['generationConfig']['thinkingConfig']['thinkingLevel'] == 'low'
          and _b_lat_m['generationConfig']['responseMimeType'] == 'application/json'
          and 'thinkingConfig' not in (_b_old15.get('generationConfig') or {})
          and 'thinkingConfig' not in (_b_old25.get('generationConfig') or {})
          and 'thinkingConfig' not in (_b_gemma.get('generationConfig') or {})
          and 'thinkingConfig' not in (_b_img3.get('generationConfig') or {})
          and 'thinkingConfig' not in (_b_tts38.get('generationConfig') or {})
          and 'thinkingConfig' not in (_b_live38.get('generationConfig') or {})
          and 'thinkingConfig' not in (_b_img4.get('generationConfig') or {})
          and _o1 == '正式答案继续'
          and _u1 and _u1[0].get('input') == 10,
          (_b_neon_x, _b_carb_pref, _pref_url, _b_45_m, _b_img3, _b_tts38, _b_old15, _o1, _u1))
finally:
    llm._post_stream = _orig_post_stream_gem
    llm._sse_lines = _orig_sse_lines_gem

from core import index as _idx_end  # noqa: E402
_idx_end.close_all()

# (8) release.ffmpeg_files() 静态编译校验
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
import release as _release  # noqa: E402

_ff_root = TMP / 'ff_check'
_ff_dyn = _ff_root / 'dyn' / 'bin'
_ff_sta = _ff_root / 'sta' / 'bin'
_ff_dyn.mkdir(parents=True)
_ff_sta.mkdir(parents=True)
for _d in (_ff_dyn, _ff_sta):
    (_d / 'ffmpeg.exe').write_bytes(b'exe')
    (_d / 'ffprobe.exe').write_bytes(b'exe')
(_ff_dyn / 'avcodec-61.dll').write_bytes(b'dll')
(_ff_sta.parent / 'LICENSE').write_text('GPL', encoding='utf-8')
_orig_ff_which = _release.shutil.which
_dyn_err = ''
try:
    _release.shutil.which = lambda name: str(_ff_dyn / 'ffmpeg.exe')
    try:
        _release.ffmpeg_files()
    except SystemExit as _e:
        _dyn_err = str(_e)
    _release.shutil.which = lambda name: str(_ff_sta / 'ffmpeg.exe')
    _sta_files = _release.ffmpeg_files()
finally:
    _release.shutil.which = _orig_ff_which

check('release.ffmpeg_files()：拒绝动态链接版 ffmpeg DLL，放行纯静态版',
      '动态链接版 ffmpeg' in _dyn_err
      and set(_sta_files.keys()) == {'ffmpeg.exe', 'ffprobe.exe', 'LICENSE'},
      (_dyn_err, _sta_files))

# (11) 单句翻译极速通道、连接池复用与 Gemini minimal 映射
import threading as _th_cue
_sess_a, _sess_b, _sess_px = [], [], []
def _grab_a():
    _sess_a.append(llm._session(''))
def _grab_b():
    _sess_b.append(llm._session(''))
    _sess_px.append(llm._session('http://127.0.0.1:7890'))
_t1 = _th_cue.Thread(target=_grab_a); _t2 = _th_cue.Thread(target=_grab_b)
_t1.start(); _t1.join(); _t2.start(); _t2.join()
check('llm._session：跨线程同代理共享连接池、不同代理隔离、禁用 Cookie',
      len(_sess_a) == 1 and len(_sess_b) == 1 and len(_sess_px) == 1
      and _sess_a[0] is _sess_b[0] and _sess_a[0] is not _sess_px[0]
      and _sess_a[0].cookies.get_policy().allowed_domains() == (),
      (_sess_a, _sess_b, _sess_px))

check('llm._gemini_thinking_level：支持 minimal 映射与非支持模型自动降级',
      llm._gemini_thinking_level('gemini-3.5-flash-lite', 'minimal') == 'minimal'
      and llm._gemini_thinking_level('gemini-3.6-flash', 'minimal') == 'minimal'
      and llm._gemini_thinking_level('gemini-flash-lite-latest', 'minimal') == 'minimal'
      and llm._gemini_thinking_level('gemini-3.8-flash', 'minimal') == 'low'
      and llm._gemini_thinking_level('gemini-4-carbon', 'minimal') == 'low'
      and llm._gemini_thinking_level('gemini-2.5-pro', 'minimal') == '',
      [llm._gemini_thinking_level(m, 'minimal') for m in (
          'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-flash-lite-latest',
          'gemini-3.8-flash', 'gemini-4-carbon', 'gemini-2.5-pro')])

_cue_calls = []
_orig_complete_cue = llm.complete
def _stub_complete_cue(settings, name, messages, json_mode=False, cancel=None):
    _cue_calls.append({
        'name': name,
        'effort': (settings.get('providers') or {}).get(name, {}).get('effort'),
        'json_mode': json_mode,
        'messages': messages,
    })
    if not json_mode:
        return '"这是测试译文。"'
    return '{"译文": {"0": "第一句译文", "1": "第二句译文"}}'

llm.complete = _stub_complete_cue
try:
    _big_teacher = {
        'name': '测试老师',
        'terms': 'Agent, Guardrail\n错词 => 正词',
        'notes': '冗长参考资料' * 2000,
    }
    _cfg_gem = config.merge_dict(config.DEFAULTS, {
        'providers': {'gemini': {'key': 'AIza-test', 'chat_model': 'gemini-3.5-flash-lite', 'effort': 'high'}},
    })
    _out_single = llm.translate_cues(
        _cfg_gem, 'gemini', [(3, 'And every engineer is an agent.')],
        '测试课程', _big_teacher, context_before='Before line', context_after='After line',
    )
    _c1 = _cue_calls[-1]
    _c1_txt = '\n'.join(m['content'] for m in _c1['messages'])

    _cfg_gpt_high = config.merge_dict(config.DEFAULTS, {
        'providers': {'chatgpt': {'oauth': {'refresh': 'r'}, 'chat_model': 'gpt-6.1-terra'}},
    })
    _cfg_gpt_high['providers']['chatgpt']['effort'] = 'high'
    llm.translate_cues(_cfg_gpt_high, 'chatgpt', [(0, 'Hello')], '测试课程', _big_teacher)
    _c2 = _cue_calls[-1]

    _cfg_gpt_none = config.merge_dict(config.DEFAULTS, {
        'providers': {'chatgpt': {'oauth': {'refresh': 'r'}, 'chat_model': 'gpt-6.1-terra'}},
    })
    _cfg_gpt_none['providers']['chatgpt']['effort'] = 'none'
    _out_multi = llm.translate_cues(
        _cfg_gpt_none, 'chatgpt', [(0, 'Hello'), (1, 'World')], '测试课程', _big_teacher,
    )
    _c3 = _cue_calls[-1]
    _c3_txt = '\n'.join(m['content'] for m in _c3['messages'])

    check('llm.translate_cues：单句走纯文本极速通道、剥离引号、剔除冗长 notes、压低思考强度',
          _out_single == {3: '这是测试译文。'}
          and _c1['json_mode'] is False
          and _c1['effort'] == 'minimal'
          and '冗长参考资料' not in _c1_txt
          and 'Agent' in _c1_txt
          and _c2['effort'] == 'low'
          and _out_multi == {0: '第一句译文', 1: '第二句译文'}
          and _c3['json_mode'] is True
          and _c3['effort'] == 'none'
          and '冗长参考资料' not in _c3_txt,
          (_out_single, _c1, _c2, _out_multi, _c3))

    _orig_cfg_load = config.load
    _orig_get_teacher = config.get_teacher
    config.load = lambda: config.merge_dict(config.DEFAULTS, {
        'cue_translate': 'ai',
        'providers': {'chatgpt': {'oauth': {'refresh': 'r'}, 'chat_model': 'gpt-6.1-terra'}},
        'ai_tasks': {'translate': {'provider': 'chatgpt', 'model': 'gpt-6.1-terra', 'effort': 'high'}},
    })
    config.get_teacher = lambda tid: _big_teacher
    try:
        _api_cue_res = Api().call('translate_cues', {
            'items': [{'i': 5, 'text': 'Agents write code fast.'}],
            'before': 'Prev.', 'after': 'Next.', 'title': 'Demo', 'teacher': 't1',
        })
    finally:
        config.load = _orig_cfg_load
        config.get_teacher = _orig_get_teacher

    check('Api.translate_cues(ai)：调用极速通道并返回 translations/engine/elapsed',
          _api_cue_res.get('translations') == {'5': '这是测试译文。'}
          and 'ChatGPT' in str(_api_cue_res.get('engine'))
          and isinstance(_api_cue_res.get('elapsed'), float),
          _api_cue_res)

    _cfg_cue_inherit = config.merge_dict(config.DEFAULTS, {
        'providers': {'chatgpt': {'oauth': {'refresh': 'r'}, 'chat_model': 'gpt-6.1-sol'}},
        'ai_tasks': {'translate': {'provider': 'chatgpt', 'model': 'gpt-6.1-terra', 'effort': 'low'},
                     'cue_translate': {'provider': '', 'model': '', 'effort': ''}},
    })
    _cfg_cue_own = config.merge_dict(config.DEFAULTS, {
        'providers': {'gemini': {'key': 'AIza-test', 'chat_model': 'gemini-3.8-flash'}},
        'ai_tasks': {'translate': {'provider': 'chatgpt', 'model': 'gpt-6.1-terra', 'effort': 'low'},
                     'cue_translate': {'provider': 'gemini', 'model': 'gemini-3.5-flash-lite', 'effort': 'medium'}},
    })
    check('config.task_ai(cue_translate)：未单独指定时继承 translate，单独指定时独立生效',
          config.task_ai(_cfg_cue_inherit, 'cue_translate') == ('chatgpt', 'gpt-6.1-terra', 'low')
          and config.task_ai(_cfg_cue_own, 'cue_translate') == ('gemini', 'gemini-3.5-flash-lite', 'medium'),
          (config.task_ai(_cfg_cue_inherit, 'cue_translate'), config.task_ai(_cfg_cue_own, 'cue_translate')))

    _orig_cfg_load2 = config.load
    _orig_get_teacher2 = config.get_teacher
    config.load = lambda: config.merge_dict(config.DEFAULTS, {
        'cue_translate': 'auto',
        'providers': {
            'youdao': {'app_id': 'yd-id', 'key': 'yd-key'},
            'gemini': {'key': 'AIza-test', 'chat_model': 'gemini-3.8-flash'},
        },
        'ai_tasks': {
            'translate': {'provider': 'chatgpt', 'model': 'gpt-6.1-terra', 'effort': 'low'},
            'cue_translate': {'provider': 'gemini', 'model': 'gemini-3.5-flash-lite', 'effort': 'medium'},
        },
    })
    config.get_teacher = lambda tid: _big_teacher
    try:
        _api_cue_own_res = Api().call('translate_cues', {
            'items': [{'i': 7, 'text': 'Independent single cue model.'}],
            'title': 'Demo', 'teacher': '',
        })
        _c_own = _cue_calls[-1]
    finally:
        config.load = _orig_cfg_load2
        config.get_teacher = _orig_get_teacher2

    check('Api.translate_cues(cue_translate 独立指定 AI)：覆盖有道 auto 并尊重自选思考强度',
          _api_cue_own_res.get('translations') == {'7': '这是测试译文。'}
          and _api_cue_own_res.get('engine') == 'Gemini'
          and 'gemini-3.5-flash-lite' in str(_api_cue_own_res.get('label'))
          and _c_own['effort'] == 'medium',
          (_api_cue_own_res, _c_own))
finally:
    llm.complete = _orig_complete_cue

# ------------------------------------------------- Qwen3-ASR 0.6B 热词模型专项测试 ----
check('local_asr.default_model_for：中文默认升级为 qwen3_asr，英文默认 parakeet_en，兼容输入法别名',
      local_asr.default_model_for('zh') == 'qwen3_asr'
      and local_asr.default_model_for('en') == 'parakeet_en'
      and local_asr.default_model_for('zh', 'qwen3-asr-0.6b') == 'qwen3_asr'
      and local_asr.default_model_for('zh', 'sensevoice') == 'sensevoice')

_hw_clean = local_asr.prepare_hotwords(['峰级线', '的', '123', 'BTC', 'btc', 'K线动能', '破级', '这是一个超过二十四个字非常长根本不是专有名词术语的句子说明'])
check('local_asr.prepare_hotwords：保留中英专有术语、忽略大小写去重、过滤单字纯数字与超长句',
      _hw_clean == ['峰级线', 'BTC', 'K线动能', '破级'], _hw_clean)

_echo_hws = ['中证1000股指期货', '币安', 'OKX', 'UU远程', '猛人学习', '峰级线', 'GitHub', 'ChatGPT']
check('local_asr._is_hotword_echo：拦截短音频背诵热词小抄幻觉，不误伤正常讲课句子',
      local_asr._is_hotword_echo('中证1000股指期货 币安 OKX UU远程 猛人学习 峰级线 GitHub ChatGPT。', 1.2, _echo_hws)
      and not local_asr._is_hotword_echo('今天我们用猛人学习整理峰级线和币安的复盘视频。', 4.0, _echo_hws))

check('local_asr._has_speech：纯静音或极微弱底噪跳过推理，正常声音放行',
      not local_asr._has_speech(_np.zeros(local_asr.SR * 2, dtype=_np.float32))
      and not local_asr._has_speech(_np.ones(local_asr.SR * 2, dtype=_np.float32) * 0.001)
      and local_asr._has_speech(_np.sin(2 * _np.pi * 300 * _np.arange(local_asr.SR) / local_asr.SR).astype(_np.float32) * 0.2))

check('local_asr._strip_archive_root：保留 tokenizer 子目录相对路径并拦截路径穿越',
      local_asr._strip_archive_root('sherpa-onnx-qwen3/tokenizer/vocab.json') == 'tokenizer/vocab.json'
      and local_asr._strip_archive_root('sherpa-onnx-qwen3/encoder.int8.onnx') == 'encoder.int8.onnx'
      and local_asr._strip_archive_root('sherpa-onnx-qwen3/../evil.onnx') == ''
      and local_asr._strip_archive_root('onlyroot') == '')

# 无逐字 timestamps 的句级时间戳对齐：前 1.0 秒静音 + 2.0 秒说话 + 0.6 秒换气停顿 + 2.0 秒说话 + 0.8 秒尾静音
_rng_q = _np.random.default_rng(7)
_q_seg = _np.concatenate([
    _np.zeros(int(local_asr.SR * 1.0), dtype=_np.float32),
    _rng_q.uniform(-0.35, 0.35, int(local_asr.SR * 2.0)).astype(_np.float32),
    _np.zeros(int(local_asr.SR * 0.6), dtype=_np.float32),
    _rng_q.uniform(-0.35, 0.35, int(local_asr.SR * 2.0)).astype(_np.float32),
    _np.zeros(int(local_asr.SR * 0.8), dtype=_np.float32),
])
_q_sents = local_asr._sentences_by_pauses('大家好今天讲峰级线。然后再看回撤的结构。', _q_seg, 10.0, 16.4, 'zh')
check('local_asr._sentences_by_pauses：掐掉首尾静音并将句间时间戳吸附到段内真实换气停顿',
      len(_q_sents) == 2
      and 10.8 <= _q_sents[0][0] <= 11.1
      and 12.85 <= _q_sents[0][1] <= 13.15
      and 13.45 <= _q_sents[1][0] <= 13.75
      and 15.5 <= _q_sents[1][1] <= 15.85,
      _q_sents)

# asr.recognise_local：自动把老师术语表里的专用术语传给 Qwen3-ASR hotwords，并执行 =>! 直接替换
_captured_local = {}
_orig_find_m = local_asr.find_model
_orig_trans_m = local_asr.transcribe
_orig_ext_wav = asr.media.extract_wav
try:
    local_asr.find_model = lambda mid='': TMP / 'fake_qwen'
    asr.media.extract_wav = lambda p, dur, prog, cancel: TMP / 'fake.wav'
    def _fake_local_transcribe(wav, language='zh', cancel=None, progress=None, on_cues=None, model_dir=None, model_id='', hotwords=None, priority=1, locked_words=None):
        _captured_local['model_id'] = model_id
        _captured_local['hotwords'] = list(hotwords or [])
        _captured_local['priority'] = priority
        _captured_local['locked_words'] = list(locked_words or [])
        if progress:
            progress(0.0, '开始')
            progress(0.5, '一半')
        cues = [{'start': 0.5, 'end': 2.5, 'text': '这里讲托破旋和峰级线。'}]
        if on_cues:
            on_cues(cues)
        return cues
    local_asr.transcribe = _fake_local_transcribe
    _got_stream = []
    _prog_vals = []
    _res_cues = asr.recognise_local(
        'demo.mp4', 5.0, 'zh', config.DEFAULTS, threading.Event(), lambda f, m=None, e=None: _prog_vals.append(f), _got_stream.extend,
        teacher={'name': '峰级老师', 'terms': '峰级线, 破级\n风级 => 峰级\n托破旋 =>! 拓扑学'}, title='第一课',
        local_priority=0,
    )
    check('asr.recognise_local：中文默认走 qwen3_asr、注入术语热词并生效 =>! 强替换，模型就绪时进度从 0~0.05 起跳并透传 priority',
          _captured_local.get('model_id') == 'qwen3_asr'
          and _captured_local.get('hotwords') == ['峰级线', '破级', '峰级', '拓扑学']
          and _captured_local.get('priority') == 0
          and _res_cues[0]['text'] == '这里讲拓扑学和峰级线。'
          and _prog_vals[0] == 0.0 and 0.04 <= _prog_vals[1] <= 0.06 and abs(_prog_vals[-2] - 0.525) < 0.01 and _prog_vals[-1] == 1.0,
          (_captured_local, _res_cues, _prog_vals))
finally:
    local_asr.find_model = _orig_find_m
    local_asr.transcribe = _orig_trans_m
    asr.media.extract_wav = _orig_ext_wav

# local_asr：活跃使用期间不被 _idle_release 误释放；前台 priority=1 抢占并让后台 priority=0 自动让路
_orig_idle_sec = local_asr.IDLE
_orig_rec_fn = local_asr._recognizer
_orig_iter_fn = local_asr._iter_wav_chunks
try:
    local_asr.IDLE = 0.05
    local_asr._rec.update({'r': object(), 'lang': 'zh', 'model_id': 'sensevoice', 'used': time.time() - 10, 'timer': None, 'active': 1})
    local_asr._idle_release()
    time.sleep(1.1)
    _kept_while_active = local_asr._rec['r'] is not None
    local_asr._rec.update({'r': None, 'model_id': '', 'active': 0, 'timer': None})
    check('local_asr：模型活跃使用期间不被 _idle_release 误释放', _kept_while_active)
finally:
    local_asr.IDLE = _orig_idle_sec
    local_asr._rec.update({'r': None, 'model_id': '', 'active': 0, 'timer': None})

class _SchedDummyResult:
    def __init__(self, txt):
        self.tokens = [txt]
        self.timestamps = [0.1]
        self.text = txt

class _SchedDummyStream:
    def __init__(self):
        self.txt = '测试句。'
    def set_option(self, k, v):
        pass
    def accept_waveform(self, sr, seg):
        pass
    @property
    def result(self):
        return _SchedDummyResult(self.txt)

class _SchedDummyRec:
    def create_stream(self):
        return _SchedDummyStream()
    def decode_stream(self, s):
        time.sleep(0.06)

_sched_order = []
_bg_entered = threading.Event()
_orig_find_s = local_asr.find_model
try:
    local_asr.find_model = lambda mid='': TMP / 'fake_sv'
    local_asr._recognizer = lambda d, lang, mid='sensevoice': _SchedDummyRec()
    def _fake_iter_sched(wav, lo_s=10.0, max_s=20.0):
        tag = 'bg' if 'bg' in str(wav) else 'fg'
        chunks_n = 4 if tag == 'bg' else 2
        for k in range(chunks_n):
            if tag == 'bg' and k == 0:
                _bg_entered.set()
            _sched_order.append((tag, k))
            yield k * 1600, (k + 1) * 1600, 0.5, _np.ones(1600, dtype=_np.float32) * 0.2, chunks_n * 1600, (k == chunks_n - 1)
    local_asr._iter_wav_chunks = _fake_iter_sched
    _bg_res, _fg_res = [], []
    _t_bg_s = threading.Thread(target=lambda: _bg_res.extend(local_asr.transcribe(TMP / 'bg.wav', 'zh', model_id='sensevoice', priority=0)))
    _t_bg_s.start()
    _bg_entered.wait(timeout=2.0)
    time.sleep(0.02)
    _t_fg_s = threading.Thread(target=lambda: _fg_res.extend(local_asr.transcribe(TMP / 'fg.wav', 'zh', model_id='sensevoice', priority=1)))
    _t_fg_s.start()
    _t_fg_s.join(timeout=5.0)
    _t_bg_s.join(timeout=5.0)
    _fg_idxs = [idx for idx, (tag, _) in enumerate(_sched_order) if tag == 'fg']
    _bg_after_fg = [idx for idx, (tag, _) in enumerate(_sched_order) if tag == 'bg' and idx > max(_fg_idxs)]
    check('local_asr：后台 priority=0 运行中途遇前台 priority=1 自动让路，前台先完成且后台无缝接续',
          len(_fg_res) == 2 and len(_bg_res) == 4 and len(_fg_idxs) == 2 and len(_bg_after_fg) >= 1,
          (_sched_order, len(_fg_res), len(_bg_res)))
finally:
    local_asr.find_model = _orig_find_s
    local_asr._recognizer = _orig_rec_fn
    local_asr._iter_wav_chunks = _orig_iter_fn
    local_asr.release()

# ------------------------------------------------- 猛人输入法 v0.6.10/v0.6.11 移植专项测试 ----
from core import cn_itn  # noqa: E402

# 1. 中文数字 ITN 全量正例（移植自猛人输入法 itn.rs）
_itn_pos_cases = [
    ('百分之五十', '50%'), ('百分之三点五', '3.5%'), ('百分之零点零五', '0.05%'),
    ('百分之百', '100%'), ('负百分之二点五', '-2.5%'), ('三点一四', '3.14'),
    ('零点五', '0.5'), ('负五度', '-5度'), ('负三点二', '-3.2'), ('一点五倍', '1.5倍'),
    ('零点六点一零', '0.6.10'), ('升级到零点六点一零正式版', '升级到0.6.10正式版'),
    ('一点五分钟', '1.5分钟'), ('负十度', '-10度'), ('负十元', '-10元'), ('负十倍', '-10倍'),
    ('零下五度', '零下5度'), ('一点五十元', '1.50元'), ('两点三十块', '2.30块'),
    ('一点十五倍', '1.15倍'), ('一点五元', '1.5元'), ('涨了三点五点位', '涨了3.5点位'),
    ('跌了零点五点位', '跌了0.5点位'), ('百分之三点五点位', '3.5%点位'),
    ('下午三点十五楼见', '下午3点15楼见'), ('上午十点十二楼开会', '上午10点12楼开会'),
    ('中午十二点三十度', '中午12点30度'), ('下午三点二十五度', '下午3点25度'),
    ('早上八点十五度', '早上8点15度'), ('晚上八点三十岁生日', '晚上8点30岁生日'),
    ('这两点二十页写不完', '这两点20页写不完'), ('下午三点二十万达广场见', '下午3点20万达广场见'),
    ('背负十万元', '背负10万元'), ('欺负三岁小孩', '欺负3岁小孩'), ('辜负五年青春', '辜负5年青春'),
    ('担负二十人', '担负20人'), ('正负五度', '正负5度'), ('正负百分之五', '正负5%'),
    ('误差正负零点五', '误差正负0.5'), ('十五千克', '15千克'), ('二十五千米', '25千米'),
    ('三十二千克', '32千克'), ('一百零五千瓦', '105千瓦'), ('五十千克', '50千克'),
    ('一点五千米', '1.5千米'), ('零点五千克', '0.5千克'), ('三点二千瓦', '3.2千瓦'),
    ('二零二六年十二月十七日', '2026年12月17日'), ('一九九八年三月五号', '1998年3月5号'),
    ('十月一日', '10月1日'), ('二零二六年一月', '2026年1月'), ('从一月到三月', '从1月到3月'),
    ('一月和二月', '1月和2月'), ('下午三点半', '下午3点半'), ('下午两点十分', '下午2点10分'),
    ('上午十点十分', '上午10点10分'), ('十二点零五', '12点05'), ('下午三点零五', '下午3点05'),
    ('早上八点零五', '早上8点05'), ('三点十五分', '3点15分'), ('三点零五分', '3点05分'),
    ('十点二十', '10点20'), ('三十分钟', '30分钟'), ('十五分钟级别', '15分钟级别'),
    ('十秒', '10秒'), ('三百毫秒', '300毫秒'), ('八小时', '8小时'), ('一秒钟', '1秒钟'),
    ('一分钟', '1分钟'), ('一小时', '1小时'), ('一元', '1元'), ('一美元', '1美元'),
    ('一GB内存和一ms延迟', '1GB内存和1ms延迟'), ('中证一千', '中证1000'), ('两百日均线', '200日均线'),
    ('五日线', '5日线'), ('十日线', '10日线'), ('二十日线', '20日线'), ('两千五百元', '2500元'),
    ('一千二', '1200'), ('三千五', '3500'), ('三万', '3万'), ('十万', '10万'), ('两千万', '2000万'),
    ('五亿', '5亿'), ('一点五亿', '1.5亿'), ('三万五', '3.5万'), ('三万五千二百', '35200'),
    ('壹佰贰拾元', '120元'), ('放肆十分钟', '放肆10分钟'), ('与虎为伍十年', '与虎为伍10年'),
    ('水陆十公里', '水陆10公里'), ('零点六点二一直很稳', '0.6.2一直很稳'),
    ('零点六点二一下就好了', '0.6.2一下就好了'), ('零点六点二一般不卡', '0.6.2一般不卡'),
    ('一点零点零一直很好用', '1.0.0一直很好用'), ('升级到零点六点一零一天了', '升级到0.6.10一天了'),
    ('零点六点九陆陆续续更新', '0.6.9陆陆续续更新'), ('关键一点一分钟讲完', '关键一点1分钟讲完'),
    ('一二三四五', '12345'), ('零零零三零零', '000300'), ('五倍', '5倍'), ('五块', '5块'),
    ('五天', '5天'), ('买两手', '买2手'), ('第十二集', '第12集'), ('第一百条', '第100条'),
]
_itn_pos_fail = [(a, b, cn_itn.normalize_text(a)) for a, b in _itn_pos_cases if cn_itn.normalize_text(a) != b]
check(f'cn_itn：全部 {len(_itn_pos_cases)} 条数字/金融/时间/版本号正例精准转换', not _itn_pos_fail, _itn_pos_fail[:5])

# 2. 中文数字 ITN 全量反例零误杀（移植自猛人输入法 itn.rs）
_itn_keep_cases = [
    '一心一意', '三心二意', '七上八下', '不三不四', '一模一样', '十全十美', '万无一失', '千方百计',
    '九牛一毛', '独一无二', '一举两得', '五湖四海', '一五一十', '一清二楚', '七零八落', '三三两两',
    '七七八八', '测试一下', '给我发一个文件', '一起去', '一般情况', '万一失败', '十分满意',
    '我一点都不急', '好一点', '差一点', '快一点', '一点儿', '一点点', '有点问题', '归零轴',
    '清零', '零件', '零售', '零碎', '第一版', '第一点。第二点？', '第三轮', '找张三', '李四来了',
    '星期三', '周五开会', '七八个', '两三个', '三五个', '一两个', '三四个', '五六个', '十几个',
    '几十个', '几百个', '上千个', '好几个', '五四运动', '九一八', '七七事变', '一二九',
    '做好两手准备', '三天打鱼两天晒网', '二手房', '三角形', '大陆登陆元宇宙收拾队伍', '千万别忘了',
    '两三千块', '五六百人', '三五万', '七八十岁', '一两百米', '十五六岁', '二十几岁', '七八月份',
    '说两点建议', '这两点十分重要', '有两点十分关键', '一点二点三点', '零点一点二点',
    '上午九点十点十一点都有空', '下午三点四点五点都行', '二十零', '一百零', '十万零', '两亿零',
    '读书拾零', '零十', '零万', '零亿', '零五百', '重拾一贯作风', '重拾一点信心', '捡拾一片落叶',
    '百分之零点几', '百分之三点几', '百分之一点多', '负百分之三点几', '十五六万', '二十七八万',
    '十二三亿', '一百五六十', '一千两三百', '一万两三千', '两百七八十', '三四五百块', '百八十',
    '千八百', '数十万', '数十年', '数十亿', '数十倍', '数十分钟', '大三周一有课', '初二周五放假',
    '海陆分界线', '零元购', '两点一线', '三点一线', '一点一滴', '这两点一天说不完',
    '有三点一页写不下', '最后一点一年后验证', '英语四六级', '四六级', '三天两头', '五十步笑百步',
    '三步并作两步', '一目十行', '五月天', '十一国庆节',
]
_itn_keep_fail = [(s, cn_itn.normalize_text(s)) for s in _itn_keep_cases if cn_itn.normalize_text(s) != s]
check(f'cn_itn：全部 {len(_itn_keep_cases)} 条成语/约数/序数/泛指反例 100% 零误杀', not _itn_keep_fail, _itn_keep_fail[:5])

# 3. 术语表金钟罩锁定 + 严格幂等 + 安全标点归一化
_locked_out = cn_itn.normalize_text('看十五分钟级别的二反转和归零轴，聊百分之三点五。', locked_words=['二反转', '归零轴'])
_idem_src = '2026年12月17日 3.5% 中证1000 0.6.10 3.5万 1.5亿'
_punc_ok = (
    cn_itn.normalize_punctuation('，你好。。') == '你好。'
    and cn_itn.normalize_punctuation('、第一点。，第二点？？') == '第一点。第二点？'
    and cn_itn.normalize_punctuation('等等……升级到0.6.9...') == '等等……升级到0.6.9...'
    and cn_itn.normalize_punctuation('../src and 1..10 ...? etc., more') == '../src and 1..10 ...? etc., more'
)
check('cn_itn：术语表金钟罩保护、阿拉伯数字严格幂等、标点归一化保省略号与路径',
      _locked_out == '看15分钟级别的二反转和归零轴，聊3.5%。'
      and cn_itn.normalize_text(_idem_src) == _idem_src
      and cn_itn.normalize_text(cn_itn.normalize_text('二零二六年十二月十七日百分之三点五中证一千')) == '2026年12月17日3.5%中证1000'
      and _punc_ok,
      (_locked_out, _punc_ok))

# 4. 高纯热词过滤（上限 16 词 + 过滤首尾 28 虚词）
_hw_20 = [f'专词{chr(0x4e00 + k)}线' for k in range(20)] + ['的峰级', '破级了', '在均线']
_hw_pure = local_asr.prepare_hotwords(_hw_20)
check('local_asr.prepare_hotwords：收紧至 16 词高纯 Prompt 并过滤首尾虚词碎片',
      len(_hw_pure) == 16 and '的峰级' not in _hw_pure and '破级了' not in _hw_pure and '在均线' not in _hw_pure,
      _hw_pure)

# 5. 音频预处理（P90 抗脉冲静音裁剪 + 低增益温和归一化）
_pulse_seg = _np.zeros(int(local_asr.SR * 3.0), dtype=_np.float32)
_pulse_seg[int(local_asr.SR * 0.1)] = 0.95  # 单点按键脉冲
_pulse_seg[int(local_asr.SR * 1.0):int(local_asr.SR * 2.0)] = 0.015  # 轻声人声
_trimmed_s, _ts0, _ts1 = local_asr._trim_edge_silence(_pulse_seg)
_low_sig = _np.ones(local_asr.SR, dtype=_np.float32) * 0.02
_norm_low = local_asr._normalize_low_gain(_low_sig)
_normal_sig = _np.ones(local_asr.SR, dtype=_np.float32) * 0.35
_norm_keep = local_asr._normalize_low_gain(_normal_sig)
check('local_asr：抗脉冲静音裁剪不误切轻声人声并保 140ms 护边；低增益温和放大且正常音量零拷贝',
      _ts1 >= int(local_asr.SR * 2.0) and abs(float(_np.max(_norm_low)) - 0.24) < 1e-3 and _norm_keep is _normal_sig,
      (_ts0, _ts1, float(_np.max(_norm_low))))

# 6. Qwen3-ASR 长窗自然停顿切段（7s/900ms Pause vs 18s Forced）与跨段标点衔接
import wave as _wave  # noqa: E402
def _write_test_wav(path, arr):
    pcm = (_np.clip(arr, -1.0, 1.0) * 32767.0).astype(_np.int16)
    with _wave.open(str(path), 'wb') as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(local_asr.SR)
        wf.writeframes(pcm.tobytes())

_wav_pause = TMP / 'qwen_pause_test.wav'
_write_test_wav(_wav_pause, _np.concatenate([
    _np.ones(int(local_asr.SR * 9.0), dtype=_np.float32) * 0.2,
    _np.zeros(int(local_asr.SR * 1.2), dtype=_np.float32),
    _np.ones(int(local_asr.SR * 5.0), dtype=_np.float32) * 0.2,
]))
_p_chunks = list(local_asr._iter_qwen_chunks(_wav_pause))
_wav_forced = TMP / 'qwen_forced_test.wav'
_write_test_wav(_wav_forced, _np.ones(int(local_asr.SR * 22.0), dtype=_np.float32) * 0.2)
_f_chunks = list(local_asr._iter_qwen_chunks(_wav_forced))
check('local_asr._iter_qwen_chunks：9s+1.2s 停顿走 pause 切分且留 200ms 护边，22s 连续说话走 12~18s forced 强切',
      len(_p_chunks) == 2 and _p_chunks[0][3] == 'pause' and 9.1 <= _p_chunks[0][1] / local_asr.SR <= 9.65
      and len(_f_chunks) == 2 and _f_chunks[0][3] == 'forced' and 12.0 <= _f_chunks[0][1] / local_asr.SR <= 18.0,
      ([(_c[1] / local_asr.SR, _c[3]) for _c in _p_chunks], [(_c[1] / local_asr.SR, _c[3]) for _c in _f_chunks]))

check('local_asr._join_boundary_text：forced 粘着词无缝续接、pause 仅 14 前导词降逗号且不伤正常结句',
      local_asr._join_boundary_text('我们看这个的。', '，结构很重要。', 'forced') == '我们看这个的结构很重要。'
      and local_asr._join_boundary_text('今天讲完了。', '明天见。', 'forced') == '今天讲完了，明天见。'
      and local_asr._join_boundary_text('因为。', '今天涨了。', 'pause') == '因为，今天涨了。'
      and local_asr._join_boundary_text('有根据。', '所以放心。', 'pause') == '有根据。所以放心。')

# 7. 回声幻觉无热词重试挽回原话（严禁直接清空）
class _EchoRetryStream:
    def __init__(self):
        self.hw = ''
    def set_option(self, k, v):
        if k == 'hotwords':
            self.hw = v
    def accept_waveform(self, sr, seg):
        pass
    @property
    def result(self):
        txt = '中证1000股指期货 币安 OKX UU远程 猛人学习 峰级线。' if self.hw else '今天看百分之三点五的二反转。'
        return _SchedDummyResult(txt) if False else type('R', (), {'tokens': [], 'timestamps': [], 'text': txt})()

class _EchoRetryRec:
    def __init__(self):
        self.calls = []
    def create_stream(self):
        return _EchoRetryStream()
    def decode_stream(self, s):
        self.calls.append(bool(s.hw))

_echo_rec = _EchoRetryRec()
_orig_q_iter = local_asr._iter_qwen_chunks
_orig_find_e = local_asr.find_model
_orig_rec_e = local_asr._recognizer
try:
    local_asr.find_model = lambda mid='': TMP / 'fake_qwen'
    local_asr._recognizer = lambda d, lang, mid='qwen3_asr': _echo_rec
    local_asr._iter_qwen_chunks = lambda p: [(0, local_asr.SR * 2, 1.0, 'eof', _np.ones(local_asr.SR * 2, dtype=_np.float32) * 0.2, local_asr.SR * 2, True)]
    _retry_out = local_asr.transcribe(
        TMP / 'echo.wav', 'zh', model_id='qwen3_asr',
        hotwords=['中证1000股指期货', '币安', 'OKX', 'UU远程', '猛人学习', '峰级线'],
        locked_words=['二反转'],
    )
    check('local_asr.transcribe：检出热词回声幻觉后自动无热词重试挽回原话，并执行带金钟罩的数字 ITN',
          _echo_rec.calls == [True, False]
          and len(_retry_out) == 1
          and _retry_out[0]['text'] == '今天看3.5%的二反转。',
          (_echo_rec.calls, _retry_out))
finally:
    local_asr._iter_qwen_chunks = _orig_q_iter
    local_asr.find_model = _orig_find_e
    local_asr._recognizer = _orig_rec_e
    local_asr.release()

# 若本机有猛人输入法下好的 Qwen3-ASR 0.6B 模型，只读借用真跑一次带热词推理
_real_shurufa = Path.home() / 'AppData' / 'Roaming' / 'Qingjian' / 'voice-model'
if (_real_shurufa / local_asr.QWEN_FOLDER / 'encoder.int8.onnx').is_file():
    local_asr.SHURUFA_ROOT = _real_shurufa
    _q_st = local_asr.status('qwen3_asr')
    check('Qwen3-ASR：自动识别并复用猛人输入法已下载的模型（where=shurufa）',
          _q_st['ready'] and _q_st['where'] == 'shurufa' and _q_st['supports_hotwords'] is True, _q_st)
    _q_wav = _real_shurufa / local_asr.QWEN_FOLDER / 'test_wavs' / 'raokouling.wav'
    if _q_wav.is_file():
        _q_16k = TMP / 'qwen_raokouling_16k.wav'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(_q_wav), '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', str(_q_16k)], check=True)
        _q_out = local_asr.transcribe(_q_16k, 'zh', model_id='qwen3_asr', hotwords=['紫色柿子树', '骨质疏松症', '摄制组'])
        _q_joined = ''.join(c['text'] for c in _q_out)
        check('Qwen3-ASR：真实中文绕口令 + 热词直注（紫色柿子树/骨质疏松症）精准命中并产出多句时间戳',
              len(_q_out) >= 2 and '紫色柿子树' in _q_joined and '骨质疏松症' in _q_joined and _q_out[0]['end'] > _q_out[0]['start'] > 0,
              _q_out)
        local_asr.release()
        check('Qwen3-ASR：释放后内存状态复位', not local_asr.status('qwen3_asr')['loaded'])

print(f'\n全部通过：{passed} 项')
import logging  # noqa: E402
logging.shutdown()  # 先关掉日志文件，否则临时文件夹删不干净
shutil.rmtree(TMP, ignore_errors=True)
