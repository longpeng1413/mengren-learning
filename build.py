"""打包成 exe：生成 dist-next\\猛人学习\\猛人学习.exe，再双击「更新到新版.bat」换进 dist。"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
# 默认打包到 dist-next，再用「更新到新版.bat」换进 dist（会保留缓存和日志）
DIST = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--dist=')), 'dist-next')

# 打包前构建离线前端单文件产物（app/web/dist/app.js 与 app.css），仅将运行产物打入安装包，不带入 node_modules
FRONTEND_DIR = ROOT / 'frontend'
WEB_DIST = ROOT / 'app' / 'web' / 'dist'
if '--skip-frontend' not in sys.argv and (FRONTEND_DIR / 'package.json').is_file():
    npm = shutil.which('npm.cmd') or shutil.which('npm')
    if npm and (FRONTEND_DIR / 'node_modules').is_dir():
        subprocess.run([npm, 'run', 'build'], cwd=FRONTEND_DIR, check=True)
    else:
        src_dir = FRONTEND_DIR / 'src'
        latest_src = max((p.stat().st_mtime for p in src_dir.rglob('*') if p.is_file()), default=0.0) if src_dir.is_dir() else 0.0
        dist_js = WEB_DIST / 'app.js'
        dist_css = WEB_DIST / 'app.css'
        if not dist_js.is_file() or not dist_css.is_file() or latest_src > min(dist_js.stat().st_mtime, dist_css.stat().st_mtime):
            raise RuntimeError(
                '检测到 frontend/src 有更新或缺少产物，但缺少 npm 或 frontend/node_modules，无法自动构建最新前端产物。'
                '请先安装依赖并运行 npm --prefix frontend run build（或显式传 --skip-frontend）。'
            )
        print('[警告] 未检测到 npm 或 frontend/node_modules，跳过前端重建并复用已有 app/web/dist 产物')
if not (WEB_DIST / 'app.js').is_file() or not (WEB_DIST / 'app.css').is_file():
    raise RuntimeError('缺少前端构建产物 app/web/dist/app.js 或 app.css，请先运行 npm --prefix frontend run build')
# 截图认字（2026-11-11，PP-OCRv6，core/ppocr.py）：模型先下好（在 RapidOCR 自己的 models 文件夹），跟着软件一起打包，用户不用下载
subprocess.run([sys.executable, '-c', 'import sys; sys.path.insert(0, "app"); from core import ppocr; print("认字模型：", ppocr.ensure_models())'],
               cwd=ROOT, check=True)
api_hidden = [f'api.{p.stem}' for p in sorted((ROOT / 'app' / 'api').glob('*.py')) if p.stem != '__init__']
core_hidden = [f'core.{p.stem}' for p in sorted((ROOT / 'app' / 'core').glob('*.py')) if p.stem != '__init__']
hidden_args = []
for mod in ('websocket', 'pystray._win32', *api_hidden, *core_hidden):
    hidden_args.extend(['--hidden-import', mod])

args = [
    sys.executable, '-m', 'PyInstaller', '--noconfirm', '--clean', '--windowed',
    '--name', '猛人学习',
    '--icon', str(ROOT / 'app' / 'assets' / 'icon.ico'),
    '--paths', str(ROOT / 'app'),
    '--add-data', f'{ROOT / "app" / "web"};web',
    *hidden_args,
    '--collect-all', 'edge_tts',  # 朗读（Edge 在线声音），LGPLv3，许可证随包附上
    '--collect-all', 'pypdfium2', '--collect-all', 'pypdfium2_raw', '--collect-all', 'pypdfium2_cfg',
    # 本机识别（2026-11-10）：sherpa-onnx 连同它自带的 onnxruntime.dll 等运行库一起打包；它要用 numpy，所以不再排除 numpy
    '--collect-all', 'sherpa_onnx',
    # 截图认字（2026-11-11）：RapidOCR（连同 PP-OCRv6 模型和配置文件）+ onnxruntime + OpenCV。
    # 它的 onnxruntime 和上面 sherpa-onnx 的不是同一份，只在单独的认字小进程里用（main.py --ocr-worker），不会撞
    '--collect-all', 'rapidocr', '--collect-all', 'onnxruntime',
    '--exclude-module', 'tkinter',
    '--exclude-module', 'anthropic',
    '--exclude-module', 'httpx',
    '--exclude-module', 'httpx2',
    '--exclude-module', 'httpcore',
    '--exclude-module', 'httpcore2',
    '--exclude-module', 'h11',
    '--exclude-module', 'anyio',
    '--exclude-module', 'sniffio',
    '--exclude-module', 'pydantic',
    '--exclude-module', 'pydantic_core',
    '--exclude-module', 'annotated_types',
    '--exclude-module', 'jiter',
    '--exclude-module', 'docstring_parser',
    '--exclude-module', 'typing_inspection',
    '--exclude-module', 'pytest',
    '--exclude-module', 'pyflakes',
    '--exclude-module', 'pip',
    '--exclude-module', 'setuptools',
    '--exclude-module', 'wheel',
    '--distpath', str(ROOT / DIST), '--workpath', str(ROOT / 'build'), '--specpath', str(ROOT / 'build'),
    str(ROOT / 'app' / 'main.py'),
]
code = subprocess.call(args, cwd=ROOT)
# exe 旁边放「猛人学习.exe.config」：解压出来的文件带「来自网络」标记时，.NET 照样加载软件自带的组件
# （不然窗口建不出来、双击没反应，2026-11-09 朋友的电脑；见 app/core/unblock.py）。软件内更新会把它一起换过去。
EXE_CONFIG = ('<?xml version="1.0" encoding="utf-8"?>\r\n<configuration>\r\n  <runtime>\r\n'
              '    <loadFromRemoteSources enabled="true"/>\r\n  </runtime>\r\n</configuration>\r\n')
if code == 0:
    (ROOT / DIST / '猛人学习' / '猛人学习.exe.config').write_text(EXE_CONFIG, encoding='utf-8', newline='')
    # OpenCV 读视频用的组件（30 MB）：截图认字只读图片，用不上
    for f in (ROOT / DIST / '猛人学习' / '_internal' / 'cv2').glob('opencv_videoio_ffmpeg*.dll'):
        f.unlink()
print(f'\n打包完成：{DIST}\\猛人学习\\猛人学习.exe' if code == 0 else '\n打包失败（如果提示「拒绝访问」，请先关闭正在运行的猛人学习）')
sys.exit(code)
