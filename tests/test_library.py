"""媒体库树形显示、排列、拖动排序、合并、改名，以及电子书 / 老版 Office / 演示文稿的读取（2026-10-14）。不联网。
运行：.venv\\Scripts\\python tests\\test_library.py"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

for _old in Path(tempfile.gettempdir()).glob('mengren-lib-test-*'):
    shutil.rmtree(_old, ignore_errors=True)
TMP = Path(tempfile.mkdtemp(prefix='mengren-lib-test-'))
os.environ['APPDATA'] = str(TMP / 'appdata')
os.environ['LOCALAPPDATA'] = str(TMP / 'local')
ROOT = Path(__file__).resolve().parents[1]
TM = ROOT / 'test-media'
if not (TM / '演示视频.mp4').exists():
    subprocess.run([sys.executable, str(ROOT / 'tests' / 'make_test_media.py')], check=True)
if not (TM / '测试书籍.pdf').exists():
    subprocess.run([sys.executable, str(ROOT / 'tests' / 'make_test_book.py')], check=True)
if not (TM / '测试电子书.epub').exists():
    subprocess.run([sys.executable, str(ROOT / 'tests' / 'make_test_ebooks.py')], check=True)
(TMP / 'appdata' / '猛人学习').mkdir(parents=True)
(TMP / 'appdata' / '猛人学习' / 'settings.json').write_text(json.dumps({'storage_dir': str(TMP / 'store')}), encoding='utf-8')
sys.path.insert(0, str(ROOT / 'app'))

from bridge import Api  # noqa: E402
from core import book, config, doc as docs, library, tasks  # noqa: E402

api = Api()
passed = skipped = 0


def check(name, cond, detail=''):
    global passed
    if not cond:
        print('✗', name, detail)
        raise SystemExit(1)
    passed += 1
    print('✓', name)


# ------------------------------------------------------------ 新格式 ----
for fname, kind in (('测试电子书.epub', 'epub'), ('测试电子书.mobi', 'mobi'), ('测试演示.pptx', 'pptx'), ('测试文档.doc', 'doc'), ('测试演示.ppt', 'ppt')):
    if not (TM / fname).exists():
        print('（跳过：没有', fname, '，这台电脑没有 WPS / Office 生成它）')
        skipped += 1
        continue
    info = book.read(str(TM / fname))
    chs = [c['title'] for c in book.detect_chapters(info)]
    check(f'读取 {kind}：分出两章、正文读对', info['kind'] == kind and chs == ['第一章 趋势的起点', '第二章 仓位的分配']
          and '金字塔' in ''.join(p['text'] for p in info['pages']), (info['kind'], chs))
    if kind in ('epub', 'mobi', 'pptx'):
        check(f'读取 {kind}：书名作者、图片抽出来', info['title'] in ('测试电子书', '测试演示') and info['author'] == '测试作者'
              and any(p.get('images') for p in info['pages']) and all(Path(x).exists() for p in info['pages'] for x in p.get('images') or []))
check('新格式都在媒体库里列出、txt 不列', {'.epub', '.mobi', '.azw3', '.doc', '.ppt', '.pptx'} <= book.LIB_EXT and '.txt' not in book.LIB_EXT)
check('模板自带的作者、标题不用（之后用文件名）', book.ebook.clean_meta({'title': '空白演示', 'author': 'Administrator'}) == {'title': '', 'author': ''})
try:
    bad = TMP / '坏的.mobi'
    bad.write_bytes(b'0' * 100)
    book.read(str(bad))
    check('坏的电子书：说明原因', False)
except book.BookError as e:
    check('坏的电子书：说明原因', 'MOBI' in str(e) or '坏' in str(e), str(e))

# ------------------------------------------------------------ 准备一个多层的课程文件夹 ----
VID = TM / '演示视频.mp4'
C = TMP / '课程'
(C / '1、第一讲').mkdir(parents=True)
for n in ('2、b', '10、c', '1、a'):
    shutil.copy(VID, C / '1、第一讲' / f'{n}.mp4')
    time.sleep(0.05)
shutil.copy(VID, C / '第三讲.mp4')
time.sleep(0.05)
(C / '资料').mkdir()
shutil.copy(TM / '测试书籍.pdf', C / '资料' / '讲义.pdf')
shutil.copy(TM / '测试电子书.epub', C / '资料' / '补充.epub')
(C / '资料' / '说明.txt').write_text('说明', encoding='utf-8')
(C / '资料' / 'x.srt').write_text('1', encoding='utf-8')
(C / '资料' / '附件.zip').write_bytes(b'0')
time.sleep(0.05)
shutil.copy(VID, C / '预告.mp4')
(C / '_关键帧缓存').mkdir()
shutil.copy(VID, C / '_关键帧缓存' / 'v.mp4')
(C / '空文件夹').mkdir()

check('序号：1、 01. 第三讲 三、 1.2 都认得；没序号的认不出', library.number_key('1、a') == (1,) and library.number_key('01. x') == (1,)
      and library.number_key('第三讲') == (3,) and library.number_key('三、总结') == (3,) and library.number_key('1.2 小节') == (1, 2)
      and library.number_key('预告') is None and library.number_key('《峰级分析》10.08') is None and library.number_key('第20期 新手') == (20,))

# 先单独加子文件夹「资料」，绑定老师
t1 = config.save_teacher({'name': '资料老师'})
t2 = config.save_teacher({'name': '课程老师'})
r = api.call('library_add_folder', {'path': str(C / '资料')})
check('加文件夹：告诉界面加了几个、跳过了哪些格式（txt、字幕不算）', r['status'] == 'added' and r['doc'] == 2 and r['skipped'] == {'.zip': 1}, r)
api.call('library_set', {'path': str(C / '资料'), 'teacher': t1['id']})
shutil.copy(VID, TMP / '单独.mp4')
api.call('library_add_files', {'paths': [str(TMP / '单独.mp4'), str(C / '预告.mp4')]})

# 再加上层「课程」：先问
r = api.call('library_add_folder', {'path': str(C)})
check('再加上层文件夹：先问要不要合并', r['status'] == 'need_merge' and r['children'] == ['资料'] and r['files'] == 1 and r['groups'] is None, r)
r = api.call('library_add_folder', {'path': str(C), 'merge': True})
tree = r['groups']
check('合并：原来单独加的子文件夹和文件并进来，最上层只剩「单独.mp4」和「课程」（按加入先后）',
      [n['name'] for n in tree] == ['单独', '课程'] and r['merged'], [n['name'] for n in tree])
course = tree[1]
check('按实际层级显示：带序号的按序号在前，没序号的按下载时间在后；「_」开头的、空文件夹不列',
      [c['name'] for c in course['children']] == ['1、第一讲', '第三讲', '资料', '预告'], [c['name'] for c in course['children']])
lesson = course['children'][0]
check('子文件夹里按序号排（10 排在 2 后面）', [c['name'] for c in lesson['children']] == ['1、a', '2、b', '10、c'] and lesson['count'] == 3)
check('文件夹显示里面一共几个', course['count'] == 3 + 1 + 2 + 1)
ziliao = course['children'][2]
check('合并后原来的设置带过来（绑定的老师）', ziliao['teacher'] == t1['id'] and not ziliao['top'])
check('老师：自己绑定的用自己的', library.folder_teacher(str(C / '资料' / '讲义.pdf')) == t1['id'])
check('老师：没绑定的沿用上一层，上一层也没有就是无', library.folder_teacher(str(C / '1、第一讲' / '1、a.mp4')) == '')
api.call('library_set', {'path': str(C), 'teacher': t2['id']})
check('老师：上层绑定后，没单独绑定的子文件夹沿用上层', library.folder_teacher(str(C / '1、第一讲' / '1、a.mp4')) == t2['id']
      and library.folder_teacher(str(C / '资料' / '讲义.pdf')) == t1['id'])

# 不写课程重点（按文件夹设，下层沿用，可以单独改回来）
api.call('library_set', {'path': str(C), 'no_summary': True})
course = api.call('library', {})['groups'][1]
first = course['children'][0]
check('不写课程重点：上层设了，下层文件夹和里面的课沿用', course['summary'] == 'off' and course['no_summary']
      and first['summary'] == '' and first['no_summary'] and first['children'][0]['no_summary']
      and library.folder_no_summary(str(C / '1、第一讲' / '1、a.mp4')), first)
api.call('library_set', {'path': str(C / '资料'), 'no_summary': False})
ziliao = next(c for c in api.call('library', {})['groups'][1]['children'] if c['name'] == '资料')
check('不写课程重点：子文件夹可以单独改回要写', ziliao['summary'] == 'on' and not ziliao['no_summary']
      and not library.folder_no_summary(str(C / '资料' / '讲义.pdf')) and library.folder_no_summary(str(C / '预告.mp4')))
api.call('library_set', {'path': str(C / '1、第一讲'), 'no_summary': True})
check('不写课程重点：和上层一样的不单独记', library._key(str(C / '1、第一讲')) not in library.load()['dirs'])
api.call('library_set', {'path': str(C), 'no_summary': False})
api.call('library_set', {'path': str(C / '资料'), 'no_summary': False})
check('不写课程重点：都改回来以后，设置清干净（资料的老师还在）', not library.folder_no_summary(str(C / '预告.mp4'))
      and library.load()['dirs'][library._key(str(C / '资料'))] == {'teacher': t1['id'], 'collapsed': False}, library.load()['dirs'])

r = api.call('library_add_folder', {'path': str(C / '1、第一讲')})
check('上层已经在了，再加子文件夹：提示已经在里面了，不重复加', r['status'] == 'inside' and r['parent_name'] == '课程')
check('同一个文件夹再加一次：提示已经有了', api.call('library_add_folder', {'path': str(C)})['status'] == 'exists')

# 拖动排序
r = api.call('library_reorder', {'parent': str(C), 'names': ['预告.mp4', '1、第一讲', '资料', '第三讲.mp4']})
check('拖动：没序号的可以放到任意位置，带序号的之间还是按序号', [c['name'] for c in r['groups'][1]['children']] == ['预告', '1、第一讲', '资料', '第三讲'],
      [c['name'] for c in r['groups'][1]['children']])
r = api.call('library_reorder', {'parent': str(C), 'names': ['第三讲.mp4', '预告.mp4', '1、第一讲', '资料']})
check('拖动：带序号的拖乱了不算（保持序号顺序，界面会提示改名）', [c['name'] for c in r['groups'][1]['children']] == ['1、第一讲', '预告', '第三讲', '资料'],
      [c['name'] for c in r['groups'][1]['children']])
r = api.call('library_reorder', {'parent': '', 'names': [str(C), str(TMP / '单独.mp4')]})
check('拖动：最上层随意排', [n['name'] for n in r['groups']] == ['课程', '单独'])
api.call('library_set', {'path': str(C / '1、第一讲'), 'collapsed': True})
check('下层文件夹可以收起，记住', next(c for c in library.view()[0]['children'] if c['name'] == '1、第一讲')['collapsed'])

# 不合并：重复加入
D = TMP / '另一门课'
(D / '子').mkdir(parents=True)
shutil.copy(VID, D / '子' / '视频.mp4')
api.call('library_add_folder', {'path': str(D / '子')})
r = api.call('library_add_folder', {'path': str(D), 'merge': False})
check('不合并：上层照样加入，子文件夹出现两次', [n['name'] for n in r['groups']][-2:] == ['子', '另一门课'] and r['groups'][-1]['children'][0]['name'] == '子')
api.call('library_remove', {'kind': 'folder', 'path': str(D)})
api.call('library_remove', {'kind': 'folder', 'path': str(D / '子')})

# Agent 看到的还是原来的格式
from core import workflow  # noqa: E402
items = workflow.find(course='课程')
check('Agent 查找：按显示顺序摊平，带子文件夹名', [x['name'] for x in items][:3] == ['1、a', '2、b', '10、c'] and items[0]['sub'] == '1、第一讲', [x['name'] for x in items])

# ------------------------------------------------------------ 改名 ----
f = C / '1、第一讲' / '2、b.mp4'
d = docs.new(str(f), {'duration': 40})
d.update(segments=[{'start': 0, 'end': 1, 'text': '你好', 'tr': ''}], summary='重点')
docs.save(str(f), d)
config.set_position(str(f), 12.0, 40)
config.add_recent(str(f), '2、b')
r = api.call('rename', {'path': str(f), 'name': '2、改过的名字'})
nf = C / '1、第一讲' / '2、改过的名字.mp4'
nd = docs.load(str(nf))
check('改文件名：电脑上的文件、字幕文件一起改，扩展名不变', r['ok'] and r['path'] == str(nf) and nf.exists() and not f.exists()
      and docs.sidecar(str(nf)).exists() and not docs.sidecar(str(f)).exists(), r)
check('改文件名：标题、记的路径跟着改，旧路径记下来（剪藏时找原来的笔记）', nd['title'] == '2、改过的名字' and nd['media'] == str(nf)
      and str(f) in nd['media_history'] and nd['summary'] == '重点')
check('改文件名：播放进度、最近打开跟着改', config.get_position(str(nf)) == 12.0 and any(x['path'] == str(nf) for x in config.load()['recent']))
r = api.call('rename', {'path': str(nf), 'name': '1、a'})
check('改名：同名已经有了，不改并说明', not r['ok'] and '同名' in r['error'])
r = api.call('rename', {'path': str(nf), 'name': 'a/b'})
check('改名：不能用的符号，不改并说明', not r['ok'] and '不能' in r['error'])
tasks.claim(docs.media_key(str(nf)), 'x-task')
(tasks.TASKS_DIR).mkdir(parents=True, exist_ok=True)
(tasks.TASKS_DIR / 'x-task.json').write_text(json.dumps({'task_id': 'x-task', 'status': 'running', 'pid': os.getpid(), 'path': str(nf)}), encoding='utf-8')
r = api.call('rename', {'path': str(nf), 'name': '2、又改'})
check('改名：后台正在整理这节课，不改', not r['ok'] and '整理' in r['error'])
r = api.call('rename', {'path': str(C / '1、第一讲'), 'name': '01、第一讲'})
check('改文件夹：里面有课正在整理，不改', not r['ok'] and '整理' in r['error'])
tasks.release(docs.media_key(str(nf)), 'x-task')

# 改文件夹名
api.call('library_reorder', {'parent': str(C / '1、第一讲'), 'names': ['1、a.mp4', '2、改过的名字.mp4', '10、c.mp4']})
api.call('library_set', {'path': str(C / '1、第一讲'), 'teacher': t1['id']})
r = api.call('rename', {'path': str(C / '1、第一讲'), 'name': '01、第一讲'})
L = C / '01、第一讲'
nd = docs.load(str(L / '2、改过的名字.mp4'))
check('改文件夹名：电脑上的文件夹改了，里面的字幕文件记的路径跟着改', r['ok'] and L.is_dir() and nd['media'] == str(L / '2、改过的名字.mp4')
      and str(nf) in nd['media_history'])
check('改文件夹名：绑定的老师、收起状态跟着走', library.folder_teacher(str(L / '1、a.mp4')) == t1['id']
      and next(c for c in library.view()[0]['children'] if c['name'] == '01、第一讲')['collapsed'])
check('改文件夹名：播放进度跟着走', config.get_position(str(L / '2、改过的名字.mp4')) == 12.0)
r = api.call('rename', {'path': str(C), 'name': '课程（改名）'})
C2 = TMP / '课程（改名）'
check('改最上层文件夹名：媒体库里的名字、路径跟着改', r['ok'] and r['groups'][0]['name'] == '课程（改名）' and r['groups'][0]['path'] == str(C2)
      and library.folder_teacher(str(C2 / '01、第一讲' / '1、a.mp4')) == t1['id'] and library.folder_teacher(str(C2 / '第三讲.mp4')) == t2['id'])

# 剪藏过的课改名后再剪藏：保留 Obsidian 里原来的文件名
vault = TMP / '库'
(vault / '猛人学习').mkdir(parents=True)
v = C2 / '第三讲.mp4'
dv = docs.new(str(v), {'duration': 40})
dv.update(segments=[{'start': 0, 'end': 1, 'text': '你好。', 'tr': ''}], summary='重点')
c1 = docs.clip(dv, str(vault), '猛人学习')
dv['clip'] = {'path': c1['path'], 'img_base': c1['img_base']}
docs.save(str(v), dv)
moved = vault / '我的分类' / Path(c1['path']).name  # 用户在 Obsidian 里把笔记挪了地方
moved.parent.mkdir()
os.replace(c1['path'], moved)
api.call('rename', {'path': str(v), 'name': '第三讲（新名字）'})
dv2 = docs.load(str(C2 / '第三讲（新名字）.mp4'))
c2 = docs.clip(dv2, str(vault), '猛人学习')
check('改名后再剪藏：找到挪过地方的原笔记，文件名不变', c2['path'] == str(moved) and not (vault / '猛人学习' / '第三讲（新名字）.md').exists(), c2['path'])
check('改名后再剪藏：插图沿用原来的名字（不多出一套新图片）', c2['img_base'] == '第三讲')

# 剪藏记录记到了别的课上（2026-11-10：剪藏时切了课，「下」记成了「风险敞口」的笔记）：不能覆盖别人的笔记
w = C2 / '01、第一讲' / '1、a.mp4'
dw = docs.new(str(w), {'duration': 40})
dw.update(segments=[{'start': 0, 'end': 1, 'text': '别的课。', 'tr': ''}], summary='别的重点', reviewed=True)
dw['clip'] = {'path': c2['path'], 'img_base': c2['img_base'], 'file_hash': c2['file_hash']}  # 记的是「第三讲」的笔记
before = Path(c2['path']).read_text(encoding='utf-8')
c3 = docs.clip(dw, str(vault), '猛人学习')
check('剪藏记录记错了课：不覆盖别的课的笔记，另写自己的', Path(c2['path']).read_text(encoding='utf-8') == before
      and c3['path'] != c2['path'] and '别的重点' in Path(c3['path']).read_text(encoding='utf-8') and c3['img_base'] != c2['img_base'], c3['path'])
c4 = docs.clip(dict(dw, clip={'path': c3['path'], 'img_base': c3['img_base'], 'file_hash': c3['file_hash']}), str(vault), '猛人学习')
check('剪藏记录对的：照常更新原来那篇', c4['path'] == c3['path'])
gone = docs.new(str(C2 / '外面改了名.mp4'), {'duration': 40})  # 视频在软件外面改了名：笔记里写的旧视频已经不在了，照旧更新原笔记
gone.update(segments=dw['segments'], summary='改名后的重点', clip={'path': c3['path'], 'img_base': c3['img_base'], 'file_hash': c3['file_hash']})
Path(c3['path']).write_text(Path(c3['path']).read_text(encoding='utf-8').replace(w.as_posix(), (C2 / '旧名字.mp4').as_posix()), encoding='utf-8')
c5 = docs.clip(gone, str(vault), '猛人学习', force=True)
check('笔记里写的视频已经不在了（在软件外面改过名）：照旧更新原笔记', c5['path'] == c3['path'], c5['path'])
old = vault / '.stversions' / '猛人学习' / '别的名字~20261029-180411.md'  # Syncthing 留的旧版本里有这节课的旧笔记
old.parent.mkdir(parents=True)
old.write_text(Path(c3['path']).read_text(encoding='utf-8').replace((C2 / '旧名字.mp4').as_posix(), w.as_posix()), encoding='utf-8')
Path(c3['path']).unlink()  # 用户删了这节课的笔记再剪藏
c6 = docs.clip(dw, str(vault), '猛人学习')
check('「.」开头的文件夹（.stversions 旧版本）里的旧副本不当成这节课的笔记', '.stversions' not in c6['path'] and Path(c6['path']).is_file(), c6['path'])
c7 = docs.clip(dict(dw, clip={'path': str(old)}), str(vault), '猛人学习')
check('上次记的笔记在「.」开头的文件夹里：不用它', c7['path'] == c6['path'] and '.stversions' not in c7['path'], c7['path'])
docs.save(str(w), dw)
r = api.call('clip_record', {'path': str(w), 'clip': {'path': c3['path'], 'time': c3['time']}})
check('剪藏完已切到别的课：记录写回剪藏的那节课', r['ok'] and docs.load(str(w))['clip']['path'] == c3['path'], r)

# PDF 改名：同名的 Word 参考一起改
shutil.copy(TM / '测试书籍.pdf', C2 / '资料' / '书.pdf')
(C2 / '资料' / '书.docx').write_bytes(b'PK')
api.call('rename', {'path': str(C2 / '资料' / '书.pdf'), 'name': '新书'})
check('PDF 改名：同名的 Word 参考一起改', (C2 / '资料' / '新书.pdf').exists() and (C2 / '资料' / '新书.docx').exists() and not (C2 / '资料' / '书.docx').exists())

# 移除最上层文件夹：里面的设置和顺序一起清掉（不留垃圾）
api.call('library_remove', {'kind': 'folder', 'path': str(C2)})
lib = library.load()
check('移除文件夹：它下面的老师绑定、拖好的顺序一起清掉', not lib['dirs'] and not lib['orders'], (lib['dirs'], lib['orders']))

# 里程碑 1 回归测试：单课 sidecar 损坏字段隔离容错 + Windows 260 字符路径长度保护
_bad_dir = TMP / 'bad_sidecar_dir'
_bad_dir.mkdir()
_bad_v1 = _bad_dir / '1、坏课.mp4'
_bad_v2 = _bad_dir / '2、好课.mp4'
_bad_v1.write_bytes(b'0')
_bad_v2.write_bytes(b'0')
docs.sidecar(str(_bad_v1)).write_text(json.dumps({'segments': 12345, 'doubts': 'not-a-list', 'summary': {'x': 1}, 'clip': 999}), encoding='utf-8')
library.add_folder(str(_bad_dir))
_v_bad = library.view()
_bad_node = next((n for n in _v_bad if Path(n['path']) == _bad_dir), None)
_bad_item = next((c for c in (_bad_node or {}).get('children', []) if Path(c['path']) == _bad_v1), None)
check('媒体库容错：单课 sidecar 字段类型损坏不炸毁 library.view()，且不残留脏状态字段',
      _bad_node is not None and _bad_node['count'] == 2 and _bad_item is not None
      and 'summary' not in _bad_item and 'clipped' not in _bad_item, _bad_item)
if os.name == 'nt':
    _long_err = ''
    try:
        library.rename(str(_bad_v2), '超长文件名' * 40)
    except ValueError as e:
        _long_err = str(e)
    check('媒体库改名：接近 Windows 260 字符限制时提前给出中文提示', '太长' in _long_err, _long_err)
    # 文件夹内已有 .猛人学习.json.bak 时改短名不被误拦
    _short_dir = TMP / ('较长的测试文件夹名_' + 'a' * 30)
    _short_dir.mkdir()
    _sv = _short_dir / '1、课程.mp4'
    _sv.write_bytes(b'0')
    docs.sidecar(str(_sv)).write_text(json.dumps({'segments': []}), encoding='utf-8')
    docs.sidecar(str(_sv)).with_name(docs.sidecar(str(_sv)).name + '.bak').write_text('{}', encoding='utf-8')
    _renamed_short = library.rename(str(_short_dir), '短名')
    check('媒体库改名：文件夹含 .json/.bak 时改短名不被误拦', Path(_renamed_short).name == '短名' and Path(_renamed_short).is_dir())
    shutil.rmtree(_renamed_short, ignore_errors=True)
library.remove('folder', str(_bad_dir))

# 里程碑 2 专项测试：SQLite index.db 损坏重建、增量刷新、200课性能、Obsidian note_index 缓存
from core import index as idx_mod  # noqa: E402
_idx_dir = TMP / 'idx_perf_course'
_idx_dir.mkdir()
for _i in range(1, 201):
    _mp = _idx_dir / f'{_i:03d}、第{_i}课.mp4'
    _mp.write_bytes(b'0')
    docs.sidecar(str(_mp)).write_text(json.dumps({
        'version': 1, 'media': str(_mp), 'title': f'第{_i}课', 'duration': 60,
        'segments': [{'start': 0.0, 'end': 2.0, 'text': f'第{_i}课内容', 'tr': ''}],
        'summary': f'重点{_i}', 'steps': {'summary': '2026-12-01', 'review': '2026-12-01'},
    }, ensure_ascii=False), encoding='utf-8')
library.add_folder(str(_idx_dir))
_v1 = library.view()  # 首次构建索引
_node_idx = next(n for n in _v1 if Path(n['path']) == _idx_dir)
check('index.db：首次扫描200节课完整返回且已写入缓存', _node_idx['count'] == 200 and idx_mod.db_path().is_file())

# 统计二次 view() 的 sidecar 读取次数（应为 0）与耗时
_read_cnt = [0]
_orig_read_text = Path.read_text


def _counting_read(self, *a, **k):
    if self.name.endswith(docs.SUFFIX):
        _read_cnt[0] += 1
    return _orig_read_text(self, *a, **k)


Path.read_text = _counting_read
try:
    _t0 = time.perf_counter()
    _v2 = library.view()
    _dt_ms = (time.perf_counter() - _t0) * 1000.0
finally:
    Path.read_text = _orig_read_text
check(f'index.db：200节课二次刷新命中缓存（0次重读JSON，耗时 {_dt_ms:.1f}ms）',
      _read_cnt[0] == 0 and len(_v2) == len(_v1) and _dt_ms < 500, (_read_cnt[0], _dt_ms))

# 修改其中 1 节课的 sidecar：仅重读这一节
_p_chg = _idx_dir / '005、第5课.mp4'
_sc_chg = docs.sidecar(str(_p_chg))
_sc_chg.write_text(json.dumps({
    'version': 1, 'media': str(_p_chg), 'title': '第5课改', 'duration': 60,
    'segments': [{'start': 0.0, 'end': 2.0, 'text': '改过的', 'tr': ''}],
    'summary': '', 'steps': {},
}, ensure_ascii=False), encoding='utf-8')
_os_ut = os.stat(_sc_chg)
os.utime(_sc_chg, ns=(_os_ut.st_atime_ns, _os_ut.st_mtime_ns + 1_000_000_000))
_read_cnt[0] = 0
Path.read_text = _counting_read
try:
    _v3 = library.view()
finally:
    Path.read_text = _orig_read_text
_n3 = next(n for n in _v3 if Path(n['path']) == _idx_dir)
_c5 = next(c for c in _n3['children'] if Path(c['path']) == _p_chg)
check('index.db：仅修改1课 sidecar 时增量刷新（只读1次）且状态同步更新',
      _read_cnt[0] == 1 and not _c5.get('summary'), (_read_cnt[0], _c5))

# 损坏 index.db 后自动重建不报错
idx_mod.close_all()
idx_mod.db_path().write_bytes(b'CORRUPTED-SQLITE-HEADER-GARBAGE')
_v4 = library.view()
check('index.db：文件损坏时自动重建并正常返回媒体库',
      next(n for n in _v4 if Path(n['path']) == _idx_dir)['count'] == 200)

# Obsidian note_index 缓存命中与失效回退
_nv = TMP / 'note_cache_vault'
(_nv / '猛人学习').mkdir(parents=True)
_nv_media = _idx_dir / '001、第1课.mp4'
_nv_note = _nv / '猛人学习' / '第1课笔记.md'
_nv_note.write_text(f'---\n视频文件: "{_nv_media.as_posix()}"\n剪藏: 猛人学习\n---\n\n# 第1课\n', encoding='utf-8')
_f1 = docs.find_note(_nv, str(_nv_media))
_walk_cnt = [0]
_orig_walk = os.walk


def _counting_walk(*a, **k):
    _walk_cnt[0] += 1
    return _orig_walk(*a, **k)


os.walk = _counting_walk
try:
    _f2 = docs.find_note(_nv, str(_nv_media))
finally:
    os.walk = _orig_walk
check('index.db：Obsidian note_index 命中缓存免 os.walk', _f1 == _nv_note and _f2 == _nv_note and _walk_cnt[0] == 0, (_f2, _walk_cnt[0]))
_nv_note2 = _nv / '猛人学习' / '迁移目录' / '第1课笔记.md'
_nv_note2.parent.mkdir()
os.replace(_nv_note, _nv_note2)
_f3 = docs.find_note(_nv, str(_nv_media))
check('index.db：原笔记移动后缓存自动失效并回退 os.walk 找到新位置', _f3 == _nv_note2, _f3)

library.remove('folder', str(_idx_dir))

# 老师语言变更 & do_open 幽灵老师 & storage_root 启动期缓存验证
_gh_dir = TMP / 'ghost_teacher_dir'
_gh_dir.mkdir()
_gh_mp4 = _gh_dir / '01、测试课.mp4'
shutil.copy(ROOT / 'test-media' / '演示视频.mp4', _gh_mp4)
docs.save(str(_gh_mp4), {'version': 1, 'media': str(_gh_mp4), 'title': '测试课', 'duration': 30,
                          'segments': [{'start': 0.0, 'end': 1.0, 'text': 'hello', 'tr': ''}]})
_gh_t = config.save_teacher({'name': '绑定老师', 'lang': 'zh'})
library.add_folder(str(_gh_dir))
library.set_folder(str(_gh_dir), teacher=_gh_t['id'])
from bridge import Api  # noqa: E402
Api().call('open', {'path': str(_gh_mp4)})
_v_gh1 = library.view()
_n_gh1 = next(n for n in _v_gh1 if Path(n['path']) == _gh_dir)
_c_gh1 = _n_gh1['children'][0]
check('index.db：修改老师语言 lang=en 后缓存自动失效更新 pending（包含 translate）',
      'translate' not in (_c_gh1.get('pending') or []))
config.save_teacher(dict(_gh_t, lang='en'))
_v_gh2 = library.view()
_c_gh2 = next(n for n in _v_gh2 if Path(n['path']) == _gh_dir)['children'][0]
check('index.db：老师语言改为 en 后无需清库即更新 pending 为含 translate',
      'translate' in (_c_gh2.get('pending') or []), _c_gh2)

# 取消文件夹老师绑定后，do_open 不在 index.db 留下幽灵老师
library.set_folder(str(_gh_dir), teacher='')
_v_gh3 = library.view()
_c_gh3 = next(n for n in _v_gh3 if Path(n['path']) == _gh_dir)['children'][0]
check('do_open + index.db：取消文件夹老师绑定后不残留幽灵老师',
      (_c_gh3.get('teacher') or '') == '', _c_gh3)
library.remove('folder', str(_gh_dir))
config.delete_teacher(_gh_t['id'])

# paths.storage_root() 启动期缓存：改 settings.json 的 storage_dir 但未重启时不分裂目录
from core import paths as _paths_mod  # noqa: E402
_sr_before = _paths_mod.storage_root()
_sr_alt = TMP / 'alt_storage_root'
_sr_alt.mkdir()
config.update({'storage_dir': str(_sr_alt)})
_sr_mid = _paths_mod.storage_root()
_paths_mod.refresh()
_sr_after = _paths_mod.storage_root()
config.update({'storage_dir': ''})
_paths_mod.refresh()
check('paths.storage_root：改 storage_dir 未重启（未 refresh）不分裂目录，refresh 后生效',
      _sr_mid == _sr_before and _sr_after == _sr_alt, (_sr_before, _sr_mid, _sr_after))

idx_mod.close_all()

r = subprocess.run([sys.executable, '-m', 'pyflakes', str(ROOT / 'app' / 'core' / 'library.py'), str(ROOT / 'app' / 'core' / 'ebook.py')], capture_output=True, text=True)
check('pyflakes', r.returncode == 0, r.stdout)
print(f'\n全部通过：{passed} 项' + (f'（跳过 {skipped} 项）' if skipped else ''))
import logging  # noqa: E402
logging.shutdown()
shutil.rmtree(TMP, ignore_errors=True)
