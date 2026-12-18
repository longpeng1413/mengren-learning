// 在真实窗口里跑的界面自测（由 main.py --selftest= 执行）
Promise.race([new Promise(r => setTimeout(() => r((window.__R || []).concat(['TIMEOUT'])), 240000)), (async () => {
  const R = window.__R = [];
  const ok = (name, cond, info) => {
    const line = (cond ? 'PASS ' : 'FAIL ') + name + (cond || info === undefined ? '' : ' :: ' + JSON.stringify(info));
    R.push(line);
    api('log', { level: 'info', message: '自测 ' + line }).catch(() => {});  // 程序中途退出时，日志里能看到测到哪一步
  };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let nativeDialogCalls = 0;
  const _origConfirm = window.confirm, _origPrompt = window.prompt;
  window.confirm = (...args) => { nativeDialogCalls++; return _origConfirm.apply(window, args); };
  window.prompt = (...args) => { nativeDialogCalls++; return _origPrompt.apply(window, args); };
  const answerModal = async (answer, timeout = 3000) => {
    if (!(await until(() => $('#dlgModal')?.open, timeout))) return null;
    const msg = $('#modalMsg')?.textContent || '';
    const wrap = $('#modalInputWrap');
    if (wrap && !wrap.hidden && typeof answer === 'string') {
      $('#modalInput').value = answer;
    }
    if (answer === false || answer === null) $('#modalCancel').click();
    else $('#modalOk').click();
    await until(() => !$('#dlgModal')?.open, 2000);
    return msg;
  };
  const withModal = async (answer, triggerFn, timeout = 3000) => {
    const p = Promise.resolve().then(() => triggerFn());
    const msg = await answerModal(answer, timeout);
    const res = await p;
    return { msg, res };
  };
  const withFakeShotExports = async fn => {
    const realApi = api, requests = [];
    api = async (name, body = {}) => {
      if (name === 'shot_copy' || name === 'shot_save') {
        requests.push({ name, body: JSON.parse(JSON.stringify(body)) });
        return name === 'shot_save' ? { ok: true, path: '测试截图.png' } : { ok: true };
      }
      return realApi(name, body);
    };
    try { await fn(requests); } finally { api = realApi; }
  };
  const until = async (fn, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await fn()) return true; } catch (e) {} await wait(100); } return false; };
  const v = document.querySelector('#video');
  const toasts = () => [...document.querySelectorAll('.toast')].map(t => t.innerText);
  const base = window.__TEST_BASE;  // 项目里的 test-media\ui\（由 main.py 传进来）
  let textCaptureId = 100000;
  const checkAreaText = async (button, area, selector) => {
    const styles = JSON.parse(JSON.stringify(S.settings.text_styles)), cueSize = S.settings.font_size;
    const el = document.querySelector(selector), before = parseFloat(getComputedStyle(el).fontSize);
    document.querySelector(button).click();
    const menu = document.querySelector('#areaTextMenu'), bounds = menu.getBoundingClientRect();
    ok(TEXT_AREAS[area][0] + '：Aa 菜单可见且没有超出窗口', menu.classList.contains('open') && menu.dataset.area === area
      && bounds.left >= 0 && bounds.right <= innerWidth + 1 && bounds.top >= 0 && bounds.bottom <= innerHeight + 1, bounds.toJSON());
    if (['summary', 'book_note', 'mentor', 'distill', 'prompts'].includes(area) && window.__uiNativeReady) {
      const id = ++textCaptureId;
      window.__uiNativeRequest = { kind: 'screenshot', area, id };
      await until(() => window.__uiNativeDone === id);
    }
    menu.querySelector('[data-area-step="font_size:1"]').click();
    await until(async () => (await api('settings', {})).settings?.text_styles?.[area]?.font_size === before + 1, 3000);
    const persisted = (await api('settings', {})).settings;
    ok(TEXT_AREAS[area][0] + '：正文实际变大，刷新后记住，字幕和其他分区不变',
      parseFloat(getComputedStyle(el).fontSize) === before + 1 && S.settings.font_size === cueSize
      && persisted.text_styles[area].font_size === before + 1
      && Object.keys(styles).every(k => k === area || JSON.stringify(styles[k]) === JSON.stringify(persisted.text_styles[k])), persisted.text_styles[area]);
    menu.querySelector('[data-area-step="line_height:0.1"]').click();
    menu.querySelector('[data-area-step="gap:2"]').click();
    const font = menu.querySelector('[data-area-value="font_family"]'); font.value = 'kai'; font.dispatchEvent(new Event('change', { bubbles: true }));
    const computed = getComputedStyle(el), st = areaTextStyle(area);
    ok(TEXT_AREAS[area][0] + '：行距和字体也实际作用于正文', computed.fontFamily.includes('Kai')
      && Math.abs(parseFloat(computed.lineHeight) / parseFloat(computed.fontSize) - st.line_height) < .01
      && st.gap === styles[area].gap + 2, { font: computed.fontFamily, line: computed.lineHeight, st });
    if (area === 'summary') {
      menu.querySelector('[data-area-step="width:-60"]').click();
      const width = areaTextStyle(area).width, paragraph = document.querySelector('#summaryBox > p');
      ok('课程重点宽度设置实际约束正文并居中', width > 0 && paragraph && paragraph.getBoundingClientRect().width <= width + 1
        && Math.abs(parseFloat(getComputedStyle(paragraph).marginLeft) - parseFloat(getComputedStyle(paragraph).marginRight)) < 1);
      const theme = S.settings.theme, sel = menu.querySelector('[data-area-value="theme"]');
      sel.value = theme === 'light' ? 'dark' : 'light'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      ok('分区文字菜单里的主题设置仍为全软件共用', document.documentElement.dataset.theme === sel.value && S.settings.theme === sel.value);
      savePrefs({ theme });
    }
    menu.querySelector('[data-area-reset]').click();
    ok(TEXT_AREAS[area][0] + '：可重新采用当前字幕设置', areaTextStyle(area).font_size === S.settings.font_size
      && areaTextStyle(area).line_height === S.settings.line_height && areaTextStyle(area).gap === S.settings.cue_gap);
    savePrefs({ text_styles: styles }); closeMenus();
  };
  try {
    await until(() => S.settings);
    ok('后台已连接', !!(window.pywebview && window.pywebview.api));
    ok('空状态页', !document.querySelector('#empty').hidden);
    ok('媒体库默认显示', !document.querySelector('#library').hidden);
    ok('全部内容区的初始字号、行距、间距、宽度、字体与当前字幕一致',
      Object.keys(TEXT_AREAS).every(k => {
        const st = areaTextStyle(k), s = S.settings;
        return st.font_size === s.font_size && st.line_height === s.line_height && st.gap === s.cue_gap
          && st.width === s.cue_width && st.font_family === s.font_family;
      }));

    // 媒体库
    const lib = await api('library_add_folder', { path: base });
    await loadLibrary(lib.groups);
    // 左上角「书籍 / 课程 / 老师」（2026-10-29）：书和音视频分开列
    ok('左上角有「书籍」「课程」「老师」三个按钮', [...document.querySelectorAll('#libTabs .lib-tab')].map(b => b.textContent).join('|') === '书籍|课程|老师');
    ok('添加文件夹到媒体库：「课程」里只列视频、音频', document.querySelectorAll('.lib-item').length === 2
      && ![...document.querySelectorAll('.lib-item')].some(el => el.textContent.includes('测试书籍')), document.querySelectorAll('.lib-item').length);
    document.querySelector('#libTabs [data-view="book"]').click();
    ok('「书籍」里只列书和文档，文件夹后面的数字只数书', document.querySelectorAll('.lib-item').length === 1 && document.querySelector('.lib-item').textContent.includes('测试书籍')
      && document.querySelector('#libBody .lib-gcount').textContent === '1' && document.querySelector('#libSearch').placeholder === '筛选书名');
    document.querySelector('#libTabs [data-view="course"]').click();
    const item = [...document.querySelectorAll('.lib-item')].find(el => el.textContent.includes('演示视频'));
    ok('媒体库显示字幕数', item && item.textContent.includes('字幕 8'), item && item.textContent);
    item.click();
    ok('点媒体库里的视频就打开', await until(() => S.doc && S.doc.title === '演示视频' && document.querySelectorAll('.cue').length === 8));
    ok('当前视频在列表里高亮', await until(() => document.querySelector('.lib-item.active')));
    ok('视频可以加载', await until(() => v.readyState >= 1 && v.duration > 39), { rs: v.readyState, d: v.duration });
    // 字幕里手动插截图（2026-10-30）：插在正在播放的这一句后面，可以上移 / 下移 / 删除
    const ssSegs = S.doc.segments, ssK = 2;
    const ssTargetT = (ssSegs[ssK].start + ssSegs[ssK].end) / 2;
    v.currentTime = ssTargetT;
    await until(() => Math.abs(v.currentTime - ssTargetT) < 0.5 && v.readyState >= 2, 3000);
    await wait(40);
    ok('字幕栏有「插入截图」按钮（视频才有）', !document.querySelector('#btnSubShot').hidden);
    document.querySelector('#btnSubShot').click();
    const ssAfter = () => { const el = document.querySelector('#cues .sub-shot'); const prev = el && el.previousElementSibling; return prev && prev.classList.contains('cue') ? +prev.dataset.i : -1; };
    ok('插入截图：插在正在播放的这一句后面，图片加载出来', (S.doc.sub_shots || []).length === 1 && ssAfter() === ssK
      && await until(() => (document.querySelector('#cues .sub-shot img') || {}).src), [S.doc.sub_shots, ssAfter()]);
    document.querySelector('#cues .sub-shot [data-ss="down"]').click();
    ok('截图下移：挪到下一句后面', ssAfter() === ssK + 1 && S.doc.sub_shots[0].at === ssSegs[ssK + 1].start, ssAfter());
    document.querySelector('#cues .sub-shot [data-ss="up"]').click(); document.querySelector('#cues .sub-shot [data-ss="up"]').click();
    ok('截图上移两次：回到上上一句后面', ssAfter() === ssK - 1, ssAfter());
    renderCues();
    ok('字幕重画后截图还在原来的位置', ssAfter() === ssK - 1);
    // 编辑截图（2026-11-11，照猛人截图）：裁剪、绘图、文字、橡皮、撤销、翻译。seDrag 在编辑框的图上按比例位置拖动
    const seEv = (type, x, y, opts = {}) => {
      const r = $('#seCanvas').getBoundingClientRect();
      (opts.target || $('#seCanvas')).dispatchEvent(new PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 1, button: 0, clientX: r.left + r.width * x, clientY: r.top + r.height * y }, opts)));
    };
    window.seDrag = (x0, y0, x1, y1, el) => { seEv('pointerdown', x0, y0, { target: el }); seEv('pointermove', (x0 + x1) / 2, (y0 + y1) / 2); seEv('pointermove', x1, y1); seEv('pointerup', x1, y1); };
    const seKey = (key, o = {}, target) => (target || $('#dlgShotEdit')).dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key, bubbles: true, cancelable: true }, o)));
    const near = (a, b) => a && b && a.every((x, i) => Math.abs(x - b[i]) < 0.02);
    document.querySelector('#cues .sub-shot [data-ss="edit"]').click();
    ok('字幕截图点「编辑」打开编辑截图，显示整张截图', await until(() => $('#dlgShotEdit').open && SE.img && SE.W > 0 && $('#seCanvas').width === SE.W));
    const seBtns = [...$$('#seBar button')];
    ok('编辑工具按钮做小了（不超过 28 像素）、排在一行里、每个都有说明', seBtns.length >= 18 && seBtns.every(b => b.offsetWidth <= 28 && b.offsetHeight <= 28 && b.title)
      && $('#seBar').offsetHeight <= 40, [seBtns.length, $('#seBar').offsetHeight]);
    { const br = $('#seBar').getBoundingClientRect(), cr = $('#seCanvas').getBoundingClientRect(), dr = $('#dlgShotEdit').getBoundingClientRect();
      ok('编辑按钮在图片下面那一行正中间（2026-11-11 用户要求），恢复原图在左、取消完成在右', br.top >= cr.bottom && Math.abs((br.left + br.right) / 2 - (dr.left + dr.right) / 2) < 30
        && $('#seReset').getBoundingClientRect().right <= br.left && $('#seOk').getBoundingClientRect().left >= br.right, [br.left, br.right, br.top, cr.bottom, dr.left, dr.right]); }
    $('#seBar [data-tool="crop"]').click();
    seDrag(0.2, 0.2, 0.8, 0.7, $('#seBox'));
    ok('裁剪：一开始框是整张图，拖动画出新框', near(SE.crop, [0.2, 0.2, 0.8, 0.7]), SE.crop);
    seDrag(0.8, 0.7, 0.7, 0.6, $('#seBox [data-h="se"]'));
    ok('裁剪：拖右下角缩小框', near(SE.crop, [0.2, 0.2, 0.7, 0.6]), SE.crop);
    seDrag(0.4, 0.4, 0.3, 0.45, $('#seBox'));
    ok('裁剪：拖框里面移动框', near(SE.crop, [0.1, 0.25, 0.6, 0.65]), SE.crop);
    $('#seBar [data-tool="arrow"]').click();
    seDrag(0.3, 0.3, 0.5, 0.5);
    ok('箭头：画了一条红色箭头（坐标是整张截图的像素）', SE.items.length === 1 && SE.items[0].k === 'arrow' && SE.items[0].c === SE.color
      && Math.abs(SE.items[0].p[1][0] - SE.W * 0.5) < 3, SE.items);
    seEv('pointerdown', 0.5, 0.5, { button: 2 });
    const afterRight = SE.items.length;
    seEv('pointerdown', 0.5, 0.5, { button: 2, ctrlKey: true });
    ok('右键撤销上一笔，Ctrl+右键恢复（和猛人截图一样）', afterRight === 0 && SE.items.length === 1);
    seKey('z', { ctrlKey: true }); const afterZ = SE.items.length; seKey('y', { ctrlKey: true });
    ok('Ctrl+Z 撤销、Ctrl+Y 恢复', afterZ === 0 && SE.items.length === 1);
    v.pause(); seKey(' ');
    ok('编辑窗口开着时，空格不会播放视频', v.paused);
    $('#seBar [data-tool="text"]').click();
    seEv('pointerdown', 0.2, 0.8); seEv('pointerup', 0.2, 0.8);
    const seTa = $('#seText');
    ok('文字：单击图片出现输入框', !seTa.hidden && document.activeElement === seTa);
    seTa.value = '要点'; seTa.dispatchEvent(new Event('input')); seKey('Escape', {}, seTa);
    ok('写字时按 Esc：只取消这段字，编辑窗口还开着', seTa.hidden && SE.items.length === 1 && $('#dlgShotEdit').open);
    seEv('pointerdown', 0.2, 0.8); seEv('pointerup', 0.2, 0.8);
    seTa.value = 'Hello\n第二行'; seTa.dispatchEvent(new Event('input')); seKey('Enter', {}, seTa);
    const txt = SE.items[1];
    ok('文字：Enter 写完，记下文字、颜色、字号，写完后是选中的', seTa.hidden && txt && txt.k === 'text' && txt.t === 'Hello\n第二行' && txt.c === SE.color && txt.s > 0 && SE.sel === 1, SE.items);
    const seTb = seTextBox(txt), cx = (seTb[0] + seTb[2]) / 2 / SE.W, cy = (seTb[1] + seTb[3]) / 2 / SE.H, x0 = txt.x;
    seDrag(cx, cy, cx + 0.1, cy);
    ok('文字可以按住拖动', Math.abs(SE.items[1].x - (x0 + SE.W * 0.1)) < 3, [x0, SE.items[1].x]);
    seKey('z', { ctrlKey: true });
    ok('拖动也能撤销', Math.abs(SE.items[1].x - x0) < 1);
    seEv('pointerdown', cx, cy); seEv('pointerup', cx, cy);
    ok('单击已有的文字：进入修改', !seTa.hidden && seTa.value === 'Hello\n第二行');
    seKey('Enter', {}, seTa);
    $('#seBar [data-menu="color"]').click();
    ok('颜色菜单在编辑窗口里往上弹（工具栏在底部）', !$('#sePop').hidden && $$('#sePop .se-colors button').length === 10
      && $('#sePop').getBoundingClientRect().bottom <= $('#seBar [data-menu="color"]').getBoundingClientRect().top && $('#sePop').getBoundingClientRect().top >= 0);
    $('#sePop [data-c="#00a2ff"]').click();
    ok('选了颜色：以后画的用它，选中的文字也跟着变', SE.color === '#00a2ff' && SE.items[1].c === '#00a2ff' && $('#sePop').hidden);
    $('#seBar [data-menu="width"]').click(); $('#sePop [data-v="8"]').click();
    ok('粗细菜单：选「粗 8」', SE.width === 8);
    seKey('Delete');
    ok('Delete 删掉选中的文字（Ctrl+Z 能找回）', SE.items.length === 1);
    seKey('z', { ctrlKey: true });
    $('#seBar [data-tool="erase"]').click();
    seDrag(cx - 0.02, cy, cx + 0.02, cy);
    ok('橡皮碰到文字擦掉整段，擦的这一笔也记下（只擦画上去的东西）', !SE.items.some(x => x.k === 'text') && SE.items.some(x => x.k === 'erase'), SE.items);
    $('#seBar [data-act="translate"]').click();
    ok('翻译：认出外文、翻成中文，盖在原处（一个实心框 + 文字），可以撤销', await until(() => SE.items.some(x => x.k === 'text' && x.t.includes('假的中文译文')))
      && SE.items.some(x => x.k === 'fill') && $('#seInfo').textContent.includes('已翻译'), [$('#seInfo').textContent, SE.items.map(x => x.k)]);
    const cropBefore = SE.crop.slice();
    $('#seBar [data-act="mirror"]').click();
    ok('镜像：截图左右翻转，裁剪框和画的东西跟着翻', SE.flip && near(SE.crop, [1 - cropBefore[2], cropBefore[1], 1 - cropBefore[0], cropBefore[3]]));
    $('#seBar [data-act="mirror"]').click();
    $('#seOk').click(); await until(() => !$('#dlgShotEdit').open); await wait(50);
    const subX = S.doc.sub_shots[0], subEl = () => document.querySelector('#cues .sub-shot');
    ok('完成：记下裁剪和标注，字幕栏显示编辑后的图', near(subX.crop, [0.1, 0.25, 0.6, 0.65]) && subX.marks && subX.marks.items.length >= 3 && subX.marks.wh[0] === SE.W && !subX.marks.flip
      && await until(() => /_e[0-9a-f]{10}\.jpg/.test((subEl().querySelector('img') || {}).src || '')), [subX, (subEl().querySelector('img') || {}).src]);
    ok('字幕截图删除按钮前有复制和另存为', !!subEl().querySelector('[data-ss="copy"]') && !!subEl().querySelector('[data-ss="save"]'));
    await withFakeShotExports(async requests => {
      subEl().querySelector('[data-ss="copy"]').click(); await wait(20);
      subEl().querySelector('[data-ss="save"]').click(); await wait(20);
      ok('字幕截图可直接复制和另存，使用当前截图的时间、裁剪和标注',
        requests.length === 2 && requests[0].name === 'shot_copy' && requests[1].name === 'shot_save'
          && requests.every(r => r.body.path === S.path && r.body.t === subX.t
            && JSON.stringify(r.body.crop) === JSON.stringify(subX.crop) && JSON.stringify(r.body.marks) === JSON.stringify(subX.marks)));
    });
    // 「大小」是单独的按钮（2026-11-02 用户：裁剪和调整大小是两个功能）：拖滑块马上变，不用点确定
    subEl().querySelector('[data-ss="size"]').click();
    const ctxM = $('#ctxMenu');
    ok('字幕截图点「大小」弹出滑块（没被马上关掉）', !ctxM.hidden && ctxM.querySelector('input[type=range]'));
    const rg = ctxM.querySelector('input[type=range]'); rg.value = 400; rg.dispatchEvent(new Event('input'));
    ok('拖滑块：图马上变成 400 像素宽', subX.w === 400 && subEl().style.maxWidth === '402px' && subEl().classList.contains('sized')
      && ctxM.querySelector('[data-a=lab]').textContent === '400 像素宽', subX);
    ctxM.querySelector('[data-p="240"]').click();
    ok('点「小」', subX.w === 240 && subEl().style.maxWidth === '242px');
    ctxM.querySelector('[data-p="0"]').click();
    ok('点「自动」：恢复原来的大小', !subX.w && !subEl().style.maxWidth && !subEl().classList.contains('sized'), subX);
    closeMenus();
    // 合并、拆分、撤销后列表不跳（2026-11-10 用户：有截图时点合并 / 拆分，字幕跳走）：截图不重新加载，正在操作的那一句留在原处
    {
      const img0 = subEl().querySelector('img'), top = i => cueEl(i).getBoundingClientRect().top;
      const t2 = top(2), n2 = S.doc.segments.length;
      cueAction('merge', 2);
      const t2m = top(2), sameImg = subEl().querySelector('img') === img0;
      cueAction('split', 2);
      const t2s = top(2);
      v.pause();
      undo(); undo();
      ok('有截图时合并、拆分、撤销：截图不重新加载，这一句在屏幕上的位置不变', sameImg && subEl().querySelector('img') === img0
        && Math.abs(t2m - t2) < 2 && Math.abs(t2s - t2) < 2 && Math.abs(top(2) - t2) < 2 && S.doc.segments.length === n2, [t2, t2m, t2s, top(2), sameImg]);
    }
    document.querySelector('#cues .sub-shot [data-ss="edit"]').click();
    await until(() => $('#dlgShotEdit').open && SE.img);
    ok('再打开编辑：裁剪框、画的东西都是上次的，可以接着改', near(SE.crop, subX.crop) && SE.items.length === subX.marks.items.length);
    $('#seReset').click(); $('#seOk').click(); await until(() => !$('#dlgShotEdit').open); await wait(50);
    ok('「恢复原图」：去掉裁剪和标注', !subX.crop && !subX.marks, subX);
    await withModal(true, () => document.querySelector('#cues .sub-shot [data-ss="del"]').click());
    ok('删除截图', !(S.doc.sub_shots || []).length && !document.querySelector('#cues .sub-shot'));

    // 老师与术语表
    const tr = await api('teacher_save', { teacher: { name: '测试老师', terms: '底层逻辑\n风级 => 峰级', lang: 'en' } });
    S.teachers = tr.teachers; renderTeacherSelect();
    ok('顶栏可以选老师', [...document.querySelectorAll('#teacherSelect option')].some(o => o.textContent === '测试老师'));
    const sel = document.querySelector('#teacherSelect');
    sel.value = tr.teacher.id; sel.dispatchEvent(new Event('change'));
    ok('选了老师写进字幕文件', S.doc.teacher === tr.teacher.id);

    // 点字幕跳转、编辑和自动保存
    const cue3 = document.querySelectorAll('.cue')[3];
    cue3.querySelector('.src').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    ok('点字幕跳到对应时间', await until(() => Math.abs(v.currentTime - S.doc.segments[3].start) < 0.3), v.currentTime);
    const src0 = document.querySelectorAll('.cue')[0].querySelector('.src'), orig0 = src0.textContent;
    src0.focus(); document.getSelection().selectAllChildren(src0);
    document.execCommand('insertText', false, '改过的第一句');
    src0.blur();
    // 测试窗口不在最前面时（2026-11-02 几次偶发失败）：打字可能进不去，或者字进去了、「开始编辑」的事件却没触发（软件不知道原文）。
    // 软件没记下这次修改时，放回原文，按编辑时同样的顺序触发事件再改一次
    if (!(S.doc.fixes || []).some(f => f.after === '改过的第一句' && f.by === 'manual')) {
      src0.textContent = orig0;
      src0.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      src0.textContent = '改过的第一句';
      src0.dispatchEvent(new InputEvent('input', { bubbles: true }));
      src0.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    }
    ok('自动保存', await until(() => !S.dirty && !S.saving, 5000));
    ok('手动改字幕记下改动（用来积累术语表）', (S.doc.fixes || []).some(f => f.after === '改过的第一句' && f.by === 'manual' && f.before && f.before !== f.after), S.doc.fixes);
    const reread = await api('open', { path: base + '演示视频.mp4' });
    ok('修改和老师都保存到磁盘', reread.doc.segments[0].text === '改过的第一句' && reread.doc.teacher === tr.teacher.id);
    ok('媒体库里的状态跟着更新', await until(() => [...document.querySelectorAll('.lib-item.active .tag')].length >= 1));

    // 后台的 Agent 自动整理改过这节课：界面保存时不直接覆盖，先问
    ok('打开时记下字幕文件的版本号', S.rev > 0 && S.rev === reread.doc.rev, [S.rev, reread.doc.rev]);
    const bg1 = (await api('open', { path: S.path })).doc;
    bg1.summary = '后台整理的课程重点'; await api('save', { path: S.path, doc: bg1 });  // 模拟 Agent 写入（不带版本号）
    S.doc.segments[2].text = '界面里改的第三句'; markDirty();
    await withModal(true, () => save());  // 选「重新打开，看自动整理的结果」
    ok('后台改过：选「重新打开」就看到后台的结果，不覆盖', await until(() => S.doc.summary === '后台整理的课程重点' && !S.dirty) && S.doc.segments[2].text !== '界面里改的第三句', S.doc.summary);
    const bg2 = (await api('open', { path: S.path })).doc;
    bg2.summary = '后台又改了一次'; await api('save', { path: S.path, doc: bg2 });
    S.doc.segments[2].text = '界面里改的第三句'; markDirty();
    await withModal(false, () => save());  // 选「保留我的版本」
    const kept = (await api('open', { path: S.path })).doc;
    ok('后台改过：选「保留我的」就用界面的版本覆盖', kept.segments[2].text === '界面里改的第三句' && kept.summary === '后台整理的课程重点' && !S.dirty, kept.summary);
    S.doc.summary = ''; markDirty(); await save();

    // 工具按钮：正在编辑的一行，下排的「合并」按钮超出这一行时，也要点得到它自己（不能被下一句盖住）
    const cue1 = document.querySelectorAll('.cue')[1];
    cue1.scrollIntoView({ block: 'center' });
    cue1.querySelector('.src').focus();
    const mb = cue1.querySelector('[data-act="merge"]').getBoundingClientRect();
    const hitEl = document.elementFromPoint(mb.left + mb.width / 2, mb.top + mb.height / 2);
    const mouseOnCues = !!document.querySelector('.cues-inner:hover');  // 真实鼠标正好停在字幕上时，悬停状态会干扰这项检查
    if (mouseOnCues) console.log('鼠标停在字幕上，跳过「合并」按钮的点击位置检查');
    ok('工具按钮排成两列，「合并」点得到、属于这一句', mouseOnCues || (mb.width > 0 && hitEl && hitEl.closest('[data-act="merge"]') && hitEl.closest('.cue') === cue1),
       [mb.top, mb.height, cue1.getBoundingClientRect().bottom, hitEl && hitEl.outerHTML.slice(0, 80)]);
    cue1.querySelector('.src').blur();

    // 拆分、合并、撤销
    const n0 = S.doc.segments.length;
    ok('每句右边只有拆分、合并、删除三个按钮（2026-11-10 去掉了「对齐时间」）',
      [...document.querySelectorAll('.cue')[1].querySelectorAll('.cue-tools button')].map(b => b.dataset.act).join() === 'split,merge,del');
    v.pause();
    cueAction('split', 1);
    ok('拆分后从拆开的地方开始播放', await until(() => !v.paused) && Math.abs(v.currentTime - S.doc.segments[2].start) < 0.5,
      [v.paused, v.currentTime, S.doc.segments[2].start]);
    v.pause();
    cueAction('merge', 1); cueAction('del', 7);
    ok('拆分合并删除', S.doc.segments.length === n0 - 1);
    undo(); undo(); undo();
    ok('撤销回到原样', S.doc.segments.length === n0);

    // 字幕跟随：下面不足 3 句时翻上去，让当前句位于画面上数第三句
    {
      const keepSegs = S.doc.segments, box = $('#cues');
      S.doc.segments = Array.from({ length: 120 }, (_, k) => ({ start: k * 0.3, end: k * 0.3 + 0.29, text: `跟随测试第${k}句`, tr: '' }));
      renderCues(); box.style.scrollBehavior = 'auto'; box.scrollTop = 0; await wait(50);
      const B = box.getBoundingClientRect();
      const lastIn = S.doc.segments.findLastIndex((_, k) => cueEl(k).getBoundingClientRect().bottom <= B.bottom);
      followCue(2); await wait(400);
      const still = box.scrollTop === 0;
      followCue(lastIn - 1); await until(async () => { const a = box.scrollTop; await wait(120); return a === box.scrollTop && a > 0; }, 3000);
      const topIdx = S.doc.segments.findIndex((_, k) => cueEl(k).getBoundingClientRect().top >= B.top - 1);
      ok('字幕跟随：画面里还看得到下面 3 句时不动；快到底部时翻上去，让当前句位于上数第三句', still && topIdx === lastIn - 1 - 2, [still, lastIn, topIdx]);
      // 前面的字幕之间夹着大图，即使放不下前两句，也必须看见当前句。
      const largeShot = document.createElement('div');
      largeShot.style.height = `${Math.ceil(B.height * 2)}px`;
      cueEl(18).after(largeShot); box.scrollTop = 0;
      followCue(20);
      await until(() => {
        const r = cueEl(20)?.getBoundingClientRect();
        return !!r && r.top >= B.top - 1 && r.bottom <= B.bottom + 1;
      }, 3000);
      const currentRect = cueEl(20).getBoundingClientRect();
      ok('字幕跟随：前面有大图时仍能看到正在播放的字幕', currentRect.top >= B.top - 1 && currentRect.bottom <= B.bottom + 1, [currentRect.top, currentRect.bottom, B.top, B.bottom]);
      largeShot.remove();
      const fake = document.createElement('div'); S.editing = fake;
      ok('字幕跟随：记下的「正在编辑」那一句已经不在页面上了，不算在编辑（以前跟随会一直停住）', !isEditing() && S.editing === null);
      const keepShots = S.doc.sub_shots, keepTime = v.currentTime, keepPaused = v.paused;
      const keepFollow = S.settings.follow, keepLoop = S.loopIdx, loopChecked = $('#optLoop').checked;
      try {
        S.settings.follow = true; S.loopIdx = null; $('#optLoop').checked = false;
        S.doc.sub_shots = [];
        v.pause(); v.currentTime = 24;
        await wait(100);
        S.userScrollAt = 0;
        const started = await v.play().then(() => true, () => false);
        const visibleCue = () => {
          const el = cueEl(findIndex(v.currentTime)), rect = el && el.getBoundingClientRect(), bounds = box.getBoundingClientRect();
          return !!rect && rect.bottom > bounds.top && rect.top < bounds.bottom;
        };
        const settled = started && await until(async () => {
          if (!visibleCue()) return false;
          const top = box.scrollTop; await wait(200);
          return visibleCue() && Math.abs(box.scrollTop - top) < 1;
        }, 5000);
        const beforeEdit = findIndex(v.currentTime), beforeTop = cueEl(beforeEdit).getBoundingClientRect().top;
        S.doc.segments[Math.max(0, beforeEdit - 1)].text += '；字幕编辑后产生换行'.repeat(12);
        renderCues();
        await until(async () => {
          if (!visibleCue()) return false;
          const top = box.scrollTop; await wait(200);
          return visibleCue() && Math.abs(box.scrollTop - top) < 1;
        }, 5000);
        const afterEdit = cueEl(findIndex(v.currentTime)).getBoundingClientRect();
        const bounds = box.getBoundingClientRect();
        ok('播放中字幕编辑重画后，当前播放句仍留在画面内', settled && afterEdit.bottom > bounds.top
          && afterEdit.top < bounds.bottom, [beforeEdit, beforeTop, afterEdit.top, bounds.top, bounds.bottom]);
        const active = findIndex(v.currentTime);
        S.doc.sub_shots.push({ t: +v.currentTime.toFixed(2), at: S.doc.segments[Math.max(0, active - 1)].start });
        placeSubShots();
        const loaded = await until(() => { const img = $('#cues .sub-shot img'); return img && img.complete && img.naturalWidth > 0; }, 12000);
        await until(async () => {
          if (!visibleCue()) return false;
          const top = box.scrollTop; await wait(200);
          return visibleCue() && Math.abs(box.scrollTop - top) < 1;
        }, 5000);
        const afterImage = cueEl(findIndex(v.currentTime)).getBoundingClientRect();
        const afterImageBounds = box.getBoundingClientRect();
        ok('播放中插图加载改变字幕高度后，当前播放句仍在画面内', loaded && afterImage.bottom > afterImageBounds.top
          && afterImage.top < afterImageBounds.bottom, [loaded, afterImage.top, afterImage.bottom, afterImageBounds.top, afterImageBounds.bottom]);
      } finally {
        v.pause(); S.doc.segments = keepSegs; S.doc.sub_shots = keepShots;
        S.settings.follow = keepFollow; S.loopIdx = keepLoop; $('#optLoop').checked = loopChecked;
        v.currentTime = keepTime; box.style.scrollBehavior = ''; S.userScrollAt = 0; renderCues();
        if (!keepPaused) await v.play().catch(() => {});
      }
    }

    // 文字设置（Aa）
    document.querySelector('#btnText').click();
    ok('文字设置面板打开', document.querySelector('#menuText').classList.contains('open'));
    // 「－」「＋」一样大、标签不竖排（「新术语」对话框的 .tm-row 样式以前会套到这里）
    const txRow = document.querySelector('#menuText .tm-row');
    const [txMinus, txPlus] = txRow.querySelectorAll('button');
    const txLabel = txRow.querySelector('span').getBoundingClientRect();
    ok('文字设置：左右按钮一样宽、标签一行', Math.abs(txMinus.getBoundingClientRect().width - txPlus.getBoundingClientRect().width) < 1 && txLabel.height < 24,
       [txMinus.getBoundingClientRect().width, txPlus.getBoundingClientRect().width, txLabel.height]);
    closeMenus();
    await checkAreaText('[data-area-text="course"]', 'summary', '#summaryBox');
    document.querySelector('.ai-tabs [data-tab="chat"]').click();
    await checkAreaText('[data-area-text="course"]', 'course_chat', '#chatBox');
    document.querySelector('.ai-tabs [data-tab="summary"]').click();
    await checkAreaText('.lib-search.course-only [data-area-text]', 'course_library', '#libBody .lib-name');
    // 中文课开着「译文」、这句没有译文：不留空行（以前每句下面多一行高）
    const trShown = S.settings.show_tr;
    savePrefs({ show_tr: true });
    const emptyTr = [...document.querySelectorAll('.cue .tr')].find(x => !x.textContent && x.dataset.ph === '');
    ok('中文课没有译文的句子不留空行', S.doc.lang === 'en' || !emptyTr || emptyTr.getBoundingClientRect().height === 0);
    savePrefs({ show_tr: trShown });
    const cs = () => getComputedStyle(document.documentElement);
    const fs0 = S.settings.font_size, lh0 = S.settings.line_height;
    document.querySelector('[data-tx="font_size:1"]').click();
    document.querySelector('[data-tx="line_height:0.1"]').click();
    document.querySelector('[data-tx="cue_gap:2"]').click();
    document.querySelector('[data-tx="cue_width:-60"]').click();
    const f = document.querySelector('#txFont'); f.value = 'kai'; f.dispatchEvent(new Event('change'));
    ok('字号', cs().getPropertyValue('--cue-size').trim() === (fs0 + 1) + 'px');
    ok('行距', Math.abs(parseFloat(cs().getPropertyValue('--cue-line')) - (lh0 + 0.1)) < 0.01);
    ok('句间距', cs().getPropertyValue('--cue-gap').trim() === '11px');
    ok('字幕栏宽度', S.settings.cue_width > 0 && document.querySelector('.cues-inner').getBoundingClientRect().width <= S.settings.cue_width + 1);
    ok('字体', getComputedStyle(document.querySelector('.src')).fontFamily.includes('KaiTi'));
    // 每句右边的按钮不挡字（2026-11-09：一排按钮比右边空白宽，盖住最后几个字）；「按钮」下拉框切一排 / 2×2
    const toolsSel = document.querySelector('#txTools');
    for (const mode of ['grid', 'row']) {
      toolsSel.value = mode; toolsSel.dispatchEvent(new Event('change'));
      const cue = document.querySelector('.cue'), src = cue.querySelector('.src');
      // 鼠标若停在别的句子上，软件会按正常规则隐藏这一句的工具；先真实移到被检查的句子。
      if (window.__uiNativeReady) {
        cue.scrollIntoView({ block: 'center', behavior: 'instant' });
        const rect = src.getBoundingClientRect(), id = ++textCaptureId;
        window.__uiNativeRequest = { kind: 'move', x: rect.left + 20, y: rect.top + Math.min(10, rect.height / 2), id };
        await until(() => window.__uiNativeDone === id);
      }
      src.focus();
      const tb = cue.querySelector('.cue-tools').getBoundingClientRect(), cb = cue.getBoundingClientRect();
      const textRight = cb.right - parseFloat(getComputedStyle(cue).paddingRight);
      ok(`按钮排法 ${mode}：按钮在右边空白里，不压字`, document.documentElement.dataset.cueTools === mode && S.settings.cue_tools === mode
         && tb.width > 0 && tb.left >= textRight - 0.5 && tb.right <= cb.right + 0.5,
         [mode, tb.left, tb.right, textRight, cb.right]);
      ok(`按钮排法 ${mode}：形状对`, mode === 'row' ? tb.width > tb.height * 2.5 : tb.width < tb.height * 1.5, [tb.width, tb.height]);
      src.blur();
    }
    savePrefs({ font_size: fs0, line_height: lh0, cue_gap: 9, cue_width: 0, font_family: 'yahei' });
    closeMenus();

    // AI 区：上下拖动、放大、移到右侧、隐藏
    savePrefs({ ai_dock: 'bottom', ai_hidden: false, video_h: 0.3 });
    await wait(100);
    const ph = document.querySelector('#playerArea').getBoundingClientRect().height;
    const lh = document.querySelector('#left').getBoundingClientRect().height;
    ok('视频高度可以调', Math.abs(ph / lh - 0.3) < 0.06, { ph, lh });
    const aiH = document.querySelector('#aiPanel').getBoundingClientRect().height;
    ok('AI 区跟着变高', aiH > lh * 0.55, { aiH, lh });
    document.querySelector('#btnAiMax').click();
    ok('放大 AI 区', S.settings.video_h < 0.2);
    document.querySelector('#btnAiDock').click(); await wait(100);
    ok('AI 区移到右侧', document.querySelector('#aiPanel').parentElement.id === 'aiDockSide' && document.querySelector('#aiDockSide').getBoundingClientRect().width > 250);
    const sp = document.querySelector('#aiSplit');
    const stageRect = document.querySelector('#stageMain').getBoundingClientRect();
    ok('右侧 AI 区的拖动条可见', sp.getBoundingClientRect().width >= 10 && getComputedStyle(sp).display !== 'none');
    for (const target of [600, 380]) {
      sp.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: stageRect.right - 450 }));
      sp.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: stageRect.right - target }));
      sp.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
      await wait(50);
      const w = document.querySelector('#aiDockSide').getBoundingClientRect().width;
      ok(`拖动把右侧 AI 区调到约 ${target - 6} 像素`, Math.abs(w - (target - 6)) < 12, w);
    }
    const subW = document.querySelector('#right').getBoundingClientRect().width;
    ok('字幕栏没有被挤掉', subW >= 250, subW);
    // 视频、字幕、AI 区都能隐藏（2026-11-02，和书籍一样）：缩成一条，点它恢复；全部隐藏不行
    const railOf = sel => document.querySelector(sel + ' > .pane-rail');
    const W = sel => document.querySelector(sel).getBoundingClientRect().width, Hh = sel => document.querySelector(sel).getBoundingClientRect().height;
    const subW0 = W('#right');
    document.querySelector('#btnAiHide').click(); await wait(50);
    ok('隐藏右侧的 AI 区：缩成竖条，空出来的宽度分给视频和字幕', $('#aiPanel').classList.contains('pane-collapsed') && W('#aiDockSide') < 60
      && getComputedStyle(railOf('#aiPanel')).writingMode.startsWith('vertical') && W('#right') > subW0 + 100, [W('#aiDockSide'), W('#right'), subW0]);
    railOf('#aiPanel').click(); await wait(50);
    ok('点竖条恢复 AI 区', !$('#aiPanel').classList.contains('pane-collapsed') && !S.settings.ai_hidden && W('#aiDockSide') > 250);
    savePrefs({ ai_dock: 'bottom', video_h: 0.55 });
    ok('移回视频下方', document.querySelector('#aiPanel').parentElement.id === 'aiDockBottom');
    const vv = $('#video'), leftW0 = W('#left'), aiH0 = Hh('#aiDockBottom');
    vv.muted = true; await vv.play().catch(() => {});
    document.querySelector('[data-pane-hide="video"]').click();
    await until(() => $('#playerArea').classList.contains('pane-collapsed') && !vv.paused && vv.currentTime > 0, 3000);
    ok('隐藏视频：缩成横条，AI 区占满左边；声音照常播放', $('#playerArea').classList.contains('pane-collapsed') && Hh('#playerArea') < 50
      && Hh('#aiDockBottom') > aiH0 + 100 && !vv.paused && vv.currentTime > 0, [Hh('#playerArea'), Hh('#aiDockBottom'), aiH0, vv.paused]);
    vv.pause(); vv.muted = false;
    document.querySelector('[data-pane-hide="subs"]').click(); await wait(50);
    ok('隐藏字幕栏：缩成竖条，左边变宽', $('#right').classList.contains('pane-collapsed') && W('#right') < 60 && W('#left') > leftW0 + 150, [W('#right'), W('#left'), leftW0]);
    document.querySelector('#btnAiHide').click(); await wait(50);
    ok('最后一块不能隐藏', !S.settings.ai_hidden && !$('#aiPanel').classList.contains('pane-collapsed')
      && [...document.querySelectorAll('.toast')].some(t => t.textContent.includes('至少要留一块')));
    railOf('#right').click(); await wait(50);
    document.querySelector('#btnAiHide').click(); await wait(50);
    ok('视频和 AI 区都隐藏：左边整列缩成竖条，字幕占满', $('#stageMain').classList.contains('left-rail') && W('#left') < 60 && W('#right') > subW0 + 150
      && getComputedStyle(railOf('#playerArea')).writingMode.startsWith('vertical'), [W('#left'), W('#right')]);
    railOf('#playerArea').click(); railOf('#aiPanel').click(); await wait(50);
    ok('全部恢复', !S.settings.video_hidden && !S.settings.subs_hidden && !S.settings.ai_hidden && !document.querySelector('#stageMain .pane-collapsed')
      && Math.abs(W('#left') - leftW0) < 30, [W('#left'), leftW0]);

    // 课程重点可以编辑
    document.querySelector('#btnEditSummary').click();
    const ta = document.querySelector('#summaryEdit');
    ok('整篇编辑时显示常用格式按钮', !document.querySelector('#summaryFormatBar').hidden
      && document.querySelectorAll('#summaryFormatBar [data-sum-format]').length === 7);
    ta.value = '一句话主题\n小标题\n测试重点 [00:10]\n斜体测试'; ta.dispatchEvent(new Event('input'));
    ta.setSelectionRange(0, 5);
    ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, bubbles: true, cancelable: true }));
    ok('Ctrl+B 给选中文字加粗', ta.value.startsWith('**一句话主题**'));
    ta.setSelectionRange(2, 7); document.querySelector('#summaryFormatBar [data-sum-format="bold"]').click();
    ok('格式按钮能取消已加粗的文字', ta.value.startsWith('一句话主题'));
    ta.setSelectionRange(ta.value.indexOf('小标题'), ta.value.indexOf('小标题'));
    document.querySelector('#summaryFormatBar [data-sum-format="h2"]').click();
    ta.setSelectionRange(ta.value.indexOf('测试重点'), ta.value.length);
    document.querySelector('#summaryFormatBar [data-sum-format="ul"]').click();
    const ital = ta.value.indexOf('斜体测试');
    ta.setSelectionRange(ital, ital + 4);
    ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', ctrlKey: true, bubbles: true, cancelable: true }));
    document.querySelector('#btnEditSummary').click();
    ok('编辑课程重点：标题、列表和时间戳正常显示', S.doc.summary.includes('一句话主题')
      && S.doc.summary.includes('## 小标题') && S.doc.summary.includes('- 测试重点 [00:10]') && document.querySelector('#summaryBox .tslink')
      && S.doc.summary.includes('*斜体测试*') && document.querySelector('#summaryBox h2') && document.querySelector('#summaryBox li')
      && document.querySelector('#summaryBox i'));
    S.doc.summary = '- 单行 加粗 斜体\n\n普通段落'; renderSummary();
    openSumEditor(document.querySelector('#summaryBox li'), false);
    const inlineEdit = document.querySelector('#summaryBox .sum-edit textarea');
    ok('单行编辑显示加粗、斜体入口', !!inlineEdit && !!document.querySelector('#summaryBox [data-se="format-bold"]')
      && !!document.querySelector('#summaryBox [data-se="format-italic"]'));
    inlineEdit.setSelectionRange(3, 5);
    document.querySelector('#summaryBox [data-se="format-bold"]').click();
    inlineEdit.setSelectionRange(0, 2);
    inlineEdit.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, bubbles: true, cancelable: true }));
    inlineEdit.setSelectionRange(14, 16);
    inlineEdit.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', ctrlKey: true, bubbles: true, cancelable: true }));
    document.querySelector('#summaryBox [data-se="save"]').click();
    ok('单行编辑的工具栏与 Ctrl+B / Ctrl+I 保存格式', S.doc.summary.includes('- **单行** **加粗** *斜体*')
      && !!document.querySelector('#summaryBox li b') && !!document.querySelector('#summaryBox li i'));
    openSumEditor(document.querySelector('#summaryBox li'), false);
    const titleEdit = document.querySelector('#summaryBox .sum-edit textarea');
    titleEdit.value = '## 新标题'; titleEdit.dispatchEvent(new Event('input'));
    document.querySelector('#summaryBox [data-se="save"]').click();
    ok('单行编辑在文字前输入 ## 可变成标题', S.doc.summary.includes('## 新标题') && !!document.querySelector('#summaryBox h2'));
    openSumEditor(document.querySelector('#summaryBox h2'), false);
    const subTitleEdit = document.querySelector('#summaryBox .sum-edit textarea');
    subTitleEdit.value = '### 小标题'; subTitleEdit.dispatchEvent(new Event('input'));
    document.querySelector('#summaryBox [data-se="save"]').click();
    ok('编辑已有标题可直接改成 ### 小标题', S.doc.summary.includes('### 小标题') && !!document.querySelector('#summaryBox h3'));
    // Trusted WebView2 input, long content, and frame-by-frame geometry. A .click()
    // or focus-options assertion misses default mouse/focus and scroll anchoring.
    {
      const ready = await until(() => window.__uiNativeReady, 5000);
      ok('真实 WebView 鼠标键盘驱动已连接', ready);
      if (!ready) throw new Error('Native input unavailable; cannot verify scrolling');
      const box = $('#summaryBox'), savedSummary = S.doc.summary, savedSettings = { ...S.settings };
      S.settings.ai_dock = 'side'; S.settings.ai_w = 560; applyLayout();
      let inputId = 0;
      const native = async request => {
        const id = ++inputId;
        window.__uiNativeRequest = { ...request, id };
        if (!await until(() => window.__uiNativeDone === id, 3000)) throw new Error('Native input timed out');
      };
      const click = async el => {
        const r = el.getBoundingClientRect(), bounds = box.getBoundingClientRect();
        if (r.top < bounds.top || r.bottom > bounds.bottom) throw new Error('Test button outside viewport: ' + el.textContent);
        await native({ kind: 'click', x: r.left + r.width / 2, y: r.top + r.height / 2 });
      };
      const longText = '这是一条较长的课程重点，用来检查自动换行、编辑框高度变化以及点击工具按钮时的实际阅读位置。'.repeat(3);
      const content = Array.from({ length: 45 }, (_, i) => `## 测试小节 ${i}\n\n- 前方稳定锚点 ${i}\n- 编辑目标 ${i} ${longText}\n- 后方稳定内容 ${i}\n`).join('\n');
      let blurCount = 0, redraws = 0;
      const observer = new MutationObserver(mutations => { redraws += mutations.filter(m => m.target === box).length; });
      observer.observe(box, { childList: true });
      const trace = async (name, action, anchor, terminal = false) => {
        const state = () => ({ st: box.scrollTop, wy: window.scrollY, top: anchor().getBoundingClientRect().top });
        const before = state(), samples = [], blurBefore = blurCount, rendersBefore = redraws;
        let tracking = true;
        const frame = () => { if (tracking) { samples.push(state()); requestAnimationFrame(frame); } };
        requestAnimationFrame(frame);
        await action(); await wait(350); tracking = false; samples.push(state());
        const drift = Math.max(...samples.map(p => Math.max(Math.abs(p.st - before.st), Math.abs(p.wy - before.wy), Math.abs(p.top - before.top))));
        const details = { before, after: state(), drift, blurs: blurCount - blurBefore, redraws: redraws - rendersBefore };
        await api('log', { level: 'info', message: 'SCROLL ' + name + ' ' + JSON.stringify(details) });
        ok('真实输入不跳动：' + name, drift <= 3 && redraws - rendersBefore <= 1
          && (terminal || (blurCount === blurBefore && redraws === rendersBefore)), details);
      };
      try {
        for (const dock of ['side', 'bottom']) for (const kind of ['list', 'heading']) {
          S.settings.ai_dock = dock; S.settings.video_h = .25; applyLayout();
          S.doc.summary = content; S.sumUndo = []; renderSummary(); await wait(100);
          const original = kind === 'list' ? [...box.querySelectorAll('li')].find(el => el.textContent.startsWith('编辑目标 20 ')) : box.querySelectorAll('h2')[20];
          box.scrollTop += original.getBoundingClientRect().top - box.getBoundingClientRect().top - 130;
          const marker = kind === 'list' ? '前方稳定锚点 20' : '后方稳定内容 19';
          const anchor = () => [...box.querySelectorAll('li')].find(el => el.textContent === marker);
          const r = original.getBoundingClientRect();
          const editBounds = box.getBoundingClientRect();
          await native({ kind: 'move', x: editBounds.left + 2, y: editBounds.top + 2 });
          await native({ kind: 'move', x: r.left + 15, y: r.top + 10 });
          await trace(dock + ' ' + kind + ' 打开编辑', () => click($('#sumTools [data-st="edit"]')), anchor, true);
          const edit = box.querySelector('textarea');
          edit.addEventListener('blur', () => blurCount++);
          const button = action => box.querySelector(`[data-se="${action}"]`);
          for (const format of ['bold', 'italic', ...(kind === 'heading' ? ['h2', 'h3'] : [])]) {
            edit.setSelectionRange(0, 4);
            await trace(dock + ' ' + kind + ' ' + format, () => click(button('format-' + format)), anchor);
          }
          for (const key of ['b', 'i']) {
            edit.setSelectionRange(0, 4);
            await trace(dock + ' ' + kind + ' Ctrl+' + key, () => native({ kind: 'key', key }), anchor);
          }
          await trace(dock + ' ' + kind + ' 保存', () => click(button('save')), anchor, true);
          ok('真实保存已关闭编辑框并写入格式', !box.querySelector('.sum-edit') && S.doc.summary !== content);
          await click(anchor());
          await trace(dock + ' ' + kind + ' Ctrl+Z', () => native({ kind: 'key', key: 'z' }), anchor, true);
          ok('真实 Ctrl+Z 恢复原文', S.doc.summary === content);
          const target = () => kind === 'list' ? [...box.querySelectorAll('li')].find(el => el.textContent.startsWith('编辑目标 20 ')) : box.querySelectorAll('h2')[20];
          openSumEditor(target(), false); await wait(150);
          await trace(dock + ' ' + kind + ' 取消', () => click(button('cancel')), anchor, true);
          ok('真实取消保留原文', S.doc.summary === content && !box.querySelector('.sum-edit'));
          if (kind === 'list') {
            openSumEditor(target(), false, true); await wait(150);
            await trace(dock + ' list 拆分', () => click(button('split')), anchor, true);
            ok('真实拆分生成两条', S.doc.summary !== content && !box.querySelector('.sum-edit'));
          }
        }
        S.settings.ai_dock = 'side'; applyLayout();
        for (const action of ['up', 'down', 'merge', 'del']) {
          S.doc.summary = '![[画面 00:05]]\n\n' + Array.from({ length: 65 }, (_, i) => `- 工具按钮测试 ${i}`).join('\n');
          renderSummary(); await until(() => { const im = box.querySelector('img'); return im && im.complete && im.naturalWidth; });
          const anchor = () => [...box.querySelectorAll('li')].find(el => el.textContent === '工具按钮测试 28');
          const target = [...box.querySelectorAll('li')].find(el => el.textContent === '工具按钮测试 32');
          const before = S.doc.summary;
          box.scrollTop += anchor().getBoundingClientRect().top - box.getBoundingClientRect().top - 60;
          const r = target.getBoundingClientRect();
          const bounds = box.getBoundingClientRect();
          await native({ kind: 'move', x: bounds.left + 2, y: bounds.top + 2 });
          await native({ kind: 'move', x: r.left + 15, y: r.top + 10 });
          await trace('悬浮工具 ' + action + '（含截图重新加载）', () => click($('#sumTools [data-st="' + action + '"]')), anchor, true);
          const text = S.doc.summary;
          ok('悬浮工具实际执行：' + action, text !== before && (action === 'up'
            ? text.indexOf('- 工具按钮测试 32') < text.indexOf('- 工具按钮测试 31') : action === 'down'
              ? text.indexOf('- 工具按钮测试 32') > text.indexOf('- 工具按钮测试 33') : action === 'merge'
                ? text.includes('工具按钮测试 31；工具按钮测试 32') : !text.includes('工具按钮测试 32')));
        }
      } finally {
        observer.disconnect(); S.settings = savedSettings; applyLayout();
        S.doc.summary = savedSummary; S.sumUndo = []; renderSummary();
      }
    }
    const tb = md('前文\n\n| 模型 | 比例 |\n|---|---|\n| 金字塔 | 40% [01:02] |\n\n后文');
    ok('Markdown 表格显示成表格', tb.includes('<table>') && tb.includes('<td>金字塔</td>') && tb.includes('tslink') && tb.includes('<p>后文</p>'), tb);

    // 字幕历史版本、清空、恢复
    const before = S.doc.segments.length;
    await withModal(true, () => useVersion('clear'));
    ok('清空字幕', S.doc.segments.length === 0 && document.querySelector('.cues-empty'));
    ok('清空前自动存了历史版本', S.doc.versions.length === 1 && S.doc.versions[0].count === before);
    document.querySelector('#btnVersions').click();
    ok('历史版本菜单', document.querySelectorAll('#menuVersions [data-ver]').length === 2, document.querySelector('#menuVersions').innerText);
    await withModal(true, () => document.querySelector('#menuVersions [data-ver="0"]').click());
    ok('恢复历史版本', S.doc.segments.length === before && document.querySelectorAll('.cue').length === before);
    await until(() => !S.dirty && !S.saving, 5000);
    const v2 = await api('open', { path: base + '演示视频.mp4' });
    ok('历史版本存进字幕文件', v2.doc.segments.length === before);

    // 已校对
    document.querySelector('#optReviewed').click();
    ok('标记已校对', S.doc.reviewed === true);

    // 存疑句（AI 校对时标出、需要回听的句子）
    S.doc.doubts = [{ t: S.doc.segments[2].start, reason: '测试存疑原因' }];
    renderCues();
    ok('存疑句用橙色标出并写明原因', document.querySelectorAll('.cue.doubt').length === 1 && document.querySelector('.cue.doubt .doubt-tag').textContent.includes('测试存疑原因'));
    updateButtons();
    ok('2026-11 去掉了「找插图」「用画面复核存疑句」按钮（插图手动插、存疑句人工确认）', !document.querySelector('#btnRecheck') && !document.querySelector('#btnFrames'));
    const plOrder = [...document.querySelectorAll('#dlgPipeline input[type=checkbox]')].map(x => x.id);
    ok('一键整理：最后一步找新术语', plOrder[plOrder.length - 1] === 'plTerms', plOrder);
    ok('一键整理：没有找插图、复核存疑句的勾选，先校对再写课程重点', !plOrder.includes('plFrames') && !plOrder.includes('plRecheck')
      && plOrder.indexOf('plCorrect') < plOrder.indexOf('plSummary'), plOrder);
    ok('字幕栏上方显示存疑数量',!document.querySelector('#btnDoubts').hidden && document.querySelector('#btnDoubts').textContent === '存疑 1');
    document.querySelector('#btnDoubts').click();
    ok('点「存疑」跳到那一句并单句循环', S.loopIdx === 2 && document.querySelector('#optLoop').checked);
    const loopHint = document.querySelector('#loopHint');
    ok('单句循环时开关旁边写明在循环哪一句', await until(() => !loopHint.hidden && loopHint.textContent === `正在循环 ${fmt(S.doc.segments[2].start)} 这一句`), loopHint.textContent);
    v.pause();
    document.querySelector('.cue.doubt [data-doubt="ok"]').click();
    ok('「已确认」去掉存疑标记', !S.doc.doubts.length && !document.querySelector('.cue.doubt') && document.querySelector('#btnDoubts').hidden);
    loopHint.click();
    ok('点循环提示关掉单句循环', !document.querySelector('#optLoop').checked && S.loopIdx === null && loopHint.hidden);

    // 2026-11-11 去掉 AI 区的「画面」页（截取当前画面、补写说明、AI 重画）：插图都用「插入截图」
    ok('没有「画面」页了，AI 区只剩课程重点和 AI 对话两个标签', !document.querySelector('[data-tab=frames]') && !document.querySelector('#framesBox')
      && !document.querySelector('#btnCapture') && document.querySelectorAll('.ai-tabs .tab').length === 2 && typeof renderFrames === 'undefined');
    S.doc.frames = [{ t: 5, note: '课件标题：交易心理学', figure: true }];  // 以前自动挑的插图
    S.doc.summary = '## 一、开头\n- 要点 [00:05]\n![[画面 00:05]]';
    renderSummary();
    ok('课程重点里的插图能显示', await until(() => { const im = document.querySelector('#summaryBox .shot-fig img'); return im && im.complete && im.naturalWidth > 0; }, 15000));
    ok('课程重点图片默认只显示图片和工具，不生成时间或「画面」说明', !document.querySelector('#summaryBox .shot-fig .tslink')
      && ![...document.querySelector('#summaryBox .shot-fig figcaption').childNodes].some(n => n.nodeType === 3 && n.textContent.includes('画面')));
    ok('课程重点朗读跳过整张图和图下自动说明', !TTS.segments($('#summaryBox')).some(x => /画面|00:05/.test(x.text)));
    {  // Native pointer input: move across blocks, auto-scroll, cancel and undo.
      const box = $('#summaryBox'), saved = { summary: S.doc.summary, edits: S.doc.fig_edits, shots: S.doc.sum_shots,
        settings: { ...S.settings }, undo: S.sumUndo };
      const available = !!box.querySelector('[data-sf="drag"]');
      ok('课程重点图片提供拖动入口', available);
      if (available) {
        let sequence = Date.now();
        const native = async request => {
          const id = ++sequence; window.__uiNativeRequest = { ...request, id };
          if (!await until(() => window.__uiNativeDone === id, 3000)) throw new Error('Image drag input timed out');
        };
        const point = (kind, x, y) => native({ kind, x, y, buttons: kind === 'move' ? 1 : 0 });
        const first = () => box.querySelector('.shot-fig[data-ft="5"]');
        const events = [];
        const record = e => events.push({ type: e.type, tag: e.target.tagName, buttons: e.buttons, id: e.pointerId,
          capture: e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId), dragging: document.body.classList.contains('sum-dragging') });
        for (const type of ['pointerdown', 'pointermove', 'pointerup', 'lostpointercapture']) box.addEventListener(type, record);
        const center = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
        const press = async el => {
          // Earlier cases leave notifications over the lower right of the page.
          // Clear that fixture state and verify the pointer will hit the image itself.
          document.querySelectorAll('.toast').forEach(toast => toast.remove());
          const [x, y] = center(el);
          const hit = document.elementFromPoint(x, y);
          if (hit !== el && !el.contains(hit)) throw new Error('Drag source is covered: ' + (hit && hit.className));
          events.push({ type: 'test-press', x, y, height: el.getBoundingClientRect().height, scroll: box.scrollTop,
            time: el.closest('[data-ft]').dataset.ft, hit: (document.elementFromPoint(x, y) || {}).className });
          await native({ kind: 'move', x, y });
          await point('down', x, y);
          await point('move', x + 8, y + 8);
        };
        const fixture = '## 拖动开始\n\n- 前面的重点\n\n![[画面 00:05]]\n\n'
          + Array.from({ length: 24 }, (_, i) => `- 中间重点 ${i}`).join('\n')
          + '\n\n## 拖动目标\n\n| 项目 | 说明 |\n|---|---|\n| 甲 | 保持完整 |\n\n```txt\n代码第一行\n代码第二行\n```\n\n![[画面 00:10]]\n\n最后一段';
        try {
          S.settings.ai_dock = 'side'; S.settings.ai_w = 560; applyLayout();
          S.doc.summary = fixture; S.doc.sum_shots = [5, 10]; S.doc.fig_edits = { '5': { w: 160, crop: [.1, 0, .9, 1] }, '10': { w: 160 } };
          S.sumUndo = []; renderSummary(); box.scrollTop = 0;
          ok('拖动测试的两张图片已加载', await until(() => [...box.querySelectorAll('img')].every(im => im.complete && im.naturalWidth), 15000));
          const metadata = JSON.stringify([S.doc.sum_shots, S.doc.fig_edits]);
          document.querySelectorAll('.toast').forEach(toast => toast.remove());
          await native({ kind: 'click', ...(() => { const [x, y] = center(first().querySelector('img')); return { x, y }; })() });
          ok('不拖动时，单击图片仍然打开大图', !!document.querySelector('.lightbox'));
          const lightbox = document.querySelector('.lightbox'); if (lightbox) lightbox.click();
          await press(first().querySelector('img'));
          const bounds = box.getBoundingClientRect(), initialScroll = box.scrollTop;
          await point('move', bounds.left + bounds.width / 2, bounds.bottom - 10);
          ok('拖动图片显示落位线，靠近边缘自动滚动', await until(() => box.scrollTop > initialScroll + 100 && document.querySelector('.sum-drop-line'), 4000),
            { events: events.slice(-12), scroll: box.scrollTop, bounds: { top: bounds.top, bottom: bounds.bottom } });
          ok('持续拖动可以跨过多条重点到达目标表格', await until(() => box.querySelector('table').getBoundingClientRect().bottom < bounds.bottom - 60, 5000));
          // Leave the edge before measuring the target. Native input is asynchronous:
          // otherwise the table can keep scrolling away while those coordinates are queued.
          await point('move', bounds.left + bounds.width / 2, (bounds.top + bounds.bottom) / 2);
          const stoppedScroll = box.scrollTop;
          await wait(250);
          ok('拖动离开边缘后，自动滚动停止', box.scrollTop === stoppedScroll, { before: stoppedScroll, after: box.scrollTop });
          const table = box.querySelector('table').getBoundingClientRect(), x = table.left + 25, y = table.bottom - 3;
          await point('move', x, y);
          await wait(100);
          const dropLine = document.querySelector('.sum-drop-line');
          ok('松手前落位线指向表格后、代码前', dropLine && Math.abs(dropLine.getBoundingClientRect().top - box.querySelector('pre').getBoundingClientRect().top) < 3);
          await point('up', x, y); await wait(300);
          ok('松手后图片落在表格后、代码前，表格和代码保持完整', S.doc.summary.includes('| 甲 | 保持完整 |\n\n![[画面 00:05]]\n\n```txt')
            && !!box.querySelector('table tbody td') && box.querySelector('pre').textContent.includes('代码第二行'), S.doc.summary);
          ok('拖动不改变截图、裁剪和大小，只记录一步撤销，不弹大图', JSON.stringify([S.doc.sum_shots, S.doc.fig_edits]) === metadata
            && S.sumUndo.length === 1 && !document.querySelector('.sum-drop-line') && !document.querySelector('.lightbox'));
          const moved = S.sumUndo.length === 1;
          if (moved) await native({ kind: 'key', key: 'z' });
          await wait(200);
          ok('真实 Ctrl+Z 撤销整次图片拖动', moved && S.doc.summary === fixture && JSON.stringify([S.doc.sum_shots, S.doc.fig_edits]) === metadata);
          await until(() => [...box.querySelectorAll('img')].every(im => im.complete && im.naturalWidth), 10000);
          await wait(50);
          box.scrollTop = box.scrollHeight;
          await press(box.querySelector('.shot-fig[data-ft="10"] img'));
          await point('move', bounds.left + 30, bounds.top + 10);
          ok('向上拖动也会自动滚动到开头', await until(() => box.scrollTop === 0, 5000),
            { events: events.slice(-18), scroll: box.scrollTop, editing: S.sumEditing, fullEdit: summaryEditing, dragging: document.body.classList.contains('sum-dragging') });
          await point('move', bounds.left + 30, bounds.top + 15); await point('up', bounds.left + 30, bounds.top + 15); await wait(200);
          ok('第二张图可以一次拖到整篇开头，两张图和原文都保留', S.doc.summary.startsWith('![[画面 00:10]]\n\n## 拖动开始')
            && (S.doc.summary.match(/!\[\[画面/g) || []).length === 2 && JSON.stringify([S.doc.sum_shots, S.doc.fig_edits]) === metadata);
          if (S.sumUndo.length) await native({ kind: 'key', key: 'z' });
          ok('向上拖动也可整步撤销', S.doc.summary === fixture && S.sumUndo.length === 0);
          await until(() => [...box.querySelectorAll('img')].every(im => im.complete && im.naturalWidth), 10000);
          await wait(50);
          box.scrollTop = 0;
          await press(first().querySelector('[data-sf="drag"]'));
          ok('真实鼠标拖动手柄确实启动拖动', document.body.classList.contains('sum-dragging'));
          await point('move', bounds.left + 30, bounds.top + 220);
          await native({ kind: 'key', key: 'Escape', modifiers: 0 });
          await point('up', bounds.left + 30, bounds.top + 220); await wait(200);
          ok('拖动手柄也能拖图，Esc 取消不改内容、不增加撤销', S.doc.summary === fixture && S.sumUndo.length === 0
            && !document.body.classList.contains('sum-dragging') && !document.querySelector('.sum-drop-line'));
          await press(first().querySelector('img'));
          await point('move', bounds.left + 30, bounds.top - 20); await point('up', bounds.left + 30, bounds.top - 20); await wait(200);
          ok('把图片放到课程重点区外会取消移动', S.doc.summary === fixture && S.sumUndo.length === 0 && !document.querySelector('.sum-drop-line'));
        } finally {
          for (const type of ['pointerdown', 'pointermove', 'pointerup', 'lostpointercapture']) box.removeEventListener(type, record);
          await native({ kind: 'key', key: 'Escape', modifiers: 0 });
          S.doc.summary = saved.summary; S.doc.fig_edits = saved.edits; S.doc.sum_shots = saved.shots;
          S.settings = saved.settings; S.sumUndo = saved.undo; applyLayout(); renderSummary();
        }
      }
    }
    document.querySelectorAll('.ai-tabs .tab')[0].click();
    // 课程重点里手动插截图、上移 / 下移 / 删除、打印（2026-11-02）
    const sumKeep = S.doc.summary;
    S.doc.summary = '## 一、开头\n\n- 要点甲 [00:03]\n- 要点乙 [00:20]\n\n## 二、后面\n\n- 要点丙 [00:30]';
    S.doc.sum_shots = []; renderSummary(); updateButtons();
    const sumShotBtn = $('#btnSumShot');
    ok('课程重点顶部有图标式插入截图按钮、打印和 PDF 按钮', !sumShotBtn.hidden && !sumShotBtn.disabled && sumShotBtn.parentElement.classList.contains('ai-tabs')
      && sumShotBtn.classList.contains('icon-only') && !sumShotBtn.textContent.trim()
      && !$('#btnPrint').hidden && !$('#btnPrint').disabled && !$('#btnPdf').hidden && !$('#btnPdf').disabled);
    $('.ai-tabs [data-tab="chat"]').click();
    ok('切到 AI 对话时隐藏课程重点截图按钮', sumShotBtn.hidden);
    $('.ai-tabs [data-tab="summary"]').click();
    ok('切回课程重点时显示截图按钮', !sumShotBtn.hidden);
    v.currentTime = 25;
    await until(() => Math.abs(v.currentTime - 25) < 0.5 && v.readyState >= 2, 3000);
    await wait(40);
    $('#btnSumShot').click();
    ok('插入截图：插在出处时间不晚于现在、最接近的那一条后面，图片加载出来', S.doc.summary.includes('- 要点乙 [00:20]\n\n![[画面 00:25]]\n\n## 二、后面')
      && S.doc.sum_shots.includes(25) && await until(() => (document.querySelector('#summaryBox .shot-fig img') || {}).src), S.doc.summary);
    const shotSummaryBox = $('#summaryBox'), sumFigure = $('#summaryBox .shot-fig'), sumImage = sumFigure.querySelector('img');
    const shotSummaryStyle = getComputedStyle(shotSummaryBox), sumFigureStyle = getComputedStyle(sumFigure);
    const shotContentWidth = shotSummaryBox.clientWidth - parseFloat(shotSummaryStyle.paddingLeft) - parseFloat(shotSummaryStyle.paddingRight);
    const shotContentCenter = shotSummaryBox.getBoundingClientRect().left + parseFloat(shotSummaryStyle.borderLeftWidth)
      + parseFloat(shotSummaryStyle.paddingLeft) + shotContentWidth / 2;
    const figureRect = sumFigure.getBoundingClientRect();
    ok('课程重点插图默认铺满内容区并居中', sumFigureStyle.maxWidth === '100%' && figureRect.width >= shotContentWidth * .95
      && Math.abs((figureRect.left + figureRect.right) / 2 - shotContentCenter) < 3
      && sumImage.getBoundingClientRect().width >= figureRect.width - 2, [sumFigureStyle.maxWidth, figureRect.width, shotContentWidth]);
    $('#summaryBox .fig-tools [data-sf="up"]').click();
    ok('截图上移：挪到上一条前面', S.doc.summary.includes('- 要点甲 [00:03]\n\n![[画面 00:25]]\n\n- 要点乙'), S.doc.summary);
    $('#summaryBox .fig-tools [data-sf="down"]').click(); $('#summaryBox .fig-tools [data-sf="down"]').click();
    ok('截图下移两次：越过小标题', S.doc.summary.includes('## 二、后面\n\n![[画面 00:25]]\n\n- 要点丙'), S.doc.summary);
    ok('图下面的按钮不朗读', !TTS.segments($('#summaryBox')).some(x => x.text.includes('上移')));
    $('#summaryBox .fig-tools [data-sf="edit"]').click();
    ok('课程重点的图也能「编辑」', await until(() => $('#dlgShotEdit').open && SE.img));
    $('#seBar [data-tool="crop"]').click();
    seDrag(0.1, 0.1, 0.5, 0.5, $('#seBox'));
    $('#seBar [data-tool="rect"]').click();
    seDrag(0.2, 0.2, 0.4, 0.4);
    $('#seOk').click(); await until(() => !$('#dlgShotEdit').open); await wait(50);
    const sumFig = () => document.querySelector('#summaryBox .shot-fig');
    $('#summaryBox .fig-tools [data-sf="size"]').click();
    const rg2 = $('#ctxMenu input[type=range]'); rg2.value = 300; rg2.dispatchEvent(new Event('input'));
    const fe = (S.doc.fig_edits || {})['25'];
    ok('课程重点的图：按时间记下裁剪、标注和宽度，显示编辑后的图、马上变成 300 像素宽', fe && fe.w === 300 && fe.crop && Math.abs(fe.crop[2] - 0.5) < 0.02
      && fe.marks && fe.marks.items[0].k === 'rect' && sumFig().style.maxWidth === '300px'
      && await until(() => /_e[0-9a-f]{10}\.jpg/.test((sumFig().querySelector('img') || {}).src || '')), [fe, S.doc.summary]);
    ok('课程重点截图删除按钮前有复制和另存为', !!sumFig().querySelector('[data-sf="copy"]') && !!sumFig().querySelector('[data-sf="save"]'));
    await withFakeShotExports(async requests => {
      sumFig().querySelector('[data-sf="copy"]').click(); await wait(20);
      sumFig().querySelector('[data-sf="save"]').click(); await wait(20);
      ok('课程重点截图可直接复制和另存，使用当前截图的时间、裁剪和标注',
        requests.length === 2 && requests[0].name === 'shot_copy' && requests[1].name === 'shot_save'
          && requests.every(r => r.body.path === S.path && r.body.t === 25
            && JSON.stringify(r.body.crop) === JSON.stringify(fe.crop) && JSON.stringify(r.body.marks) === JSON.stringify(fe.marks)));
    });
    S.doc.sub_shots = [{ t: 10, at: S.doc.segments[1].start }]; placeSubShots();
    $('#ctxMenu [data-a=all]').click();
    ok('「这节课的图都用这个大小」：课程重点和字幕栏的截图一起改', S.doc.sub_shots[0].w === 300 && S.doc.fig_edits['25'].w === 300 && $('#ctxMenu').hidden
      && document.querySelector('#cues .sub-shot').style.maxWidth === '302px', [S.doc.sub_shots, S.doc.fig_edits]);
    S.doc.sub_shots = []; placeSubShots();
    toggleSummaryEdit(true);
    const sed = $('#summaryEdit'); sed.selectionStart = sed.selectionEnd = sed.value.indexOf('要点甲');
    v.currentTime = 33;
    await until(() => Math.abs(v.currentTime - 33) < 0.5 && v.readyState >= 2, 3000);
    await wait(40);
    $('#btnSumShot').click();
    ok('编辑时插在光标那一行后面', S.doc.summary.includes('- 要点甲 [00:03]\n\n![[画面 00:33]]\n\n- 要点乙') && sed.value === S.doc.summary, S.doc.summary);
    toggleSummaryEdit(false);
    await withModal(true, () => $('#summaryBox .fig-tools [data-sf="del"]').click());
    ok('删除课程重点里的截图', !S.doc.summary.includes('00:33]]') && S.doc.sum_shots.join() === '25' && document.querySelectorAll('#summaryBox .shot-fig').length === 1, S.doc.summary);
    // 打印（2026-11-02）：打开打印预览（window.print，测试里换成假的 systemPrint，记下那时要印的内容）
    delete S.doc.fig_edits['25'].w;
    const printShotLayout = pa => {
      const fig = pa && pa.querySelector('.shot-fig');
      if (!fig) return null;
      const oldDisplay = pa.style.display;
      pa.style.display = 'block';
      const paStyle = getComputedStyle(pa), paRect = pa.getBoundingClientRect(), figRect = fig.getBoundingClientRect();
      const contentWidth = pa.clientWidth - parseFloat(paStyle.paddingLeft) - parseFloat(paStyle.paddingRight);
      const contentCenter = paRect.left + parseFloat(paStyle.borderLeftWidth) + parseFloat(paStyle.paddingLeft) + contentWidth / 2;
      const img = fig.querySelector('img'), imgRect = img.getBoundingClientRect();
      const result = { width: figRect.width, contentWidth, centerDelta: Math.abs((figRect.left + figRect.right) / 2 - contentCenter), imageWidth: imgRect.width };
      pa.style.display = oldDisplay;
      return result;
    };
    let printed = null; const keepSys = window.systemPrint;
    window.systemPrint = async () => { const pa = $('#printArea'); printed = { page: ($('#printPage') || {}).textContent || '', cls: document.body.classList.contains('printing'), html: pa ? pa.innerHTML : '', imgs: pa ? [...pa.querySelectorAll('img')].filter(im => im.complete && im.naturalWidth > 0).length : 0, hidden: pa && getComputedStyle(pa).display === 'none', shot: printShotLayout(pa) }; };
    $('#btnPrint').click();
    ok('打印：只印课程名和课程重点，插图加载好了，没有上移下移按钮；默认不带出处时间', await until(() => printed) && printed.cls && printed.html.includes(S.doc.title)
      && printed.html.includes('要点丙') && printed.imgs === 1 && !printed.html.includes('上移') && printed.hidden
      && !printed.html.includes('[00:30]') && !printed.html.includes('[00:25]') && !printed.html.includes('画面'), printed);
    ok('课程重点打印预览和 PDF：截图默认铺满版心并居中', printed.shot && printed.shot.width >= printed.shot.contentWidth * .95
      && printed.shot.centerDelta < 3 && printed.shot.imageWidth >= printed.shot.width - 2, printed.shot);
    ok('页码印在页眉右边，左边日期、中间课程名；底部留空（不印文件地址）；上边距大、下边距小（2026-11-02）', printed.page.includes('@top-right')
      && printed.page.includes('counter(page)') && printed.page.includes(S.doc.title.slice(0, 10)) && /@top-left \{ content: "\d{4}\/\d/.test(printed.page)
      && printed.page.includes('@bottom-center { content: ""; }') && printed.page.includes('margin: 18mm 14mm 12mm'), printed.page);
    ok('打印窗口关掉后恢复原样（打印内容和页眉都收掉）', await until(() => !document.body.classList.contains('printing') && !$('#printArea') && !$('#printPage')));
    // 打印时带不带时间（2026-11-02）：课程重点默认不带，打开「带时间」就带；只去方括号 / 括号里的时间，正文里的 9:30 和插图不动
    ok('去掉出处时间的规则', stripTs('- 甲 [03:57]–[04:14]\n- 乙（[01:02]）说\n- 丙（03:57、05:10）。\n- 9:30 开盘 [00:05]\n![[画面 03:57]]')
      === '- 甲\n- 乙说\n- 丙。\n- 9:30 开盘\n![[画面 03:57]]');
    ok('课程重点的「带时间」开关在打印按钮旁边，默认关', !$('#optPrintTsSumWrap').hidden && !$('#optPrintTsSum').checked);
    $('#optPrintTsSum').click(); printed = null;
    $('#btnPrint').click();
    ok('打开「带时间」：正文和图片都打印时间，但不写「画面」', await until(() => printed) && printed.html.includes('[00:30]')
      && printed.html.includes('[00:25]') && !printed.html.includes('画面') && S.settings.print_ts_summary === true, printed && printed.html.slice(-200));
    await until(() => !$('#printArea'));
    $('#optPrintTsSum').click();
    // 字幕栏「打印」：和剪藏的「完整字幕」一样排，插的截图在挂的那一句下面
    const psegs = S.doc.segments;
    S.doc.sub_shots = [{ t: 10, at: psegs[1].start, crop: [0, 0, 0.5, 0.5], marks: { wh: [320, 240], items: [{ k: 'rect', c: '#ff3b30', w: 4, p: [[20, 20], [100, 80]] }] } }];
    const keepTr = psegs[2].tr; psegs[2].tr = '第三句的译文';
    S.doc.doubts = [{ t: psegs[3].start, reason: '听不清' }];
    updateButtons();
    ok('字幕栏有「打印」「导出 PDF」两个按钮', !$('#btnSubPrint').disabled && !$('#btnSubPdf').disabled);
    let printed2 = null;
    window.systemPrint = async () => { const pa = $('#printArea'); printed2 = pa && { html: pa.innerHTML, cues: [...pa.querySelectorAll('.print-cue')].map(x => x.textContent),
      figAfter: pa.querySelector('.shot-fig') && pa.querySelector('.shot-fig').previousElementSibling.textContent,
      w: pa.querySelector('.shot-fig') && pa.querySelector('.shot-fig').style.maxWidth,
      shot: printShotLayout(pa),
      img: [...pa.querySelectorAll('img')].filter(im => im.complete && im.naturalWidth > 0 && /_e[0-9a-f]{10}\.jpg/.test(im.src)).length }; };
    $('#btnSubPrint').click();
    ok('打印字幕：课程名、每句 [时间] 原文、译文、存疑原因，截图（裁剪、标注、大小照旧）在挂的那一句下面', await until(() => printed2) && printed2.html.includes('完整字幕')
      && printed2.html.includes(S.doc.title) && printed2.cues.length === psegs.length && printed2.cues[0].startsWith(`[${fmt(psegs[0].start)}]`)
      && printed2.cues[2].includes('第三句的译文') && printed2.cues[3].includes('〔存疑：听不清〕') && printed2.figAfter === printed2.cues[1]
      && !printed2.w && printed2.shot && printed2.shot.width >= printed2.shot.contentWidth * .95
      && printed2.shot.centerDelta < 3 && printed2.shot.imageWidth >= printed2.shot.width - 2 && printed2.img === 1, printed2);
    await until(() => !$('#printArea'));
    S.doc.sub_shots[0].w = 300; printed2 = null;
    $('#btnSubPrint').click();
    ok('字幕截图手动设为 300 像素后，打印预览和 PDF 仍保留大小并居中', await until(() => printed2)
      && printed2.w === '300px' && printed2.shot && Math.abs(printed2.shot.width - 300) < 3
      && printed2.shot.centerDelta < 3 && printed2.shot.imageWidth >= printed2.shot.width - 2, printed2);
    await until(() => !$('#printArea'));
    ok('字幕的「带时间」开关默认开', $('#optPrintTsSubs').checked);
    $('#optPrintTsSubs').click(); printed2 = null;
    $('#btnSubPrint').click();
    ok('字幕关掉「带时间」：每句前面不印时间', await until(() => printed2) && !printed2.html.includes('class="print-t"') && printed2.cues[0].startsWith(psegs[0].text)
      && S.settings.print_ts_subs === false, printed2 && printed2.cues.slice(0, 2));
    $('#optPrintTsSubs').click();
    window.systemPrint = keepSys;
    await until(() => !$('#printArea'));
    // 导出 PDF（2026-11-02，单独的按钮）：不弹打印窗口，后台按打印的样子直接存（测试存在测试数据的缓存文件夹，run_ui_test 全部通过后整个删掉）
    const cacheDir = decodeURI(new URL(await frameUrl(psegs[0].start, false)).pathname).replace(/^\//, '').replace(/\/frames\/.*$/, '');
    const keepAsk = window.askPdfPath; window.askPdfPath = async () => cacheDir + '/打印测试.pdf';
    $('#btnSubPdf').click();
    ok('字幕「导出 PDF」：直接存好，提示可以打开，打印内容收掉', await until(() => [...document.querySelectorAll('.toast')].some(t => t.textContent.includes('已导出 PDF')), 30000)
      && await until(() => !$('#printArea') && !document.body.classList.contains('printing')), [...document.querySelectorAll('.toast')].map(t => t.textContent));
    window.askPdfPath = async () => cacheDir + '/打印测试2.pdf';
    $('#btnPdf').click();
    ok('课程重点「导出 PDF」也能直接存', await until(() => [...document.querySelectorAll('.toast')].some(t => t.textContent.includes('打印测试2.pdf')), 30000));
    await until(() => !$('#printArea'));
    $('#optPrintTsSum').click();
    window.askPdfPath = async () => cacheDir + '/课程重点-带时间.pdf';
    await printSummary(true);
    ok('打开带时间后也能实际导出 PDF', [...document.querySelectorAll('.toast')].some(t => t.textContent.includes('课程重点-带时间.pdf')));
    $('#optPrintTsSum').click();
    window.askPdfPath = keepAsk;
    psegs[2].tr = keepTr; S.doc.sub_shots = []; S.doc.doubts = []; renderCues();
    document.querySelectorAll('.ai-tabs .tab')[1].click();
    ok('「打印」「导出 PDF」只在课程重点页显示', $('#btnPrint').hidden && $('#btnPdf').hidden);
    document.querySelectorAll('.ai-tabs .tab')[0].click();
    // 每条重点旁边的小工具（2026-11-02）：鼠标移上去出现按钮；只改那几行原文；Ctrl+Z 一步步退回
    const tsum = '## 一、甲\n\n- 甲一 [00:10]\n  - 甲一的小点\n- 甲二\n\n## 二、乙\n\n- 乙一。[01:00]\n- 乙二';
    S.doc.summary = tsum; S.sumUndo = []; renderSummary();
    const blk = l => document.querySelector(`#summaryBox [data-l^="${l}-"]`);
    const hover = l => blk(l).dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    const tool = a => document.querySelector(`#sumTools [data-st="${a}"]`);
    const ctrlZ = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
    ok('课程重点每一块记着原文行号，缩进的小点显示成第二级', blk(2).tagName === 'LI' && blk(3).classList.contains('lvl-1') && blk(6).tagName === 'H2');
    hover(4);
    ok('鼠标移到列表项上：出现改、上移、下移、合并、拆分、删除，只有图标；加一条、缩进改成按键，没有按钮（2026-11-02）', !$('#sumTools').hidden
      && ['edit', 'up', 'down', 'merge', 'split', 'del'].every(a => tool(a) && tool(a).querySelector('svg') && !tool(a).textContent.trim() && tool(a).title)
      && !tool('add') && !tool('indent') && !tool('outdent'));
    hover(6);
    ok('小标题上没有合并、拆分、缩进', tool('edit') && tool('up') && !tool('merge') && !tool('split') && !tool('indent'));
    hover(9); tool('merge').click();
    ok('并到上一条：乙一以出处时间结尾，直接接上', S.doc.summary.includes('- 乙一。[01:00]乙二') && !S.doc.summary.includes('- 乙二'), S.doc.summary);
    ctrlZ();
    ok('Ctrl+Z 撤销课程重点的修改', S.doc.summary === tsum, S.doc.summary);
    hover(4); tool('up').click();
    ok('上移：甲二和甲一（连同小点）换位置，不多出空行', S.doc.summary.includes('- 甲二\n- 甲一 [00:10]\n  - 甲一的小点'), S.doc.summary);
    S.doc.summary = tsum; renderSummary();
    hover(8); tool('up').click();
    ok('一级条目上移可以跨过小标题，挪到上一节最后', /- 甲二\n+- 乙一。\[01:00\]\n+## 二、乙\n+- 乙二/.test(S.doc.summary), S.doc.summary);
    S.doc.summary = tsum; renderSummary();
    const keyOn = (el, key, shift) => el.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey: !!shift, bubbles: true }));
    hover(4); keyOn(document.body, 'Tab');
    ok('鼠标停在一条上按 Tab：缩进，变成上一条下面的小点（缩进两格）', S.doc.summary.includes('  - 甲一的小点\n  - 甲二'), S.doc.summary);
    hover(6); tool('del').click();
    ok('删除小标题：只删标题，内容留着', !S.doc.summary.includes('## 二、乙') && S.doc.summary.includes('- 乙一') && [...document.querySelectorAll('.toast')].some(t => t.textContent.includes('撤销')), S.doc.summary);
    ctrlZ(); ctrlZ();
    ok('连续 Ctrl+Z 退回两步', S.doc.summary === tsum, S.doc.summary);
    hover(4); tool('edit').click();
    let sta = $('#summaryBox .sum-edit textarea');
    ok('点「改」：只把这一条变成输入框，里面是这一条的文字', sta && sta.value === '甲二' && $('#sumTools').hidden);
    sta.value = '甲二改过\n甲三是新的一条';
    keyOn(sta, 'Enter');
    ok('改完按 Enter 保存（换行写的那一行变成新的一条），并在下面开一条新的', S.doc.summary.includes('- 甲二改过\n- 甲三是新的一条') && $('#summaryBox .sum-edit textarea') && $('#summaryBox .sum-edit textarea').value === '', S.doc.summary);
    keyOn($('#summaryBox .sum-edit textarea'), 'Enter');
    ok('新的那一条没写字再按 Enter：结束，不留空条目', !$('#summaryBox .sum-edit') && !S.doc.summary.includes('…') && S.doc.summary.includes('- 甲三是新的一条\n\n## 二、乙'), S.doc.summary);
    S.doc.summary = '![[画面 00:05]]\n\n' + Array.from({ length: 70 }, (_, i) => `- 长课程重点 ${i + 1}`).join('\n');
    S.doc.sum_shots = [5]; renderSummary();
    ok('滚动定位测试的课程重点截图已加载', await until(() => {
      const im = $('#summaryBox .shot-fig img'); return im && im.complete && im.naturalWidth > 0;
    }, 10000));
    const sumBox = $('#summaryBox'), sumTarget = sumBox.querySelector('[data-l^="37-"]');
    sumBox.scrollTop += sumTarget.getBoundingClientRect().top - sumBox.getBoundingClientRect().top - 80;
    openSumEditor(sumTarget, false);
    const sumEditor = $('#summaryBox .sum-edit textarea');
    sumEditor.value = '编辑后的课程重点内容'; sumEditor.dispatchEvent(new Event('input', { bubbles: true }));
    const sumEditorTop = $('#summaryBox .sum-edit').getBoundingClientRect().top;
    $('#summaryBox [data-se="save"]').click();
    const savedSumTarget = sumBox.querySelector('[data-l^="37-"]');
    ok('课程重点编辑及截图加载后仍停在原来的位置', await until(() => {
      const im = $('#summaryBox .shot-fig img');
      return im && im.complete && im.naturalWidth > 0
        && Math.abs(savedSumTarget.getBoundingClientRect().top - sumEditorTop) < 5 && sumBox.scrollTop > 0;
    }, 10000), `${savedSumTarget.getBoundingClientRect().top} / ${sumEditorTop}`);
    const scrollAnchorText = savedSumTarget.textContent.trim(), scrollAnchorTop = savedSumTarget.getBoundingClientRect().top;
    sumDelete(2, 2, 'item');
    let restoredAnchor = () => [...sumBox.querySelectorAll('[data-l]')].find(el => el.textContent.trim() === scrollAnchorText);
    ok('删除图片上方的一行后，当前阅读位置不跳', await until(() => restoredAnchor()
      && Math.abs(restoredAnchor().getBoundingClientRect().top - scrollAnchorTop) < 5), scrollAnchorText);
    ctrlZ();
    ok('Ctrl+Z 恢复删除的行后，当前阅读位置不跳', await until(() => restoredAnchor()
      && Math.abs(restoredAnchor().getBoundingClientRect().top - scrollAnchorTop) < 5), scrollAnchorText);
    await withModal(true, () => moveSumShot(0, 'del'));
    ok('删除图片后，当前阅读位置不跳', !S.doc.summary.includes('画面 00:05') && !S.doc.sum_shots.includes(5)
      && await until(() => restoredAnchor() && Math.abs(restoredAnchor().getBoundingClientRect().top - scrollAnchorTop) < 5), scrollAnchorText);
    ctrlZ();
    ok('Ctrl+Z 恢复图片后，图片记录和阅读位置都恢复', S.doc.summary.includes('画面 00:05') && S.doc.sum_shots.includes(5)
      && await until(() => restoredAnchor() && Math.abs(restoredAnchor().getBoundingClientRect().top - scrollAnchorTop) < 5), scrollAnchorText);
    S.doc.summary = tsum; renderSummary();
    hover(4); tool('split').click();
    sta = $('#summaryBox .sum-edit textarea'); sta.value = '前半句后半句'; sta.selectionStart = sta.selectionEnd = 3;
    $('#summaryBox .sum-edit [data-se="split"]').click();
    ok('拆分：在光标处拆成两条', S.doc.summary.includes('- 前半句\n- 后半句'), S.doc.summary);
    S.doc.summary = tsum; renderSummary();
    hover(2); tool('edit').click();
    keyOn($('#summaryBox .sum-edit textarea'), 'Enter');
    sta = $('#summaryBox .sum-edit textarea');
    ok('改甲一时按 Enter：在甲一（连同小点）下面空出一条，直接输入', sta && sta.value === '');
    sta.value = '新加的一条'; keyOn(sta, 'Tab');
    sta = $('#summaryBox .sum-edit textarea');
    ok('新的一条里按 Tab：缩进成甲一的小点，编辑框还开着、字还在', sta && sta.value === '新加的一条' && S.doc.summary.includes('  - 甲一的小点\n  - 新加的一条\n- 甲二'), S.doc.summary);
    keyOn(sta, 'Enter');
    sta = $('#summaryBox .sum-edit textarea');
    ok('再按 Enter：保存，并在同一级再开一条', sta && sta.value === '' && S.doc.summary.includes('  - 新加的一条\n  - …'), S.doc.summary);
    keyOn(sta, 'Tab', true);
    sta = $('#summaryBox .sum-edit textarea');
    ok('按 Shift+Tab：取消缩进，回到一级', sta && /\n- …\n- 甲二/.test(S.doc.summary), S.doc.summary);
    keyOn(sta, 'Escape');
    ok('新的一条什么都没写按 Esc：当没加过', S.doc.summary.includes('  - 甲一的小点\n  - 新加的一条\n- 甲二') && !S.doc.summary.includes('…') && !$('#summaryBox .sum-edit'), S.doc.summary);
    // 课程重点底部按钮、「已校对」带文字；插入截图已移到顶部并改为图标
    ok('课程重点底部按钮带文字，「已校对」是带文字的开关', $('#btnReview').textContent.trim() === '查漏补缺' && $('#btnCopySummary').textContent.trim() === '复制'
      && !$('#btnSumShot').textContent.trim() && $('#btnSumShot').parentElement.classList.contains('ai-tabs')
      && $('#optReviewed').closest('label').classList.contains('switch') && $('#optReviewed').closest('label').textContent.includes('已校对'));
    ok('标题栏的图标按钮都有提示，字幕导出 PDF 的提示是一句话', [...document.querySelectorAll('.sub-head .btn.icon-only, .ai-tabs .btn.icon-only')].every(b => b.title)
      && $('#btnSubPdf').title === '把字幕输出为PDF');
    $('#btnHelp').click();
    ok('字幕区的「?」：只显示字幕区的说明（没有左边目录），快捷键单独列出', $('#dlgHelp').open && $('#dlgHelp').classList.contains('help-focus')
      && !$('#helpBody [data-h="area-subs"]').hidden && $$('#helpBody section:not([hidden])').length === 1 && getComputedStyle($('#helpNav')).display === 'none'
      && $('#helpBody [data-h="area-subs"] .help-keys'));
    const subRows = $$('#helpBody [data-h="area-subs"] .help-btns tr');
    ok('字幕区说明里有按钮表：从界面上的按钮生成（图标 + 提示），每句的小工具也列出', subRows.length >= 12
      && subRows.some(r => r.textContent.includes('把字幕输出为PDF') && r.querySelector('svg')) && subRows.some(r => r.textContent.includes('与下一句合并'))
      && subRows.some(r => r.textContent.includes('已校对')), subRows.map(r => r.textContent));
    $('#helpClose').click();
    $('#btnAiHelp').click();
    ok('课程重点区的「?」：只显示课程重点区的说明，Enter / Tab / Shift+Tab 写在快捷键里', $('#dlgHelp').open && !$('#helpBody [data-h="area-sum"]').hidden
      && /Enter[\s\S]*Tab[\s\S]*Shift/.test($('#helpBody [data-h="area-sum"] .help-keys').textContent));
    const sumHelp = $('#helpBody [data-h="area-sum"]'), sumRows = $$('.help-btns tr', sumHelp);
    ok('课程重点区说明：有两个标签页的说明和按钮表', ['课程重点', 'AI 对话'].every(t => [...$$('li > b', sumHelp)].some(b => b.textContent === t))
      && sumRows.some(r => r.textContent.includes('查漏补缺')) && sumRows.some(r => r.textContent.includes('把课程重点输出为PDF')) && sumRows.some(r => r.textContent.includes('并到上一条'))
      && !sumRows.some(r => /截取当前画面|找插图|补写说明/.test(r.textContent)) && !/「画面」页|AI 重画/.test(sumHelp.textContent), sumRows.map(r => r.textContent));
    $('#helpFull').click();
    ok('点「查看完整使用说明」：换成整个软件的说明，左边有目录', !$('#dlgHelp').classList.contains('help-focus') && getComputedStyle($('#helpNav')).display !== 'none' && !$('#helpBody [data-h="start"]').hidden);
    $('#helpClose').click();
    $('#btnHelpTop').click();
    ok('右上角的「?」：整个软件的说明', $('#dlgHelp').open && !$('#dlgHelp').classList.contains('help-focus'));
    // 总说明按界面版块排（2026-11-02）：目录分「开始 / 按界面版块 / 专题」，每个目录项都有对应的一节，分区图和「见某某」能跳过去
    const navKeys = $$('#helpNav [data-h]').map(b => b.dataset.h);
    ok('总说明的目录按版块分组，每一项都有对应的一节', ['开始', '按界面版块', '专题'].every(t => $$('#helpNav .nav-label').some(l => l.textContent === t))
      && ['top', 'library', 'video', 'area-subs', 'area-sum', 'book', 'mentor', 'tts', 'export'].every(k => navKeys.includes(k))
      && navKeys.every(k => $(`#helpBody section[data-h="${k}"]`)) && $$('#helpBody [data-go]').every(a => navKeys.includes(a.dataset.go)), navKeys);
    $('#helpBody .help-map [data-go="area-subs"]').click();
    ok('点分区图里的「字幕区」：跳到字幕区那一节', !$('#helpBody [data-h="area-subs"]').hidden && $('#helpNav [data-h="area-subs"]').classList.contains('active'));
    $('#helpNav [data-h="top"]').click();
    const topRows = $$('#helpBody [data-h="top"] .help-btns tr');
    ok('顶栏那一节有按钮表（生成字幕、一键整理、剪藏都在）', ['生成字幕', '一键整理', '剪藏', '保存'].every(t => topRows.some(r => r.textContent.includes(t))), topRows.map(r => r.textContent));
    $('#helpNav [data-h="video"]').click();
    const vRows = $$('#helpBody [data-h="video"] .help-btns tr');
    ok('视频区那一节有开关和按钮表', ['字幕跟随', '单句循环', '隐藏视频'].every(t => vRows.some(r => r.textContent.includes(t))), vRows.map(r => r.textContent));
    $('#helpClose').click();
    $('#btnAiHelp').click();
    $('#helpBody [data-h="area-sum"] [data-go="tts"]').click();
    ok('只看一块时点「见朗读」：换成完整说明并跳过去', !$('#dlgHelp').classList.contains('help-focus') && !$('#helpBody [data-h="tts"]').hidden);
    $('#helpClose').click();
    $('#helpClose').click();
    // 字幕每句右边的按钮排成一排（2026-11-02）
    const ctools = [...document.querySelectorAll('#cues .cue')[0].querySelectorAll('.cue-tools button')];
    document.querySelectorAll('#cues .cue')[0].querySelector('.cue-tools').style.display = 'grid';
    ok('字幕每句的三个按钮排成一排', ctools.length === 3 && new Set(ctools.map(b => Math.round(b.getBoundingClientRect().top))).size === 1, ctools.map(b => b.getBoundingClientRect().top));
    document.querySelectorAll('#cues .cue')[0].querySelector('.cue-tools').style.display = '';
    S.doc.summary = sumKeep; delete S.doc.sum_shots; delete S.doc.fig_edits; renderSummary();

    // 查漏补缺按钮和覆盖率
    renderSummary();
    ok('有课程重点时可以查漏补缺', !document.querySelector('#btnReview').disabled);
    ok('显示字幕被引用的比例', await until(() => document.querySelector('#summaryHint').textContent.includes('字幕被引用约')), document.querySelector('#summaryHint').textContent);

    // 新术语：勾选确认后加进术语表
    ok('「新术语」按钮可用', !document.querySelector('#btnTerms').disabled);
    S.doc.terms_pending = { terms: [{ term: '测试新术语', t: 1, quote: '原话' }, { term: '不要的词', t: 2, quote: '' }, { term: '底层逻辑', t: 4, quote: '' }], errors: [{ wrong: '风机', right: '峰级', t: 3, quote: '' }] };
    updateButtons();
    ok('有待确认的新术语时按钮显示数量', document.querySelector('#btnTerms').textContent === '新术语 4');
    const termsShown = openTerms();
    ok('新术语对话框：列出新术语和识别错误，术语表里已经有的（底层逻辑）先去掉', await until(() => document.querySelector('#dlgTerms').open)
      && document.querySelectorAll('#tmList .tm-row').length === 3 && !document.querySelector('#tmList').textContent.includes('底层逻辑')
      && !$$('#tmList .tm-in').some(x => x.value === '底层逻辑'));
    document.querySelectorAll('#tmList .tm-row')[1].querySelector('input[type=checkbox]').checked = false;
    document.querySelector('#dlgTerms').close('add');
    await termsShown;
    const tTerms = (teacherById(S.doc.teacher) || {}).terms || '';
    ok('勾选的加进老师术语表，没勾的不加', tTerms.includes('测试新术语') && !tTerms.includes('不要的词') && tTerms.includes('风机 => 峰级') && !S.doc.terms_pending, tTerms);

    // 新老师的第一节课：没选老师时也找专用术语，勾选后填老师名字、建术语表（这里没设 Obsidian 库，记在老师档案里）
    const keepTeacher = S.doc.teacher;
    setDocTeacher('');
    S.doc.terms_pending = { terms: [{ term: '觉知', t: 1, quote: '保持觉知' }], errors: [] };
    const freshShown = openTerms();
    ok('没选老师：对话框变成「建立这位老师的术语表」，要填老师名字、选以后用这位老师的文件夹', await until(() => document.querySelector('#dlgTerms').open
      && !document.querySelector('#tmNew').hidden && document.querySelector('#tmAdd').textContent === '建立术语表' && document.querySelectorAll('#tmBind option').length >= 2));
    const bindPath = document.querySelector('#tmBind').value, bindWas = (libNode(bindPath) || {}).teacher || '';
    document.querySelector('#tmAdd').click();
    ok('没填老师名字不能建', document.querySelector('#dlgTerms').open);
    document.querySelector('#tmName').value = '界面新老师';
    document.querySelector('#tmAdd').click();
    await freshShown;
    const freshT = S.teachers.find(x => x.name === '界面新老师');
    ok('建立术语表：有了新老师档案，这节课用上他，勾选的术语写进去，文件夹绑定了他', !!freshT && S.doc.teacher === freshT.id && (freshT.terms || '').includes('觉知')
      && !S.doc.terms_pending && (libNode(bindPath) || {}).teacher === freshT.id, [freshT, bindPath]);
    await api('library_set', { path: bindPath, teacher: bindWas });
    S.teachers = (await api('teacher_delete', { id: freshT.id })).teachers;
    setDocTeacher(keepTeacher);
    await loadLibrary();

    // 媒体库读不出来时显示原因，不显示“还没有添加文件”
    const libSaved = S.lib; S.lib = []; S.libError = '读不出「library.json」'; renderLibrary();
    ok('媒体库读不出来：显示原因和重试，不显示“还没有添加文件”', $('#libBody').textContent.includes('读不出') && !$('#libBody').textContent.includes('还没有添加文件'));
    S.lib = libSaved; S.libError = ''; renderLibrary();
    // 收起媒体库
    document.querySelector('#btnLibrary').click();
    ok('收起媒体库', document.querySelector('#library').hidden);
    document.querySelector('#btnLibrary').click();

    // 没设置 AI 时的提示
    await startCorrect(true);
    ok('AI 校对没设置时提示', toasts().some(t => t.includes('还没有填写')), toasts());

    // 整理按钮和一键整理都交给后台任务层（和命令行 / Agent 同一套规则）。识别和 AI 是假的（--fake-ai），不联网
    const aiBase = base.replace(/ui\\$/, 'ui-ai\\');
    const keepPath = S.path;
    await api('settings', { settings: { providers: { deepseek: { key: 'sk-fake' }, openai: { key: 'sk-fake' }, doubao: { key: 'fake' } },
      chat: 'deepseek', correct: 'deepseek', translate: 'deepseek', asr_zh: 'doubao', asr_en: 'openai', auto_review: true } });
    await loadSettings();
    await window.openPath(aiBase + 'AI整理测试.mp4');
    ok('整理：打开还没有字幕的视频', await until(() => S.doc && S.doc.title === 'AI整理测试' && !S.doc.segments.length));
    setDocTeacher(tr.teacher.id);
    ok('生成字幕：后台识别并写进字幕文件，界面重新读取', await startTranscribe('zh', 'doubao') && S.doc.segments.length === 4 && S.doc.lang === 'zh'
      && S.rev > 0 && S.doc.steps && S.doc.steps.transcribe && S.doc.teacher === tr.teacher.id && document.querySelectorAll('.cue').length === 4, S.doc);
    ok('AI 校对：改的句子绿色下划线、存疑标橙色', await startCorrect(true) && S.doc.segments[0].text.startsWith('（AI 校对过）')
      && !!document.querySelector('.cue.fixed') && document.querySelectorAll('.cue.doubt').length === 1 && S.doc.corrected, S.doc.segments);
    ok('AI 校对：校对前存了历史版本，改动记进 fixes（积累术语表用）', S.doc.versions[0].reason === 'AI 校对前' && S.doc.fixes.some(f => f.by === 'ai'));
    undo();
    ok('AI 校对：可以撤销', S.doc.segments[0].text === '大家好，今天讲峰级。' && await until(() => !S.dirty && !S.saving));
    await startCorrect(true);
    ok('存疑句留给人工：校对后还标着存疑', document.querySelectorAll('.cue.doubt').length === 1);
    // 以前留下的 AI辅助理解图（2026-11-11 起不再新画）：课程重点里照常显示重画的图和标注
    S.doc.frames = [{ t: 3.0, note: '以前挑的图', figure: true,
      redraw: { kind: 'mermaid', code: 'flowchart LR\n  A[破级] --> B[首峰]', note: '重画的结构' } }];
    {
      const keep = S.doc.summary;
      S.doc.summary = '## 一、开头\n- 要点 [00:03]\n![[画面 00:03]]'; renderSummary();
      ok('以前的 AI辅助理解图：课程重点预览显示重画的图和标注，不显示截图', await until(() => {
        const fig = document.querySelector('#summaryBox .shot-fig');
        return fig && fig.querySelector('.redraw-code') && fig.textContent.includes('AI辅助理解图｜根据老师讲解和画面整理，非原画面');
      }));
      S.doc.summary = keep; S.doc.frames = []; renderSummary();
    }
    ok('课程重点：后台写好，自动查漏补缺', await doSummary() && S.doc.summary.includes('## 一、风险') && S.doc.summary.includes('查漏补上的一条')
      && $('#summaryBox').textContent.includes('截断亏损') && $('#btnSummary').textContent === '重新生成', S.doc.summary);
    ok('课程重点刚生成：不提醒重新生成', document.querySelector('#summaryStale').hidden && S.summaryChanges === 0);
    S.doc.segments.slice(0, 3).forEach(s => { s.text += '（人工改）'; }); markDirty(); await save();
    ok('生成后字幕改了 3 句：课程重点上方提醒重新生成', !document.querySelector('#summaryStale').hidden && S.summaryChanges === 3
      && document.querySelector('#summaryStaleText').textContent.includes('改了 3 句'));
    document.querySelector('#btnSummaryStale').click();
    ok('点提醒里的「重新生成」：用改好的字幕重新写，提醒消失', await until(() => !S.job && S.summaryChanges === 0 && document.querySelector('#summaryStale').hidden, 15000));
    S.doc.segments.slice(0, 3).forEach(s => { s.text += '（再改）'; }); markDirty(); await save();
    ok('下一次字幕改动仍会出现提醒', !document.querySelector('#summaryStale').hidden && S.summaryChanges === 3);
    document.querySelector('#btnSummaryStaleDismiss').click();
    ok('取消提醒后隐藏并保存', await until(() => document.querySelector('#summaryStale').hidden && !S.dirty, 5000)
      && S.doc.summary_stale_dismissed && Array.isArray(S.doc.summary_stale_dismissed_src));
    const dismissedDoc = await api('open', { path: S.path });
    ok('重新读取课程仍记得取消提醒', !!dismissedDoc.doc.summary_stale_dismissed
      && Array.isArray(dismissedDoc.doc.summary_stale_dismissed_src) && !dismissedDoc.summary_outdated);
    ok('取消后媒体库不再显示「重点待更新」',
      !itemHTML({ path: 'x.mp4', name: 'x', summary: true, summary_changes: 5, summary_outdated: false }).includes('重点待更新'));
    S.doc.segments[0].text += '（取消后改动）'; markDirty(); await save();
    ok('取消后只改 1 句也会再次提醒', S.summaryOutdated && !document.querySelector('#summaryStale').hidden);
    document.querySelector('#btnSummaryStaleDismiss').click();
    ok('再次取消后隐藏提醒且不重新生成重点',
      await until(() => !S.dirty && document.querySelector('#summaryStale').hidden, 5000)
      && S.summaryOutdated === false);
    ok('重新生成课程重点后恢复提醒判断',
      await doSummary() && !S.doc.summary_stale_dismissed && S.summaryChanges === 0 && document.querySelector('#summaryStale').hidden);
    ok('媒体库标「重点待更新」', itemHTML({ path: 'x.mp4', name: 'x', summary: true, summary_changes: 5 }).includes('重点待更新')
      && !itemHTML({ path: 'x.mp4', name: 'x', summary: true, summary_changes: 2 }).includes('重点待更新'));
    const dragT0 = performance.now();
    for (let i = 0; i < 40; i++) document.querySelector('#libBody').dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() }));
    document.querySelector('#libBody').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() }));
    ok('媒体库里拖动：不再把整个页面打包发给后台（2026-10-19 拖文件夹排序时卡死），也不弹「拖进来打开」', performance.now() - dragT0 < 500
      && !document.querySelector('#dropZone').classList.contains('drag'), performance.now() - dragT0);
    ok('媒体库标「未整理完」：有课程重点但一键整理还差几步（悬停写明差哪几步）',
      itemHTML({ path: 'x.mp4', name: 'x', summary: true, pending: ['review', 'terms'] }).includes('未整理完')
      && itemHTML({ path: 'x.mp4', name: 'x', summary: true, pending: ['review', 'terms'] }).includes('查漏补缺、新术语')
      && !itemHTML({ path: 'x.mp4', name: 'x', summary: true, pending: [] }).includes('未整理完')
      && !itemHTML({ path: 'x.mp4', name: 'x', subs: 5, pending: ['correct', 'summary'] }).includes('未整理完')
      && itemHTML({ path: 'x.pdf', name: 'x', book: { done: 2, total: 2 }, pending: ['overview'] }).includes('未整理完')
      && !itemHTML({ path: 'x.pdf', name: 'x', book: { done: 1, total: 2 }, pending: ['organize', 'overview'] }).includes('未整理完'));
    ok('媒体库标「存疑 N」：还有没确认的存疑句；打开「已校对」后不再标',
      itemHTML({ path: 'x.mp4', name: 'x', subs: 9, doubts: 3 }).includes('存疑 3')
      && !itemHTML({ path: 'x.mp4', name: 'x', subs: 9, doubts: 0 }).includes('存疑')
      && !itemHTML({ path: 'x.mp4', name: 'x', subs: 9, doubts: 3, reviewed: true }).includes('存疑'));
    ok('媒体库「未整理完」：不写课程重点的文件夹里，有字幕就算整理过', itemHTML({ path: 'x.mp4', name: 'x', subs: 5, no_summary: true, pending: ['terms'] }).includes('未整理完')
      && !itemHTML({ path: 'x.mp4', name: 'x', subs: 5, no_summary: true, pending: [] }).includes('未整理完'));
    ok('翻译：中文字幕自己选了翻译也照样翻', await startTranslate(false) && S.doc.segments.every(s => s.tr.startsWith('中文：')));
    const termsP = findTerms(false);
    ok('新术语：放进待勾选并打开对话框', await until(() => document.querySelector('#dlgTerms').open) && S.doc.terms_pending.terms[0].term === '假AI新术语');
    document.querySelector('#dlgTerms').close('drop'); await termsP;
    ok('新术语：不要就清掉', !S.doc.terms_pending);
    openPipeline();
    ok('一键整理：可以选这次豆包用哪种模型（默认是设置里选的「自动」）', document.querySelectorAll('#plDbModel option').length === 5
      && document.querySelector('#plDbModel').value === 'auto');
    ['plAsr', 'plCorrect', 'plSummary', 'plTerms'].forEach(id => { document.getElementById(id).checked = true; });
    document.getElementById('plClip').checked = false;
    const bgSaved = S.bg;
    S.bg = [{ id: 'x1', path: 'D:\\课\\甲.mp4', title: '甲', status: 'running', progress: 0.45 }, { id: 'x2', path: 'D:\\课\\乙.mp4', title: '乙', status: 'waiting', progress: 0 }];
    ok('媒体库：后台正在整理的标「整理中 45%」，排着的标「排队中」', itemHTML({ path: 'd:\\课\\甲.mp4', name: '甲' }).includes('整理中 45%')
      && itemHTML({ path: 'D:\\课\\乙.mp4', name: '乙' }).includes('排队中') && !itemHTML({ path: 'D:\\课\\丙.mp4', name: '丙' }).includes('整理中'));
    S.bg = bgSaved;
    document.querySelector('#dlgPipeline').close('ok');
    ok('一键整理：交给后台整理，界面不用等（可以切到别的课）', await until(() => toasts().some(t => t.includes('交给后台整理了')), 10000) && !S.job, toasts());
    ok('一键整理：做完打开新术语对话框', await until(() => document.querySelector('#dlgTerms').open, 30000));
    document.querySelector('#dlgTerms').close('drop');
    ok('一键整理：完成，重新识别前的字幕存了历史版本', await until(() => toasts().some(t => t.includes('后台整理完了')), 10000)
      && S.doc.versions.some(v => v.reason === '重新识别前') && S.doc.corrected && S.doc.summary.includes('## 一、风险') && !S.job, toasts());
    const tasksNow = await api('doc', { path: S.path });
    ok('一键整理：整理结果和磁盘上的一致', tasksNow.doc.rev === S.rev && tasksNow.doc.summary === S.doc.summary);
    ok('一键整理后：「还差哪几步」跟着更新（媒体库的「未整理完」用它）', Array.isArray(S.pending) && JSON.stringify(S.pending) === JSON.stringify(tasksNow.pending)
      && !S.pending.includes('summary') && !S.pending.includes('review'), [S.pending, tasksNow.pending]);
    await api('settings', { settings: { chat: 'claude' } });  // Claude 没填 Key：课程重点会失败
    await loadSettings();
    const sumBefore = S.doc.summary;
    ok('失败时：提示原因，课程重点保持原样', !(await doSummary()) && toasts().some(t => t.includes('Claude')) && S.doc.summary === sumBefore, toasts());
    await api('settings', { settings: { chat: 'deepseek' } });
    await loadSettings();
    // 单个按钮在前台做的时候也能切课（2026-10-21）：任务在后台接着做，做完提示，结果写进原来那节课
    const aiPath = S.path, aiRev = S.rev;
    doSummary();
    await until(() => S.job);
    await window.openPath(aiBase + '《AI整理测试书》.pdf');
    ok('前台整理时可以切到别的课：任务转到后台接着做', S.mode === 'book' && !S.job && S.detached.size === 1 && toasts().some(t => t.includes('会在后台接着做')), toasts());
    ok('切走的任务做完：提示「在后台做完了」，结果写进原来那节课', await until(() => !S.detached.size && toasts().some(t => t.includes('在后台做完了')), 20000)
      && (await api('doc', { path: aiPath })).doc.rev > aiRev, toasts());
    await window.openPath(aiBase + '《AI整理测试书》.pdf');
    ok('书：打开', await until(() => S.mode === 'book' && (S.doc.chapters || []).length === 2));
    ok('书：整理选中的章节', await bookOrganize([0]) && S.doc.chapters[0].md.includes('假 AI 整理') && !S.doc.chapters[1].md);
    await bookOverview();
    ok('书：章节没全部整理完也可以先写全书总览', S.doc.overview.includes('假 AI 写的总览'));
    await window.openPath(keepPath);
    ok('回到原来的视频', await until(() => S.path === keepPath && S.mode === 'media'));
    const olHtml = md(['1. 甲 [05:53]', '', '2. 乙', '', '3. 丙'].join('\n')), olStart = md(['3. 丙', '4. 丁'].join('\n'));
    ok('排版：编号列表每条之间空一行，也是同一个列表，编号 1、2、3（以前全是 1.）', (olHtml.match(/<ol/g) || []).length === 1 && (olHtml.match(/<li>/g) || []).length === 3
      && olStart.includes('<ol start="3">'), [olHtml, olStart]);
    // 朗读（tts.js）：切句、跳过时间、播放条（用系统声音，不联网）
    $$('.ai-tabs .tab')[0].click();
    const ttsBox = document.createElement('div');
    ttsBox.innerHTML = md('- 先看结构 [01:42]-[02:23]，再看位置。第二句 12:30 也是时间！');
    document.body.append(ttsBox);
    const ttsText = TTS.segments(ttsBox).map(x => x.text);
    ttsBox.remove();
    ok('朗读：按句子切；中括号里的时间、两个时间中间的横杠都不读', ttsText.length === 2 && !/[-\d]/.test(ttsText.join('')) && ttsText[0].startsWith('先看结构'), ttsText);
    if ((S.doc.summary || '').trim()) {
      savePrefs({ tts_engine: 'system', tts_rate: 2 });
      $('#btnTts').click();
      ok('朗读：点「朗读」出现播放条，正在读的句子高亮', await until(() => TTS.active() && document.querySelector('.tts-bar')
        && (!window.CSS.highlights || CSS.highlights.has('tts-speaking'))), TTS._state());
      document.querySelector('.tts-bar [data-t=more]').click();
      ok('朗读：点「更多」菜单真的弹出来（以前一弹出就被关掉）', !document.querySelector('#ctxMenu').hidden && !!document.querySelector('#ctxMenu [data-from="here"]'));
      document.querySelector('.tts-bar [data-t=rate]').click();
      ok('朗读：点倍速菜单真的弹出来', !document.querySelector('#ctxMenu').hidden && !!document.querySelector('#ctxMenu [data-rate="1.5"]'));
      document.querySelector('#ctxMenu [data-rate="1.5"]').click();
      ok('朗读：可以调语速，会记住', S.settings.tts_rate === 1.5 && document.querySelector('.tts-bar [data-t=rate]').textContent === '1.5×');
      const segs2 = TTS.segments(document.querySelector('#summaryBox')), rg = document.createRange();
      rg.setStart(segs2[1].a[0], segs2[1].a[1]); rg.setEnd(segs2[1].b[0], segs2[1].b[1]);
      const bx = rg.getClientRects()[0];
      document.querySelector('#summaryBox').dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX: bx.left + 3, clientY: bx.top + bx.height / 2 }));
      ok('朗读：双击第二句，从第二句开始读', TTS._state().i === 1 && TTS._state().state === 'playing', TTS._state());
      document.querySelector('.tts-bar [data-t=play]').click();
      ok('朗读：暂停', TTS._state().state === 'paused');
      document.querySelector('.tts-bar [data-t=close]').click();
      ok('朗读：关闭后播放条消失', !TTS.active() && !document.querySelector('.tts-bar'));
      savePrefs({ tts_engine: 'edge', tts_rate: 1 });
    }
    {
      const box = $('#summaryBox'), oldSummary = S.doc.summary, oldScroll = box.scrollTop, oldEngine = S.settings.tts_engine, oldDock = S.settings.ai_dock;
      S.settings.ai_dock = 'side'; applyLayout();
      S.doc.summary = Array.from({ length: 80 }, (_, i) => `- 跟随测试第 ${i + 1} 条内容。`).join('\n');
      renderSummary(); box.style.scrollBehavior = 'auto'; box.scrollTop = 0; await wait(50);
      S.settings.tts_engine = 'system';
      TTS.start('start');
      const active = TTS.active(), boxRect = box.getBoundingClientRect();
      const range = seg => {
        const r = document.createRange();
        r.setStart(seg.a[0], seg.a[1]); r.setEnd(seg.b[0], seg.b[1]);
        return r;
      };
      const lastVisible = active.segs.findLastIndex(seg => range(seg).getBoundingClientRect().bottom <= boxRect.bottom);
      const speakAt = lastVisible - 2, target = range(active.segs[speakAt - 2]);
      TTS.toggle(); active.i = speakAt; TTS.toggle();
      await until(async () => {
        const top = target.getBoundingClientRect().top;
        if (Math.abs(top - boxRect.top - 4) > 5) { await wait(80); return false; }
        await wait(120);
        return Math.abs(target.getBoundingClientRect().top - top) < 1;
      }, 4000);
      const aligned = Math.abs(target.getBoundingClientRect().top - boxRect.top - 4) <= 5
        && range(active.segs[speakAt]).getBoundingClientRect().top >= boxRect.top
        && range(active.segs[speakAt]).getBoundingClientRect().bottom <= boxRect.bottom;
      ok('课程重点朗读：下方不足三句时滚动，让当前句回到屏幕顶部第三句', speakAt >= 3 && lastVisible >= 6 && aligned,
        { speakAt, lastVisible, targetTop: target.getBoundingClientRect().top, boxTop: boxRect.top, scrollTop: box.scrollTop });
      TTS.stop(true); S.settings.tts_engine = oldEngine; S.settings.ai_dock = oldDock; applyLayout();
      S.doc.summary = oldSummary; renderSummary(); box.style.scrollBehavior = ''; box.scrollTop = oldScroll;
    }
    {
      const box = $('#summaryBox'), oldSummary = S.doc.summary, oldEngine = S.settings.tts_engine;
      const rows = Array.from({ length: 30 }, (_, i) => `- 编辑后继续朗读测试第 ${i + 1} 条内容。`);
      S.settings.tts_engine = 'system'; S.doc.summary = rows.join('\n'); renderSummary();
      TTS.start(12);
      const active = TTS.active(), readingText = active.segs[active.i].text;
      toggleSummaryEdit(true);
      const pausedDuringFullEdit = active.state === 'paused';
      toggleSummaryEdit(false);
      ok('课程重点：打开整段编辑再保存，朗读从原句继续',
        pausedDuringFullEdit && TTS.active() === active && active.state === 'playing'
        && active.segs[active.i].text === readingText && active.segs[active.i].a[0].isConnected, TTS._state());
      openSumEditor(box.querySelectorAll('li')[12], false);
      const pausedDuringEdit = active.state === 'paused';
      box.querySelector('.sum-edit [data-se="save"]').click();
      const stillReading = () => TTS.active() === active && active.state === 'playing'
        && active.segs[active.i].text === readingText && active.segs[active.i].a[0].isConnected;
      ok('课程重点：打开当前行编辑框再保存，朗读从原句继续', pausedDuringEdit && stillReading(), TTS._state());
      openSumEditor(box.querySelectorAll('li')[2], false);
      const edit = box.querySelector('.sum-edit textarea');
      edit.value += '（已修改）';
      box.querySelector('.sum-edit [data-se="save"]').click();
      ok('课程重点：改动一行并保存，正在读的句子和播放状态保留', stillReading(), TTS._state());
      const deleteText = active.segs[active.i].text, nextText = active.segs[active.i + 1].text;
      const deleteAt = S.doc.summary.split('\n').findIndex(line => line.includes(deleteText));
      if (deleteAt >= 0) sumDelete(deleteAt, deleteAt, 'item');
      ok('课程重点：删除正在读的一行后，自动接着读下一行', TTS.active() === active
        && deleteAt >= 0 && active.state === 'playing' && active.pendingNext && active.segs[active.i].text === nextText,
        { state: TTS._state(), deleteAt, nextText, reading: active.segs[active.i] && active.segs[active.i].text,
          summaryLines: S.doc.summary.split('\n').length, freshCount: TTS.segments(box).length,
          rootIsSummary: active.root === box, pane: active.src.pane });
      TTS.stop(true); S.settings.tts_engine = oldEngine;
      S.doc.summary = oldSummary; renderSummary();
    }

    // 老师工作台（mentor.js）：导入测试老师 → 提问（假 AI）→ 出处变成可点的标签 → 收藏 → 点出处跳回课程
    const coursePath = S.path;
    document.querySelector('#libTabs [data-view="mentor"]').click();
    ok('老师工作台：切到「老师」，显示对话区、隐藏媒体库和课程', S.view === 'mentor' && !document.querySelector('#mentorMain').hidden
      && document.querySelector('#libBody').hidden && !document.querySelector('#mentorList').hidden && document.querySelector('#stageMain').hidden);
    const added = await api('mentor_add', { folder: base + 'kb\\04、外部知识转化库\\测试老师' });
    await loadMentors();
    await openMentor(added.mentor.id);
    ok('导入老师：列表里有他，找到了课程的视频，开场介绍列出课程和示例问题', added.mentor.sources[0].found
      && document.querySelector('#mentorList').textContent.includes('测试老师') && document.querySelectorAll('#mentorMsgs [data-eg]').length === 4
      && document.querySelector('#mentorMsgs').textContent.includes('演示课'), added.mentor.sources);
    await checkAreaText('[data-area-text="mentor"]', 'mentor', '#mentorMsgs .mentor-intro p');
    await checkAreaText('.lib-search.mentor-only [data-area-text]', 'teacher_list', '#mentorList .mt-teacher');
    ok('老师开场说明不算老师回答，不会被朗读', TTS.segments(document.querySelector('#mentorMsgs')).length === 0);
    const ans = document.createElement('div');
    ans.innerHTML = answerHTML('先算风险［S01 00:02］，见［S01-01］；还有［S09 00:01］。\n\n> 【AI 推测：测试老师可能的看法，不是课程内容】这里是推测。');
    markLabels(ans);
    ok('回答里的出处变成可点的标签，观点库和课程里没有的标红，「AI 推测」单独一个框',
      ans.querySelectorAll('a.cite:not(.bad)').length === 2 && ans.querySelectorAll('a.cite.bad').length === 1
      && ans.querySelector('a.cite').dataset.t === '2' && !!ans.querySelector('.ai-guess') && !ans.querySelector('a.tslink'), ans.innerHTML);
    document.querySelector('#mentorMsgs [data-eg]').click();
    ok('点示例问题就提问；回答写完存进对话记录，列表里出现这个对话（标题是问题）', await until(() => !M.job && M.chat && M.chat.messages.length === 2
      && M.chat.messages[1].role === 'assistant' && ((document.querySelector('#mentorList .mt-chat.active') || {}).textContent || '').includes('交易系统包括哪些方面'), 20000),
      [String(M.chat), M.chat && M.chat.messages.length, M.seq, M.cur && M.cur.mentor.id, M.job, toasts().slice(-3), (document.querySelector('#mentorList') || {}).textContent]);
    {
      const box = $('#mentorMsgs'), oldEngine = S.settings.tts_engine;
      const progressKey = 'tts-progress', savedProgress = localStorage.getItem(progressKey);
      const progressMap = JSON.parse(savedProgress || '{}');
      delete progressMap['|mentor:' + M.chat.id];
      localStorage.setItem(progressKey, JSON.stringify(progressMap));
      box.innerHTML = '<div class="msg assistant"><div class="bubble md">第一句朗读测试。第二句朗读测试。</div></div>';
      S.settings.tts_engine = 'system';
      const mentorSegs = TTS.segments(box);
      $('#mentorTts').click();
      const started = await until(() => TTS.active() && TTS.active().root === box && TTS._state().i === 0
        && $('#mentorTts').classList.contains('primary'));
      const rg = document.createRange(), second = mentorSegs[1];
      rg.setStart(second.a[0], second.a[1]); rg.setEnd(second.b[0], second.b[1]);
      const rect = rg.getClientRects()[0];
      const x = rect.left + rect.width * 0.7, y = rect.top + rect.height / 2;
      const caret = document.caretRangeFromPoint(x, y);
      const hit = caret && mentorSegs.findIndex(seg => {
        const range = document.createRange();
        range.setStart(seg.a[0], seg.a[1]); range.setEnd(seg.b[0], seg.b[1]);
        try { return range.comparePoint(caret.startContainer, caret.startOffset) === 0; } catch (_) { return false; }
      });
      box.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX: x, clientY: y }));
      ok('老师回答朗读：双击其他句跳到该句继续读，按钮显示播放状态',
        started && hit === 1 && TTS._state().i === 1 && TTS._state().state === 'playing' && $('#mentorTts').classList.contains('primary'),
        { started, hit, texts: mentorSegs.map(x => x.text), rect: [rect.left, rect.top, rect.width, rect.height], state: TTS._state() });
      renderMentorMsgs();
      ok('老师对话内容重绘时会停止旧内容朗读，避免继续读已替换的句子', !TTS.active() && box.innerHTML !== '');
      S.settings.tts_engine = oldEngine;
      if (savedProgress == null) localStorage.removeItem(progressKey); else localStorage.setItem(progressKey, savedProgress);
    }
    document.querySelector('#mentorMsgs [data-save="1"]').click();
    ok('收藏到 Obsidian：按钮变成「已收藏」', await until(() => M.chat.messages[1].saved && document.querySelector('#mentorMsgs [data-save="1"]').disabled));
    const cite = document.createElement('a');
    cite.className = 'cite'; cite.dataset.sid = 'S01'; cite.dataset.t = '2';
    document.querySelector('#mentorMsgs .msg.assistant .bubble').append(cite);
    cite.click();
    ok('点出处：切回课程，打开那节课', await until(() => S.view === 'course' && S.path && S.path.toLowerCase().endsWith('演示视频.mp4') && !document.querySelector('#stageMain').hidden, 10000), [S.view, S.path]);
    document.querySelector('#libTabs [data-view="mentor"]').click();
    ok('再切回「老师」：刚才的对话还在', await until(() => S.view === 'mentor' && document.querySelectorAll('#mentorMsgs .msg').length === 2));
    await api('mentor_remove', { id: added.mentor.id });

    // 老师蒸馏（后台 distill.py，假 AI）：从媒体库的课新建老师 → 后台蒸馏 → 三份文件写进 Obsidian → 能对话 → 一键收藏整个对话
    await api('settings', { settings: { obsidian: { vault: base + 'kb' } } });
    document.querySelector('#mentorAdd').click();
    ok('加老师按钮：弹出「从媒体库蒸馏 / 导入」两个选项（不会一点就关掉）', !document.querySelector('#ctxMenu').hidden
      && !!document.querySelector('#ctxMenu [data-a=distill]') && !!document.querySelector('#ctxMenu [data-a=import]'));
    document.querySelector('#ctxMenu [data-a=distill]').click();
    ok('蒸馏窗口：列出媒体库文件夹里的课', await until(() => document.querySelector('#dlgDistill').open && document.querySelectorAll('#dsList input').length > 0));
    await checkAreaText('#dlgDistill [data-area-text]', 'distill', '#dlgDistill .ds-name');
    ok('蒸馏窗口调文字不会提交或关闭窗口', document.querySelector('#dlgDistill').open);
    document.querySelector('#dsName').value = '蒸馏测试老师';
    document.querySelector('#dsName').dispatchEvent(new Event('input'));
    ok('蒸馏窗口：显示结果写到 Obsidian 的哪个文件夹', await until(() => document.querySelector('#dsTarget').textContent.includes('04、外部知识转化库\\01、老师分身蒸馏资料\\蒸馏测试老师')),
      document.querySelector('#dsTarget').textContent);
    const dBoxes = [...document.querySelectorAll('#dsList input')];
    const dDemo = dBoxes.find(b => b.dataset.path.toLowerCase().endsWith('演示视频.mp4'));
    ok('蒸馏窗口：有字幕的课默认勾上，书和文档不列出来', dDemo && dDemo.checked && !dDemo.disabled && !dBoxes.some(b => /\.(pdf|md)$/i.test(b.dataset.path)),
      dBoxes.map(b => b.dataset.path));
    dBoxes.forEach(b => { if (!b.disabled) b.checked = b === dDemo; });
    document.querySelector('#dsOk').click();
    ok('开始蒸馏：后台做完后提示「蒸馏好了」', await until(() => toasts().some(t => t.includes('「蒸馏测试老师」蒸馏好了')), 30000), toasts().slice(-3));
    const dm = M.list.find(x => x.name === '蒸馏测试老师') || {};
    ok('蒸馏完：左栏没有「未蒸馏完」，打开就能对话（开场列出课程和示例问题）', await until(() => M.cur && M.cur.mentor.id === dm.id
      && !document.querySelector('#mentorInput').disabled && document.querySelectorAll('#mentorMsgs [data-eg]').length === 4
      && !document.querySelector('#mentorList').textContent.includes('未蒸馏完') && document.querySelector('#mentorDistill').hidden, 10000),
      [M.cur && M.cur.files, document.querySelector('#mentorList').textContent]);
    const dFiles = M.cur.files;
    ok('蒸馏完：三份文件写进「04、外部知识转化库/蒸馏测试老师」', ['atoms', 'distill', 'persona'].every(k => (dFiles[k] || '').includes('蒸馏测试老师')), dFiles);
    document.querySelector('#mentorMsgs [data-eg]').click();
    await until(() => !M.job && M.chat && M.chat.messages.length === 2, 20000);
    await mentorAsk('第二个问题');
    ok('提了两个问题，「收藏整个对话」能点', M.chat.messages.length === 4 && !document.querySelector('#mentorSaveAll').disabled
      && document.querySelector('#mentorMsgs [data-save="1"]').textContent.includes('☆ 收藏'));
    document.querySelector('#mentorSaveAll').click();
    ok('一键收藏整个对话：两条回答都收藏，按钮变成「★ 已收藏」，「收藏整个对话」变灰', await until(() => M.chat.messages.filter(x => x.role === 'assistant').every(x => x.saved)
      && document.querySelector('#mentorSaveAll').disabled && document.querySelector('#mentorMsgs [data-save="3"]').textContent.includes('★ 已收藏')),
      toasts().slice(-2));
    const dFav = await api('mentor_favorites', { id: dm.id });
    ok('对话精选：有了，能在 Obsidian 里打开', dFav.exists && dFav.uri.startsWith('obsidian://open?') && !document.querySelector('#mentorFav').disabled, dFav);
    // 圆桌讨论、主题蒸馏、提示词（round.js，假 AI）。软件的 R 被这个脚本里的 R（结果列表）挡住了，用间接 eval 取全局的
    const RT = (0, eval)('R');
    const t2 = await api('mentor_add', { folder: base + 'kb\\04、外部知识转化库\\测试老师' });
    await loadMentors();
    ok('左栏老师下面有「圆桌讨论」「主题蒸馏」两组', !!document.querySelector('#mentorList .mt-section[data-new=round]') && !!document.querySelector('#mentorList .mt-section[data-new=topic]'));
    document.querySelector('#mentorList .mt-section[data-new=round]').click();
    ok('新建圆桌：列出蒸馏好的老师，默认都勾上', await until(() => document.querySelector('#dlgMulti').open && document.querySelectorAll('#mlList input:checked').length === 2
      && document.querySelector('.topic-only').hidden));
    document.querySelector('#mlOk').click();
    ok('开始讨论：顶上显示两位老师和圆桌的按钮，和一位老师对话的按钮藏起来', await until(() => RT.mode === 'round' && RT.round
      && document.querySelector('#mentorChatTitle').textContent.includes('测试老师') && !document.querySelector('#roundTools').hidden && document.querySelector('#mentorSaveAll').hidden));
    await roundAsk('风险怎么定？');
    ok('圆桌提问：两位老师各自回答，再 AI 总结', RT.round.messages.map(x => x.role).join() === 'user,teacher,teacher,summary'
      && document.querySelectorAll('#mentorMsgs .rt-teacher').length === 2 && !!document.querySelector('#mentorMsgs .rt-summary') && !RT.job, RT.round.messages.map(x => x.role));
    const cdiv = document.createElement('div');
    cdiv.innerHTML = answerHTML('见［测试老师 S01-01］和［蒸馏测试老师 S01-01］，还有［别人 S01-01］。', { names: roundNames() });
    ok('总结里带老师名的出处：认得出是哪位老师的，认不出的标红', cdiv.querySelectorAll('a.cite:not(.bad)').length === 2 && cdiv.querySelectorAll('a.cite.bad').length === 1
      && cdiv.querySelector('a.cite').dataset.mid === t2.mentor.id && cdiv.textContent.includes('别人 S01-01'), cdiv.innerHTML);
    await roundAction('round_reply');
    ok('让老师们互相回应：多了两段回应和新的总结', RT.round.messages.filter(x => x.round === 2).length === 2 && document.querySelectorAll('#mentorMsgs .rt-teacher').length === 4
      && RT.round.messages[RT.round.messages.length - 1].role === 'summary');
    {
      const oldEngine = S.settings.tts_engine;
      S.settings.tts_engine = 'system';
      $('#mentorTts').click();
      const roundId = RT.round.id, progress = JSON.parse(localStorage.getItem('tts-progress') || '{}');
      ok('圆桌朗读使用独立的进度，不和老师对话串在一起',
        await until(() => TTS.active() && TTS.active().root === $('#mentorMsgs'))
        && Object.keys(progress).some(k => k.endsWith('|round:' + roundId)));
      TTS.stop(); S.settings.tts_engine = oldEngine;
    }
    document.querySelector('#rtSave').click();
    ok('收藏菜单列出六个主题文件夹', await until(() => document.querySelectorAll('#ctxMenu [data-f]').length === 6));
    document.querySelector('#ctxMenu [data-f]').click();
    ok('收藏到 Obsidian：记下文件，按钮变成「更新」', await until(() => RT.round.saved && document.querySelector('#rtSave').textContent.includes('更新')));
    document.querySelector('#mentorList .mt-section[data-new=topic]').click();
    await until(() => document.querySelector('#dlgMulti').open);
    document.querySelector('#mlTopic').value = '风险';
    document.querySelector('#mlOk').click();
    ok('主题蒸馏：后台做完，软件里显示结果，左栏有这一条', await until(() => RT.mode === 'topic' && RT.topic && RT.topic.text && !!document.querySelector('#mentorMsgs .mentor-doc')
      && !Object.keys(RT.tjobs).length && !!document.querySelector('#mentorList .tp-item'), 30000), [RT.mode, RT.topic && RT.topic.topic, toasts().slice(-2)]);
    ok('主题蒸馏的页面：不能对话，有「在 Obsidian 里打开」', document.querySelector('#mentorInput').disabled && !document.querySelector('#topicTools').hidden && !document.querySelector('#tpOpen').disabled);
    document.querySelector('#mentorPrompts').click();
    ok('提示词：显示 11 种，第一种是逐节提取观点库', await until(() => document.querySelector('#dlgPrompts').open && document.querySelectorAll('#prList details').length === 11
      && document.querySelector('#prList pre').textContent.includes('观点库')));
    document.querySelector('#prList details').open = true;
    await checkAreaText('#dlgPrompts [data-area-text]', 'prompts', '#prList pre');
    document.querySelector('#dlgPrompts').close();
    document.querySelector('#mentorList .mt-teacher').click();
    ok('点老师：回到和一位老师对话，圆桌的按钮藏起来', await until(() => !RT.mode && document.querySelector('#roundTools').hidden && document.querySelector('#topicTools').hidden
      && !document.querySelector('#mentorSaveAll').hidden));
    for (const r of RT.rounds) await api('round_delete', { cid: r.id });
    for (const t of RT.topics) await api('topic_delete', { id: t.id });
    await api('mentor_remove', { id: t2.mentor.id });

    await api('mentor_remove', { id: dm.id });
    await api('settings', { settings: { obsidian: { vault: '' } } });
    document.querySelector('#libTabs [data-view="course"]').click();
    if (coursePath && S.path !== coursePath) await window.openPath(coursePath);

    // 媒体库树形显示、展开收起、拖动排序、改名、新格式（test-media\ui-lib：1、第一讲\{2、乙,1、甲}.avi、资料\补充.epub、预告.avi）
    const libBase = base.replace(/ui\\$/, 'ui-lib\\');
    const rl = await api('library_add_folder', { path: libBase });
    await loadLibrary(rl.groups);
    const top = S.lib.find(n => n.path.toLowerCase() === libBase.replace(/\\$/, '').toLowerCase());
    ok('媒体库按实际层级显示：带序号的在前，子文件夹里也按序号', top && top.children.map(c => c.name).join('|') === '1、第一讲|资料|预告'
      && top.children[0].children.map(c => c.name).join('|') === '1、甲|2、乙', top && top.children.map(c => c.name));
    const headOf = name => [...document.querySelectorAll('#libBody [data-folder]')].find(h => h.querySelector('.lib-gname').textContent === name);
    ok('「课程」里不显示只有书的文件夹', !headOf('资料') && !!headOf('1、第一讲'));
    switchView('book');
    ok('子文件夹显示成可以展开的一层，往里缩进（「书籍」里只显示有书的文件夹）', !!headOf('资料') && getComputedStyle(headOf('资料')).getPropertyValue('--depth').trim() === '1'
      && !headOf('1、第一讲') && !document.querySelector('#libBody [data-fname="预告.avi"]'));
    headOf('资料').click();
    ok('点文件夹收起，记住', headOf('资料').parentElement.classList.contains('collapsed') && libNode(top.path + '\\资料').collapsed);
    headOf('资料').click();
    switchView('course');
    const sib = () => siblings0(top.path).map(el => el.dataset.fname || el.dataset.drag.split('\\').pop());
    const elOf = name => siblings0(top.path).find(el => (el.dataset.fname || '') === name);
    let list = [elOf('预告.avi'), elOf('1、第一讲')];
    await libReorder({ el: elOf('预告.avi'), path: elOf('预告.avi').dataset.drag, parent: top.path }, list);
    ok('拖动没序号的：放到哪里就排在哪里；这一层看不见的书（「资料」）不丢', await until(() => sib().join('|') === '预告.avi|1、第一讲')
      && libNode(top.path).children.some(c => c.name === '资料'), [sib(), libNode(top.path).children.map(c => c.name)]);
    const inner = top.path + '\\1、第一讲';
    const elsIn = () => siblings0(inner);
    list = elsIn().slice().reverse();
    await withModal(null, () => libReorder({ el: list[0], path: list[0].dataset.drag, parent: inner }, list));  // 提示改名时不改
    ok('拖动带序号的打乱序号：提示改名，不改名就不动', toasts().some(t => t.includes('按序号排列')) && elsIn().map(el => el.dataset.fname).join('|') === '1、甲.avi|2、乙.avi');
    const renameOk = (await withModal('预告（改过名）', () => renameNode(libNode(top.path + '\\预告.avi')))).res;
    ok('改名：电脑上的文件和媒体库一起改', renameOk && !!libNode(top.path + '\\预告（改过名）.avi')
      && !libNode(top.path + '\\预告.avi'));
    const isShut = name => headOf(name).parentElement.classList.contains('collapsed');
    const topName = top.name;
    switchView('book');
    headOf('资料').click();  // 先收起，再打开里面的书
    switchView('course');
    await window.openPath(top.path + '\\资料\\补充.epub');
    ok('打开电子书（EPUB）：分出章节，显示类型；左上角自动切到「书籍」', await until(() => S.mode === 'book' && (S.doc.chapters || []).length === 2) && $('#bkInfo').textContent.includes('电子书（EPUB）')
      && S.view === 'book' && document.querySelector('#libTabs .lib-tab.active').dataset.view === 'book', $('#bkInfo').textContent);
    ok('打开的课所在的文件夹自动展开', !isShut('资料') && !libNode(top.path + '\\资料').collapsed);
    headOf('资料').click();
    ok('正在看的课所在的文件夹也能收起', isShut('资料'));
    headOf(topName).click();
    ok('正在看的课所在的最上层文件夹也能收起', isShut(topName));
    headOf(topName).click(); headOf('资料').click();
    ok('再点又展开', !isShut(topName) && !isShut('资料'));
    await window.openPath(keepPath);
    ok('打开视频：左上角自动切回「课程」', S.view === 'course');
    await loadLibrary((await api('library_remove', { kind: 'folder', path: top.path })).groups);

    // 设置窗口
    openSettings('codex');
    ok('设置：「关于与数据」在最上面（2026-11-02）', document.querySelector('#settingsNav button').dataset.sec === 'about');
    ok('设置：最上面是「关于」标题，下面是「关于与数据」', document.querySelector('#settingsNav').firstElementChild.textContent === '关于' && document.querySelector('#settingsNav').firstElementChild.nextElementSibling.dataset.sec === 'about');
    // 检查更新（2026-11-02）：有新版本时显示版本号、「去下载页」、更新说明（界面自测里后台返回假的 99.0.0，不联网）
    ok('关于与数据：有「检查更新」和「打开软件时自动检查」', $('#btnCheckUpdate') && $('[data-k="update_auto"]') && $('[data-k="update_auto"]').checked);
    $('#btnCheckUpdate').click();
    ok('检查更新：有新版本时显示版本号、「去下载页」和更新说明', await until(() => $('#updateInfo').textContent.includes('有新版本 99.0.0'))
      && !$('#btnGoDownload').hidden && !$('#updateNotes').hidden && $('#updateNotesBody').textContent.includes('测试用的更新说明'), $('#updateInfo').textContent);
    // 软件内更新（2026-11-03）：「下载并更新」→ 显示下载进度、能停 → 问一句再换（界面自测里假装下载、假装换好，不退出）
    ok('软件内更新：有新版本时显示「下载并更新」', !$('#btnUpdateNow').hidden && $('#btnUpdateNow').title);
    {
      $('#btnUpdateNow').click();
      const sawProgress = await until(() => /正在下载新版本 .* MB/.test($('#updateInfo').textContent) && !$('#btnUpdateStop').hidden, 4000);
      const asked = (await answerModal(true, 6000)) || '';
      const done = await until(() => $('#updateInfo').textContent.includes('假装换好了'), 8000);
      ok('软件内更新：下载时显示进度和「停止」，下载好后先问一句再换', sawProgress && done && asked.includes('先保存、退出') && $('#btnUpdateStop').hidden, [$('#updateInfo').textContent, asked]);
      $('#btnUpdateNow').hidden = false;
      $('#btnUpdateNow').click();
      await until(() => !$('#btnUpdateStop').hidden, 3000);
      $('#btnUpdateStop').click();
      ok('软件内更新：点「停止」停下下载', await until(() => $('#updateInfo').textContent.includes('已停止下载'), 5000) && !$('#btnUpdateNow').hidden, $('#updateInfo').textContent);
    }
    ok('设置：ChatGPT 账号登录',document.querySelector('#codexBox').textContent.includes('用 ChatGPT 账号登录'));
    ok('设置：ChatGPT 官方登录在上面（推荐），旧登录方式在下面（备用）', document.querySelector('#chatgptBox').textContent.includes('用 ChatGPT 账号登录')
      && document.querySelector('#chatgptBox').compareDocumentPosition(document.querySelector('#codexBox')) & Node.DOCUMENT_POSITION_FOLLOWING
      && !!document.querySelector('[data-k="providers.chatgpt.chat_model"]') && !!document.querySelector('[data-test="chatgpt"]'));
    showSection('asr');
    ok('设置：中文识别可以选本机识别（默认 Qwen3-ASR 支持热词）', [...document.querySelectorAll('[data-k="asr_zh"] option')].some(o => o.value === 'local' && o.textContent.includes('Qwen3-ASR')));
    ok('设置：显示 Qwen3-ASR / SenseVoice / Parakeet 三种本机识别模型卡片', await until(() => {
      const txt = document.querySelector('#localAsrBox').textContent;
      return txt.includes('Qwen3-ASR 0.6B') && txt.includes('SenseVoice') && txt.includes('Parakeet') && /现在下载|已就绪/.test(txt);
    }), document.querySelector('#localAsrBox').textContent);
    const localTestBtn = document.querySelector('[data-local-test="qwen3_asr"]') || document.querySelector('[data-local-test="sensevoice"]');
    if (localTestBtn) {  // run_ui_test.py 借到了这台电脑上现成的模型：真识别一次（打包版能确认运行库没问题）
      const mid = localTestBtn.dataset.localTest;
      localTestBtn.click();
      const msgSelector = `#localAsrMsg_${mid}`;
      ok(`设置：「测试本机识别（${mid}）」真识别一段测试音，能用`, await until(() => /能用|✗/.test(document.querySelector(msgSelector).textContent), 60000)
        && document.querySelector(msgSelector).textContent.includes('能用'), document.querySelector(msgSelector).textContent);
    }
    showSection('teachers');
    ok('设置：老师列表', document.querySelectorAll('#teacherList button').length === 2);
    document.querySelectorAll('#teacherList button')[0].click();
    const tEdit = teacherById(editingTeacher), tOld = tEdit.name;
    document.querySelector('#tName').value = tOld + '改名';
    ok('改了名称还没点「保存这位老师」：认得出有改动', teacherFormDirty());
    await saveSettings(false);
    ok('点「保存设置」时把改名一起保存，顶栏下拉框跟着变', teacherById(tEdit.id).name === tOld + '改名'
       && [...document.querySelectorAll('#teacherSelect option')].some(o => o.textContent.includes(tOld + '改名')) && !teacherFormDirty());
    document.querySelector('#tName').value = tOld; await saveTeacher();
    ok('设置：可以关联术语表文件；没有「笔记里的称呼」（笔记不写老师）', document.querySelector('#tFile').textContent === '没有关联' && !!document.querySelector('#tFilePick') && !document.querySelector('#tDisplay'));
    ok('设置：没关联文件时不显示「查看术语」「在 Obsidian 里打开」', document.querySelector('#tFileActions').hidden);
    const tvPath = base + 'kb\\04、外部知识转化库\\测试老师\\01、观点库（逐节提取）.md';
    await setTermsFile(tvPath);
    ok('设置：关联了文件就能「查看术语和重复检查」「在 Obsidian 里打开」，提示里说有没有重复', !document.querySelector('#tFileActions').hidden
      && /重复/.test(document.querySelector('#tFileHint').textContent), document.querySelector('#tFileHint').textContent);
    await viewTermsFile(tvPath);
    ok('查看术语：列出重复检查、术语、识别错误参考、直接替换', document.querySelector('#dlgTermsView').open && document.querySelectorAll('#tvBody details').length === 4
      && document.querySelector('#tvBody').textContent.includes('没有重复'));
    document.querySelector('#dlgTermsView').close();
    await setTermsFile('');
    showSection('doubao');
    ok('设置：豆包只列四种模型，可以选「自动」或只用一种；没有对象存储', document.querySelectorAll('#doubaoOrder li').length === 4
       && document.querySelector('#doubaoOrder li').textContent.includes('流式识别 2.0') && !document.querySelector('#doubaoModel')
       && document.querySelectorAll('input[name=dbPick]').length === 5 && document.querySelector('input[name=dbPick][value=""]').checked
       && !document.querySelector('[data-k="providers.doubao.tos_ak"]'));
    document.querySelector('input[name=dbPick][value=std1]').checked = true;
    ok('设置：选「只用录音文件识别 1.0 标准版」会保存', collectSettings().providers.doubao.pick === 'std1', collectSettings().providers.doubao);
    document.querySelector('input[name=dbPick][value=""]').checked = true;
    document.querySelector('#dbAdd').click();
    const dbRow = document.querySelector('#dbMore .db-acct:last-child');
    dbRow.querySelector('.db-name').value = '小号'; dbRow.querySelector('.db-key').value = 'ui-test-key-98765';
    await saveSettings(false);
    const dbMk = S.settings.providers.doubao.more_keys;
    renderDoubaoAccounts();
    ok('设置：可以添加别的豆包账号，保存后密钥只显示后四位', dbMk.length === 1 && dbMk[0].name === '小号' && dbMk[0].key === '••••8765'
       && document.querySelector('#dbMore .db-key').placeholder.includes('••••8765') && document.querySelector('#dbMore .db-key').value === '', dbMk);
    const acctRadio = document.querySelector(`input[name=dbAcct][value="${dbMk[0].id}"]`);
    if (dbAccts().length > 1) {
      acctRadio.checked = true;
      ok('设置：有几个豆包账号时可以选「只用小号」', document.querySelector('input[name=dbAcct][value=""]')
        && collectSettings().providers.doubao.pick_account === dbMk[0].id);
      document.querySelector('input[name=dbAcct][value=""]').checked = true;
    } else {
      ok('设置：只有一个豆包账号时不用选账号', dbAccts()[0].name === '小号' && !document.querySelector('input[name=dbAcct]'));
    }
    fillDbPickers(document.querySelector('#trDbModel'), document.querySelector('#trDbAcct'));
    ok('生成字幕对话框：可以临时选这次用哪个账号', [...document.querySelectorAll('#trDbAcct option')].some(o => o.textContent.includes('小号'))
      && document.querySelector('#trDbAcct').value === 'auto');
    await api('settings', { settings: { providers: { doubao: { spent: { [dbMk[0].id + '|stream2']: '2026-10-14' } } } } });
    await refreshSettingsOnly(); renderDoubaoAccounts();
    ok('设置：列出哪个账号的哪种模型额度用完了', document.querySelector('#dbSpent').textContent.includes('小号 · 流式识别 2.0：2026-10-14 用完'),
       document.querySelector('#dbSpent').textContent);
    document.querySelector('[data-db-revive]').click();
    ok('点「重新启用」去掉用完的记录', await until(() => !Object.keys(S.settings.providers.doubao.spent || {}).length && !document.querySelector('[data-db-revive]')));
    document.querySelector('#dbMore [data-db-del]').click();
    await saveSettings(false);
    ok('设置：删掉豆包账号', !S.settings.providers.doubao.more_keys.length);
    showSection('obsidian');
    ok('设置：笔记文件名格式', document.querySelector('[data-k="obsidian.name_pattern"]').value === '{title}');
    showSection('tasks');
    // 每项 AI 工作（2026-11-10）：一行一项，选服务、模型、思考强度
    const atRows = [...document.querySelectorAll('#aiTaskTable .ai-task[data-task]')];
    ok('设置：每项 AI 工作 10 行（2026-11-11 去掉了「看图」），每行能选 8 个服务、模型、思考强度', atRows.length === 10 && !document.querySelector('#aiTaskTable [data-task="vision"]') && atRows[0].querySelectorAll('.at-prov option').length === 8
      && !!atRows[0].querySelector('.at-model') && atRows[0].querySelectorAll('.at-effort option').length === 7, atRows.length);
    const rowOf = id => document.querySelector(`#aiTaskTable .ai-task[data-task="${id}"]`);
    ok('设置：没单独设的沿用原来的大类（校对用 DeepSeek，课程重点用对话那一项）', rowOf('correct').querySelector('.at-prov').value === 'deepseek'
      && rowOf('summary').querySelector('.at-prov').value === S.settings.chat);
    ok('设置：DeepSeek 不能设思考强度（灰掉）', rowOf('correct').querySelector('.at-effort').disabled);
    const rCor = rowOf('correct');
    rCor.querySelector('.at-prov').value = 'openai'; rCor.querySelector('.at-prov').dispatchEvent(new Event('change'));
    rCor.querySelector('.at-model').value = 'gpt-test-mini';
    rCor.querySelector('.at-effort').value = 'low';
    ok('设置：换成能设思考强度的服务后可以选', !rCor.querySelector('.at-effort').disabled);
    await saveSettings(false);
    ok('设置：保存后这项工作用选的服务、模型、思考强度，别的工作不变', taskAi('correct').provider === 'openai' && taskAi('correct').model === 'gpt-test-mini'
      && taskAi('correct').effort === 'low' && taskAi('summary').provider === S.settings.chat && S.settings.correct === 'openai', [taskAi('correct'), taskAi('summary')]);
    renderAiTasks();
    ok('设置：重新打开时带出来', rowOf('correct').querySelector('.at-model').value === 'gpt-test-mini' && rowOf('correct').querySelector('.at-effort').value === 'low');
    await api('settings', { settings: { correct: 'deepseek', ai_tasks: Object.fromEntries(S.aiTasks.map(t => [t.id, { provider: '', model: '', effort: '' }])) } });
    await refreshSettingsOnly(); renderAiTasks();
    ok('设置：还原', taskAi('correct').provider === 'deepseek' && !taskAi('correct').effort);
    showSection('template');
    showSection('about');
    ok('设置：导入导出和存放位置', !!document.querySelector('#btnExportSettings') && await until(() => document.querySelector('#aboutRoot').textContent.length > 3));
    ok('设置：课程重点模板', document.querySelector('#summaryTemplate').value.includes('不要套用固定栏目'));
    ok('关于：开源地址已改名', document.querySelector('#aboutHome').textContent.includes('mengren-learning'));
    ok('关于：点 × 时收到右下角，默认打开，可以关掉', document.querySelector('[data-k="close_to_tray"]').checked === true);
    document.querySelector('#dlgSettings').close();

    // 识别中途豆包额度用完或没开通、换了账号 / 模型从头识别：已经显示的半截字幕清掉
    const segs0 = S.doc.segments, live0 = liveView();
    live0.onItems([{ kind: 'cue', start: 0, end: 1, text: '半截一' }, { kind: 'cue', start: 1, end: 2, text: '半截二' }]);
    live0.onItems([{ kind: 'reset' }, { kind: 'cue', start: 0, end: 1, text: '重新识别' }]);
    ok('识别中途换了账号或模型：先清掉已经显示的半截字幕', S.doc.segments.length === 1 && S.doc.segments[0].text === '重新识别'
       && document.querySelectorAll('#cues .cue').length === 1, S.doc.segments.length);
    S.doc.segments = segs0; renderCues();

    // 使用说明
    document.querySelector('#btnHelpTop').click();
    ok('顶栏的帮助按钮打开使用说明', document.querySelector('#dlgHelp').open && !document.querySelector('#helpBody section[data-h="start"]').hidden);
    document.querySelector('#helpNav [data-h="book"]').click();
    ok('使用说明可以切换章节', !document.querySelector('#helpBody section[data-h="book"]').hidden && document.querySelector('#helpBody section[data-h="start"]').hidden
      && document.querySelectorAll('#helpNav [data-h]').length >= 17);
    const helpText = k => document.querySelector(`#helpBody section[data-h="${k}"]`).textContent;
    ok('使用说明按版块讲到：媒体库的标记、字幕的存疑和绿色下划线、课程重点的查漏和引用比例', ['未整理完', '重点待更新', '待更新剪藏', '整理中'].every(w => helpText('library').includes(w))
      && ['存疑', '绿色下划线'].every(w => helpText('area-subs').includes(w)) && ['查漏补缺', '字幕被引用'].every(w => helpText('area-sum').includes(w)));
    document.querySelector('#helpClose').click();
    ok('关闭使用说明', !document.querySelector('#dlgHelp').open);

    // 书籍和文档
    await flushSave();
    await window.openPath(base + '测试书籍.pdf');
    ok('打开 PDF 进入书籍界面', await until(() => S.mode === 'book' && !document.querySelector('#bookMain').hidden && document.querySelector('#stageMain').hidden && document.body.classList.contains('mode-book')));
    ok('左边显示 PDF 原文', document.querySelector('#bookPdf').src.startsWith('file:') && !document.querySelector('#bookPdf').hidden);
    ok('普通的电子版 PDF 不显示「识别文字（OCR）」（只有扫描书才有）', document.querySelector('#bkOcr').hidden);
    ok('视频相关按钮在书籍界面隐藏', getComputedStyle(document.querySelector('#btnTranscribe')).display === 'none');
    ok('列出章节和全书总览', document.querySelectorAll('#bkChapters .ch-row').length === 3 && document.querySelector('#bkChapters').textContent.includes('00、全书总览'));
    ok('认出「书上第 1 页是 PDF 第 3 页」', document.querySelector('#bkFirst').value === '3' && document.querySelector('#bkTitle').value === '测试书籍');
    document.querySelector('#bkChapters .ch-row[data-ch="0"] span').click();
    ok('点章节：选中并跳到这一章的第一页', S.bookSel.i === 0 && document.querySelector('#bookPdf').src.endsWith('#page=3'));
    S.doc.chapters[0].md = '## 一、本章主题\n\n讲趋势。（P2）（PDF 第 5 页）';
    renderBook();
    ok('整理稿里的页码可以点', document.querySelectorAll('#bkView .pglink').length === 2);
    // 原书图示在软件里直接显示（2026-10-30，以前要剪藏到 Obsidian 才变成图）
    const mdKeep = S.doc.chapters[0].md;
    S.doc.chapters[0].md = mdKeep + '\n\n![[原书图示 第4页 图1-1 三段结构 @0.1,0.3,0.9,0.6]]\n*原书图示｜图 1-1 三段结构（P2）*';
    renderBook();
    ok('整理笔记里的原书图示显示成图片，图的说明不朗读', await until(() => (document.querySelector('#bkView .book-fig img') || {}).src)
      && !TTS.segments(document.querySelector('#bkView')).some(x => x.text.includes('第 4 页')), document.querySelector('#bkView').innerHTML.slice(-300));
    S.doc.chapters[0].md = mdKeep; renderBook();
    document.querySelector('#bkView .pglink[data-p]').click();
    ok('点 P2 跳到 PDF 第 4 页', document.querySelector('#bookPdf').src.endsWith('#page=4'));
    // 书籍朗读（2026-10-29）：和课程重点一样，页码不读；换一章朗读停下
    const bkSegs = TTS.segments(document.querySelector('#bkView')).map(x => x.text);
    await checkAreaText('[data-area-text="book"]', 'book_note', '#bkView');
    await checkAreaText('[data-area-text="book_source"]', 'book_source', '#bkSrcText');
    await checkAreaText('[data-area-text="book_toc"]', 'book_toc', '#bkChapters input[data-f="title"]');
    await checkAreaText('.lib-search.course-only [data-area-text]', 'book_library', '#libBody .lib-name');
    setNoteMode(true);
    await checkAreaText('[data-area-text="book"]', 'book_chat', '#bkChatBox');
    setNoteMode(false);
    ok('朗读：英文句子自动换英文声音，中文句子夹英文词还是中文声音', TTS.isEnglish('Research is a craft.') && !TTS.isEnglish('研究是一门 craft。'));
    ok('书籍朗读：按句子切，页码（P2、PDF 第 5 页）不读', bkSegs.join('|').includes('讲趋势') && !/P2|PDF|第 5 页/.test(bkSegs.join('')), bkSegs);
    savePrefs({ tts_engine: 'system', tts_rate: 2 });
    ok('书籍朗读：有内容时朗读按钮可以点', !document.querySelector('#bkTts').disabled);
    document.querySelector('#bkTts').click();
    ok('书籍朗读：点「朗读」读这一章，播放条出现在这一章上面', await until(() => TTS.active() && TTS.active().root === document.querySelector('#bkView')
      && document.querySelector('.chapter-view .tts-bar')), TTS._state());
    document.querySelector('#bkChapters .ch-row[data-ch="1"] span').click();
    ok('书籍朗读：换一章，朗读停下；没整理的章朗读按钮是灰的', !TTS.active() && !document.querySelector('.tts-bar') && document.querySelector('#bkTts').disabled);
    savePrefs({ tts_engine: 'edge', tts_rate: 1 });
    // 整理时每做好一章，界面马上显示（bookLive）；分章这期间改过的不动
    const c1 = S.doc.chapters[1];
    bookLive([{ kind: 'chapter', i: 1, title: c1.title, start: c1.start, end: c1.end, md: '## 一、本章主题\n\n边整理边显示。', note: '提炼：12 字' },
              { kind: 'chapter', i: 0, title: '别的章名', start: 1, end: 2, md: '不该写进来' }]);
    ok('整理时每做好一章，列表马上标「已整理」、正在看的这一章马上显示', S.doc.chapters[1].md.includes('边整理边显示')
      && document.querySelector('#bkChapters .ch-row[data-ch="1"] .ch-state.ok') && document.querySelector('#bkView').textContent.includes('边整理边显示')
      && !document.querySelector('#bkTts').disabled && S.doc.chapters[0].md.includes('讲趋势'));
    // 这本书正被后台 / 命令行整理时点「整理全部」：整个任务没开始就停了，要说清楚原因（2026-10-29 以前显示「整理好了 undefined 章」）
    const busyOut = stepResult({ status: 'done', task: { status: 'failed', message: '失败', error: { error_code: 'busy', message: '这节课正在被另一个任务整理（测试，15:08 开始）' },
      stages: [{ name: 'organize', status: 'pending' }] } }, 'organize');
    ok('正被别的任务整理时：说清楚原因，不显示「undefined 章」', busyOut === null && toasts().some(t => t.includes('正在被另一个任务整理') && t.includes('等那边整理完'))
      && !toasts().some(t => t.includes('undefined')), toasts());
    S.doc.chapters[1].md = ''; renderBook();
    document.querySelector('#bkChapters .ch-row[data-ch="0"] span').click();
    // 三列（2026-10-29 用户要求）：原书、目录、整理笔记，各有标题和边框，能单独隐藏；放大；拖宽度；记在本机
    const colName = k => document.querySelector(`#bookMain [data-col="${k}"] .bk-col-name`).textContent;
    const box = sel => document.querySelector(sel).getBoundingClientRect();
    ok('书：三列，标题是「原书」「目录」「整理笔记」，目录栏写着共几章、整理了几章', colName('src') === '原书' && colName('toc') === '目录' && colName('note') === '整理笔记'
      && document.querySelector('#bkTocCount').textContent.includes('共 2 章 · 已整理 1'), document.querySelector('#bkTocCount').textContent);
    const nb0 = box('#bookNote');
    ok('书：三列从左到右排开，章节竖着排在目录这一列里', box('#bookLeft').right <= box('#bookToc').left + 1 && box('#bookToc').right <= nb0.left + 1
      && [...document.querySelectorAll('#bkChapters .ch-row')].every(r => r.getBoundingClientRect().right <= box('#bookToc').right + 1), [box('#bookLeft'), box('#bookToc'), nb0]);
    document.querySelector('#bookLeft [data-hide="src"]').click();
    ok('书：隐藏原书，缩成一条竖条，笔记变宽，记在本机', document.querySelector('#bookLeft').classList.contains('collapsed') && box('#bookLeft').width < 40
      && box('#bookNote').width > nb0.width + 100 && JSON.parse(localStorage.getItem('book-layout')).hide.src === true);
    document.querySelector('#bookLeft .bk-rail').click();
    ok('书：点竖条，原书恢复', !document.querySelector('#bookLeft').classList.contains('collapsed') && box('#bookLeft').width > 200);
    document.querySelector('#bkZoom').click();
    ok('书：放大，原书和目录收起，笔记占满', document.querySelector('#bookLeft').classList.contains('collapsed') && document.querySelector('#bookToc').classList.contains('collapsed')
      && document.querySelector('#bkZoom').textContent === '还原' && box('#bookNote').width > nb0.width + 300);
    document.querySelector('#bkZoom').click();
    ok('书：还原', !document.querySelector('#bookLeft').classList.contains('collapsed') && !document.querySelector('#bookToc').classList.contains('collapsed') && document.querySelector('#bkZoom').textContent === '放大');
    const sp2 = document.querySelector('#bookSplit2'), tl = box('#bookToc').left;
    sp2.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: tl + 300, pointerId: 1 }));
    sp2.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: tl + 230, pointerId: 1 }));
    sp2.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: tl + 230, pointerId: 1 }));
    ok('书：拖分隔线调目录宽度，记住', box('#bookToc').width < 290 && Math.abs(JSON.parse(localStorage.getItem('book-layout')).toc - box('#bookToc').width) < 3, box('#bookToc'));
    bookLayout.toc = 300; bookLayout.src = 0; applyBookLayout(); saveBookLayout();
    // 和原书目录一致（2026-10-29）：按部分分组显示；重新分章时起止页没变的保留整理好的内容
    const kn = keepNotes([{ title: 'a', start: 1, end: 2, md: '甲' }, { title: 'b', start: 3, end: 9, md: '乙' }],
      [{ title: 'a', start: 1, end: 2, part: 'P1' }, { title: 'b2', start: 3, end: 5, part: 'P1' }, { title: 'c', start: 6, end: 9 }]);
    ok('重新分章：起止页没变的保留整理好的内容，变了的、新的要重新整理', kn.kept === 1 && kn.chapters[0].md === '甲' && kn.chapters[0].part === 'P1'
      && !kn.chapters[1].md && !kn.chapters[2].md, kn);
    const saveChs = S.doc.chapters.map(c => ({ ...c }));
    S.doc.chapters.forEach(c => { c.part = '第一部分 测试'; }); renderBook();
    ok('目录按原书的部分分组：部分标题下面缩进列出各篇', document.querySelectorAll('#bkChapters .ch-part').length === 1
      && document.querySelector('#bkChapters .ch-part').textContent === '第一部分 测试' && document.querySelectorAll('#bkChapters .ch-row.in-part').length === S.doc.chapters.length);
    S.doc.chapters = saveChs; renderBook();
    // 原书：朗读原文（换成这一章的文字版，正在读的句子高亮，页码不读；关掉朗读换回 PDF）；也可以手动切文字版
    savePrefs({ tts_engine: 'system', tts_rate: 2 });
    document.querySelector('#bkSrcTts').click();
    ok('原书：点「朗读原文」，换成这一章的文字版开始读，播放条在原书这一列', await until(() => TTS.active() && TTS.active().root === document.querySelector('#bkSrcText')
      && document.querySelector('#bookPdf').hidden && !document.querySelector('#bkSrcText').hidden && document.querySelector('#bkSrcText .bpage') && document.querySelector('#bookLeft .tts-bar')), TTS._state());
    const ref1 = document.querySelector('#bkSrcText .bref').textContent;
    ok('原书：页码不读', ref1 && !TTS.segments(document.querySelector('#bkSrcText')).some(x => x.text.includes(ref1)), ref1);
    ok('原书：朗读原文时，整理笔记的朗读按钮不亮', !document.querySelector('#bkTts').classList.contains('primary'));
    document.querySelector('#bookLeft .tts-bar [data-t=close]').click();
    ok('原书：关掉朗读，换回 PDF', !TTS.active() && !document.querySelector('#bookPdf').hidden && document.querySelector('#bkSrcText').hidden);
    document.querySelector('#bkSrcMode [data-m=read]').click();
    ok('原书：可以手动切到文字版', await until(() => !document.querySelector('#bkSrcText').hidden && document.querySelector('#bkSrcText .bpage'))
      && document.querySelector('#bkSrcMode [data-m=read]').classList.contains('on') && document.querySelector('#bookPdf').hidden);
    document.querySelector('#bkSrcMode [data-m=orig]').click();
    ok('原书：切回 PDF', !document.querySelector('#bookPdf').hidden && document.querySelector('#bkSrcText').hidden);
    savePrefs({ tts_engine: 'edge', tts_rate: 1 });
    const ti = document.querySelector('#bkChapters .ch-row[data-ch="0"] input[data-f="title"]');
    ti.value = '第一章 改过的名字'; ti.dispatchEvent(new Event('change', { bubbles: true }));
    ok('可以改章名', S.doc.chapters[0].title === '第一章 改过的名字');
    const fp = document.querySelector('#bkFirst'); fp.value = '4'; fp.dispatchEvent(new Event('change'));
    ok('可以改页码对应关系', S.doc.shift === 3 && document.querySelector('#bkShiftHint').textContent.includes('PDF 第 4 页 = P1'));
    ok('有整理好的章节时可以剪藏', !document.querySelector('#btnClip').disabled && !document.querySelector('#bkOverview').disabled);
    await flushSave();
    const reb = await api('open', { path: base + '测试书籍.pdf' });
    ok('书籍整理结果保存到磁盘', reb.doc.chapters[0].title === '第一章 改过的名字' && reb.doc.shift === 3 && reb.doc.chapters[0].md.includes('讲趋势'));
    // 书的 AI 对话（2026-10-29）：「笔记 / AI 对话」二选一；问这一章、问整本书各是一段对话；问答由后台存；回答里的页码能点
    document.querySelector('#bkChapters .ch-row[data-ch="0"] span').click();
    document.querySelector('#bkNoteMode [data-m="chat"]').click();
    ok('书的 AI 对话：切到「AI 对话」，默认问这一章', !document.querySelector('#bkChat').hidden && document.querySelector('#bkView').hidden
      && document.querySelector('#bkChatScope [data-s="chapter"]').classList.contains('on') && document.querySelector('#bkChatHint').textContent.includes('原文全文')
      && getComputedStyle(document.querySelector('#bkEdit')).display === 'none');
    const chKey = `ch:${S.doc.chapters[0].start}-${S.doc.chapters[0].end}`;
    document.querySelector('#bkChips [data-q]').click();
    ok('书的 AI 对话：点常用问题，回答显示出来', await until(() => !S.chatAbort && ((S.doc.book_chat || {})[chKey] || []).length === 2, 15000)
      && document.querySelector('#bkChatBox .msg.assistant').textContent.includes('假 AI'), S.doc.book_chat);
    ok('书的 AI 对话：问答由后台存进书的整理结果', (((await api('doc', { path: S.path })).doc.book_chat || {})[chKey] || []).length === 2);
    document.querySelector('#bookPdf').src = S.viewer;
    document.querySelector('#bkChatBox .msg.assistant .pglink').click();
    ok('书的 AI 对话：点回答里的页码，原书跳到那一页', document.querySelector('#bookPdf').src.endsWith('#page=5'), document.querySelector('#bookPdf').src);
    document.querySelector('#bkChatScope [data-s="book"]').click();
    ok('书的 AI 对话：切到问整本书，是另一段对话', document.querySelector('#bkChatHint').textContent.includes('全部章节') && !!document.querySelector('#bkChatBox .ai-empty'));
    document.querySelector('#bkNoteMode [data-m="note"]').click();
    ok('书的 AI 对话：切回笔记', document.querySelector('#bkChat').hidden && !document.querySelector('#bkView').hidden);
    bkChatScope = 'chapter';
    await api('book_chat_clear', { path: S.path, key: chKey });
    await syncBookFromDisk();
    await window.openPath(base + '演示视频.mp4');
    ok('再打开视频回到视频界面', await until(() => S.mode === 'media' && !document.querySelector('#stageMain').hidden && document.querySelector('#bookMain').hidden && v.readyState >= 1 && !S.resumePending));

    // 播放进度续播
    v.currentTime = 21.3;
    await until(() => Math.abs(v.currentTime - 21.3) < 0.5 && v.readyState >= 2, 3000);
    await wait(40);
    await flushSave();
    document.querySelector('#optLoop').click();
    ok('打开单句循环开关时显示提示', document.querySelector('#optLoop').checked && !document.querySelector('#loopHint').hidden);
    await window.openPath(base + '旧格式.avi');
    ok('换一节课时自动关掉单句循环', !document.querySelector('#optLoop').checked && S.loopIdx === null && document.querySelector('#loopHint').hidden);
    ok('avi 自动转换后可播放', await until(() => v.readyState >= 1 && v.duration > 19, 60000));
    ok('打开 avi 时自动用文件夹没有绑定的老师（空）', S.doc.teacher === '');
    await window.openPath(base + '演示视频.mp4');
    ok('再次打开从上次进度继续', await until(() => Math.abs(v.currentTime - 21.3) < 0.6, 5000), v.currentTime);

    // 文件夹菜单「这里的课不写课程重点」（2026-10-28，灵修类逐字稿课程直接蒸馏）
    const nsTop = S.lib.find(n => n.type === 'folder' && insideDir(S.path, n.path));
    ok('打开的课在媒体库文件夹里，刚打开时照常写课程重点', !!nsTop && S.noSummary === false, S.path);
    folderMenu(nsTop.path, 20, 20);
    ok('文件夹菜单有「这里的课不写课程重点」', !!document.querySelector('#ctxMenu [data-a=nosum]') && !document.querySelector('#ctxMenu [data-a=nosum]').textContent.includes('✓'));
    document.querySelector('#ctxMenu [data-a=nosum]').click();
    ok('设了不写课程重点：文件夹名旁边标「不写重点」，正开着的课跟着知道', await until(() => S.noSummary === true && (libNode(nsTop.path) || {}).no_summary)
      && document.querySelector(`.lib-ghead[data-folder="${CSS.escape(nsTop.path)}"]`).textContent.includes('不写重点'));
    openPipeline();
    ok('设了不写课程重点：一键整理默认不勾「生成课程重点」，旁边写明原因', !document.querySelector('#plSummary').checked
      && document.querySelector('#plSummaryText').textContent.includes('设了不写'));
    document.querySelector('#dlgPipeline').close();
    ok('重新打开这节课：后台也说是不写课程重点', (await api('open', { path: S.path })).no_summary === true);
    folderMenu(nsTop.path, 20, 20);
    ok('菜单里显示已经打开（✓）', document.querySelector('#ctxMenu [data-a=nosum]').textContent.includes('✓'));
    document.querySelector('#ctxMenu [data-a=nosum]').click();
    ok('再点一次改回要写', await until(() => S.noSummary === false && !(libNode(nsTop.path) || {}).no_summary));
    // 文件夹「生成字幕用」（2026-11-10 用户：默认本机识别，峰级这种术语多的文件夹设成豆包）
    folderMenu(nsTop.path, 20, 20);
    const asrSel = document.querySelector('#ctxMenu [data-a=asr]');
    ok('文件夹菜单有「生成字幕用」：沿用 / 本机识别 / 豆包', !!asrSel && asrSel.options.length === 3 && asrSel.value === '');
    asrSel.value = 'doubao'; asrSel.dispatchEvent(new Event('change'));
    ok('设成豆包：文件夹名旁边标「豆包」，正开着的课跟着知道', await until(() => S.folderAsr === 'doubao' && (libNode(nsTop.path) || {}).asr === 'doubao')
      && document.querySelector(`.lib-ghead[data-folder="${CSS.escape(nsTop.path)}"]`).textContent.includes('豆包'));
    openTranscribe();
    const zhRadio = document.querySelector('#dlgTranscribe input[name=lang][value=zh]');
    zhRadio.checked = true; zhRadio.dispatchEvent(new Event('change'));  // 文件夹设置只管中文课（测试视频可能标成了英文）
    ok('生成字幕对话框：中文课默认按文件夹用豆包，也能临时选本机识别', document.querySelector('#trProvider').value === 'doubao'
      && [...document.querySelectorAll('#trProvider option')].some(o => o.value === 'local'), [document.querySelector('#trProvider').value, S.doc.lang]);
    document.querySelector('#trProvider').value = 'local'; document.querySelector('#trProvider').dispatchEvent(new Event('change'));
    ok('选本机识别：提示不花钱、要 AI 校对，不显示豆包的模型和账号', document.querySelector('#trProviderHint').textContent.includes('不花钱')
      && document.querySelector('#trDbField').hidden);
    document.querySelector('#dlgTranscribe').close();
    openPipeline();
    const plZh = document.querySelector('input[name=plLang][value=zh]');
    plZh.checked = true; plZh.dispatchEvent(new Event('change'));
    ok('一键整理：中文课生成字幕默认也按文件夹用豆包', document.querySelector('#plProvider').value === 'doubao', document.querySelector('#plProvider').value);
    document.querySelector('#dlgPipeline').close();
    ok('重新打开这节课：后台也说这个文件夹用豆包', (await api('open', { path: S.path })).folder_asr === 'doubao');
    folderMenu(nsTop.path, 20, 20);
    document.querySelector('#ctxMenu [data-a=asr]').value = '';
    document.querySelector('#ctxMenu [data-a=asr]').dispatchEvent(new Event('change'));
    ok('改回沿用：按设置里的默认', await until(() => S.folderAsr === '' && !(libNode(nsTop.path) || {}).asr));
    // 整个文件夹排进后台整理（2026-10-28）
    folderMenu(nsTop.path, 20, 20);
    document.querySelector('#ctxMenu [data-a=bgall]').click();
    ok('文件夹菜单「整个文件夹排进后台整理…」：弹出规则对话框，写明里面有几节课，默认步骤勾上', await until(() => document.querySelector('#dlgFolderBg').open)
      && /有 \d+ 节音视频/.test(document.querySelector('#fbInfo').textContent) && document.querySelector('#fbAsr').checked
      && document.querySelector('#fbSummary').checked && document.querySelector('#fbTeacher').options.length > 1, document.querySelector('#fbInfo').textContent);
    ok('文件夹排队对话框没有找插图、复核的勾选', !document.querySelector('#fbFrames'));
    ['fbSummary', 'fbTranslate'].forEach(id => { document.getElementById(id).checked = false; });
    // 真的排队会整理后面测试要用的课：截下发给后台的请求（后台排队在 test_agent.py 里测）
    const realApi = window.api;
    let sent = null;
    window.api = async (name, body) => name === 'bg_add_folder' ? (sent = body, { added: 0, done: 2, busy: 0, books: 1, errors: 0, items: S.bg }) : realApi(name, body);
    document.querySelector('#dlgFolderBg').close('ok');
    ok('开始排队：按勾选的步骤、语言、老师、豆包模型交给后台，提示结果', await until(() => sent && toasts().some(t => t.includes('没有要整理的课')), 10000)
      && JSON.stringify(sent.steps) === '["transcribe","correct","terms"]' && sent.path === nsTop.path && sent.lang && 'teacher' in sent && 'doubao_model' in sent,
      [sent, toasts()]);
    window.api = realApi;
    await api('library_set', { path: nsTop.path, rule: { steps: ['translate'], lang: 'zh', doubao_model: '', doubao_account: '' }, no_summary: true });
    folderMenu(nsTop.path, 20, 20);
    document.querySelector('#ctxMenu [data-a=bgall]').click();
    ok('再打开：带出上次定的规则', await until(() => document.querySelector('#dlgFolderBg').open) && document.querySelector('#fbInfo').textContent.includes('上次定的规则')
      && document.querySelector('#fbTranslate').checked && !document.querySelector('#fbAsr').checked && !document.querySelector('#fbSummary').checked);
    document.querySelector('#dlgFolderBg').close();
    await api('library_set', { path: nsTop.path, rule: null, no_summary: false });
    await loadLibrary();
    ok('还原文件夹设置', !(libNode(nsTop.path) || {}).no_summary && !(await api('folder_rule', { path: nsTop.path })).rule);
    const bgSaved2 = S.bg;
    S.bg = Array.from({ length: 30 }, (_, i) => ({ id: 'q' + i, path: `D:\\课\\${i}.mp4`, title: '课' + i, status: i ? 'waiting' : 'running', progress: 0 }));
    bgMenu(20, 20);
    ok('后台整理列表：几百节排着时只列前 10 节，有「全部停下」', document.querySelectorAll('#ctxMenu [data-bg-open]').length === 10
      && !!document.querySelector('#ctxMenu [data-bg-all]') && document.querySelector('#ctxMenu').textContent.includes('还排着 30 节'));
    closeMenus(); S.bg = bgSaved2;

    // 剪藏
    await api('settings', { settings: { obsidian: { vault: base, folder: 'clip-test', teacher_subfolder: true } } });
    const okClip = await doClip();
    ok('剪藏到老师子文件夹', okClip && S.doc.clip.path.includes('clip-test\\测试老师\\'), S.doc.clip);
    const libTag = () => (document.querySelector('#libBody .lib-item.active .lib-meta') || {}).textContent || '';
    ok('剪藏后媒体库显示「已剪藏」', await until(() => libTag().includes('已剪藏') && !libTag().includes('待更新')), libTag());
    S.doc.summary = (S.doc.summary || '') + '\n- 剪藏后又加的一条 [00:01]'; markDirty(); await save();
    ok('剪藏后又改了课程重点：显示「待更新剪藏」', await until(() => libTag().includes('待更新剪藏')), libTag());
    ok('字幕标签写明是几句', /字幕 \d+ 句/.test(libTag()), libTag());
    await doClip();
    ok('重新剪藏后恢复「已剪藏」', await until(() => libTag().includes('已剪藏') && !libTag().includes('待更新')), libTag());
    ok('剪藏记下笔记文件的指纹（用来判断 Obsidian 里改过没有）', !!S.doc.clip.file_hash, S.doc.clip);
    {  // 剪藏途中切到了别的课（2026-11-10 出过：记录记到了新开的课上）：记录写回剪藏的那节课，新开的课不沾
      const realApi2 = window.api, keepPath = S.path, keepDoc = S.doc, other = { segments: [], title: '别的课' };
      let got = null;
      window.api = async (n, b) => {
        const r = await realApi2(n, b);
        if (n === 'clip') { got = r; S.path = keepPath + '.别的课.mp4'; S.doc = other; }
        return r;
      };
      try { await doClip(); } finally { window.api = realApi2; S.path = keepPath; S.doc = keepDoc; }
      await reloadDoc();
      ok('剪藏途中切了课：记录写回剪藏的那节课，新开的课不沾', !other.clip && !!got && S.doc.clip.time === got.time, [other.clip, S.doc.clip, got && got.time]);
    }

    await api('teacher_delete', { id: tr.teacher.id });

    // 里程碑 1 前端回归：Markdown 行内代码保护、BOOK_FILE_RE .azw、快捷键隔离、防串课
    {
      const h1 = md('行内代码 `01:23` 不变，普通时间 [02:34] 变链接');
      ok('md()：行内代码里的时间戳不被破坏成 tslink', h1.includes('<code>01:23</code>') && !h1.includes('<code><a') && h1.includes('class="tslink"'), h1);
      const h2 = bookMd('行内 `P12` 不变，正文 P34 变页码链接');
      ok('bookMd()：行内代码里的 P12 不被破坏成 pglink', h2.includes('<code>P12</code>') && h2.includes('data-p="34"'), h2);
      ok('BOOK_FILE_RE 识别 .azw 和 .azw3', BOOK_FILE_RE.test('book.azw') && BOOK_FILE_RE.test('book.azw3'));

      // 快捷键隔离：弹窗打开时不触发全局播放切换；书籍模式下 Ctrl+ArrowDown 不抛错
      const v = $('#video');
      const dlg = $('#dlgHelp');
      dlg.showModal();
      const wasPaused = v.paused;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
      ok('全局快捷键：弹窗打开时不穿透触发视频播放/暂停', v.paused === wasPaused);
      dlg.close();

      const oldMode = S.mode, oldSegs = S.doc.segments;
      S.mode = 'book';
      let keyErr = null;
      try {
        S.doc.segments = undefined;
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', ctrlKey: true, bubbles: true }));
      } catch (err) { keyErr = err; }
      S.mode = oldMode; S.doc.segments = oldSegs;
      ok('全局快捷键：书籍模式按 Ctrl+ArrowDown 不抛 TypeError', !keyErr, keyErr);

      // 防串课：openSumEditor 延迟 blur 期间切课不写脏新课
      const sumKeepPath = S.path, sumKeepDoc = S.doc;
      const otherDoc = { title: '别的课', segments: [], summary: '## 原封不动' };
      const firstBlock = $('#summaryBox [data-l]');
      if (firstBlock) {
        openSumEditor(firstBlock);
        const ta = $('#summaryBox textarea');
        if (ta) {
          ta.value = '绝不能写进别的课的内容';
          S.path = sumKeepPath + '.other.mp4';
          S.doc = otherDoc;
          ta.dispatchEvent(new Event('blur'));
          await sleep(180);
        }
      }
      S.path = sumKeepPath; S.doc = sumKeepDoc; renderSummary(true);
      ok('openSumEditor：blur 延迟期间切课绝不写脏新课 summary', otherDoc.summary === '## 原封不动', otherDoc.summary);

      // 复审回归：runJob detach 后（如 startCorrect 切课完成）不污染新课 S.undo、S.chatAbort 且不强刷新课
      const origApiDet = window.api, detKeepPath = S.path, detKeepDoc = S.doc, detKeepUndo = S.undo.slice();
      const fakeNewAbort = { isChat: true, abort() {} };
      let fakeJobStep = 0;
      window.api = async (n, b) => {
        if (n === 'steps') return { job: 'fake-det-job' };
        if (n === 'job' && b.id === 'fake-det-job') {
          fakeJobStep++;
          if (fakeJobStep === 1) return { job: { id: 'fake-det-job', status: 'running', progress: 0.2, total: 0, items: [] } };
          return { job: { id: 'fake-det-job', status: 'done', progress: 1, total: 0, items: [], result: { task: { status: 'completed', stages: [{ name: 'correct', status: 'completed', result: { fixed: 0, doubts: 0 } }] } } } };
        }
        return origApiDet(n, b);
      };
      const detP = startCorrect(true);
      await until(() => S.job === 'fake-det-job');
      // 模拟切到另一节课 B，且课 B 有自己的撤销栈与 S.chatAbort
      const lessonB = { title: '课B', segments: [{ start: 0, end: 1, text: '课B原文', tr: '' }], summary: '课B重点' };
      S.path = detKeepPath + '.lessonB.mp4';
      S.doc = lessonB;
      S.undo = [{ segs: [{ start: 0, end: 1, text: '课B快照', tr: '' }] }];
      S.chatAbort = fakeNewAbort;
      S.job = null;
      const detRet = await detP;
      const undoIntact = S.undo.length === 1 && S.undo[0].segs[0].text === '课B快照';
      const abortIntact = S.chatAbort === fakeNewAbort;
      window.api = origApiDet; S.path = detKeepPath; S.doc = detKeepDoc; S.undo = detKeepUndo; S.chatAbort = null; S.detached.delete('fake-det-job');
      ok('runJob detach：后台完成后不抹掉新课 S.undo 栈、不误清 S.chatAbort', detRet === false && undoIntact && abortIntact, { detRet, undoIntact, abortIntact });
    }

    // 里程碑 3 前端回归：Gemini 方案 A + Combobox + 虚拟滚动 + 查找替换 + Undo/Redo + Ctrl+K + __mrEmit + 双Canvas + 零原生弹窗
    {
      // 1. 设置页：Gemini 一键套用方案 A、持久化、思考强度解锁、可搜索模型 Combobox
      openSettings('tasks');
      await until(() => document.querySelectorAll('#aiTaskTable .ai-task[data-task]').length === 10);
      const savedSnap = JSON.parse(JSON.stringify(S.settings.ai_tasks || {}));
      const { msg: planMsg } = await withModal(true, () => $('#btnApplyGeminiPlanA').click());
      const rows = [...document.querySelectorAll('#aiTaskTable .ai-task[data-task]')];
      const expectedPlanA = {
        correct: ['gemini', 'gemini-4-hydrogen', 'low'],
        translate: ['gemini', 'gemini-3.8-flash', 'low'],
        summary: ['gemini', 'gemini-4-carbon', 'high'],
        review: ['gemini', 'gemini-4-carbon', 'high'],
        terms: ['gemini', 'gemini-4-hydrogen', 'medium'],
        chat: ['gemini', 'gemini-4-neon', 'high'],
        book: ['gemini', 'gemini-4-carbon', 'high'],
        book_chat: ['gemini', 'gemini-4-neon', 'high'],
        mentor: ['gemini', 'gemini-4-neon', 'high'],
        distill: ['gemini', 'gemini-4-carbon', 'high'],
      };
      const formOk = planMsg !== null && Object.entries(expectedPlanA).every(([tid, [p, m, e]]) => {
        const row = rows.find(r => r.dataset.task === tid);
        return row?.querySelector('.at-prov')?.value === p
          && row?.querySelector('.at-model')?.value === m
          && row?.querySelector('.at-effort')?.value === e;
      });
      const carbonRow = rows.find(r => r.dataset.task === 'summary');
      const carbonEffortEnabled = !carbonRow?.querySelector('.at-effort')?.disabled;
      const neonRow = rows.find(r => r.dataset.task === 'chat');
      const carbonXHighHint = !!carbonRow?.querySelector('.at-effort option[value="xhigh"]')?.textContent?.includes('自动按高');
      const neonXHighClean = !neonRow?.querySelector('.at-effort option[value="xhigh"]')?.textContent?.includes('自动按高');
      await saveSettings(false);
      await until(() => !$('#dlgSettings').open, 4000);
      const reloadedSettings = await api('settings', {});
      const persistedOk = Object.entries(expectedPlanA).every(([tid, [p, m, e]]) => {
        const t = reloadedSettings.settings?.ai_tasks?.[tid];
        return t?.provider === p && t?.model === m && t?.effort === e;
      });
      ok('Gemini 方案 A：一键套用全部 10 项配置并保存持久化，思考强度按模型正确解锁', formOk && carbonEffortEnabled && carbonXHighHint && neonXHighClean && persistedOk, { formOk, carbonEffortEnabled, carbonXHighHint, neonXHighClean, persistedOk });

      // Combobox + Top Layer Toast + #tImport + #accentCustom
      openSettings('gemini');
      await until(() => $('#dlgSettings').open);
      const hasTImport = typeof $('#tImport')?.onclick === 'function';
      const hasAccentCustom = !!$('#accentCustom');
      const gemInput = document.querySelector('#dlgSettings [data-k="providers.gemini.chat_model"]');
      const prevGemVal = gemInput.value;
      gemInput.value = 'gemini-4-carbon';
      gemInput.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await wait(40);
      const pop = document.querySelector('.cb-dropdown');
      const allOptsCount = pop ? pop.querySelectorAll('.cb-opt').length : 0;
      gemInput.value = 'neon';
      gemInput.dispatchEvent(new Event('input', { bubbles: true }));
      await wait(40);
      const pop2 = document.querySelector('.cb-dropdown');
      const filteredOpts = pop2 ? [...pop2.querySelectorAll('.cb-opt .cb-id')].map(el => el.textContent) : [];
      // 滚屏自动关闭 Combobox
      const setBody = $('#settingsBody');
      setBody?.dispatchEvent(new Event('scroll', { bubbles: false }));
      await wait(30);
      const closedOnScroll = !document.querySelector('.cb-dropdown');
      // 按 Tab 自动关闭 Combobox
      gemInput.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await wait(30);
      gemInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
      await wait(30);
      const closedOnTab = !document.querySelector('.cb-dropdown');
      // 模态框内弹出 Toast 可见且不被 <dialog> 遮挡，且 #tImport 写入内容、#accentCustom 更新 CSS 变量
      const origCheckUpdApi = window.api;
      window.api = async (n, b) => n === 'pick_text' ? { name: '导入测试.txt', text: '导入术语内容' } : origCheckUpdApi(n, b);
      $('#tImport').click();
      const tImported = await until(() => $('#tNotes').value === '导入术语内容', 2000);
      await until(() => ($('#toasts')?.querySelectorAll('.toast').length || 0) > 0, 2000);
      window.api = origCheckUpdApi;
      const toastRect = $('#toasts')?.querySelector('.toast')?.getBoundingClientRect();
      const toastTopLayerOk = !!toastRect && toastRect.width > 0 && toastRect.height > 0
        && ($('#toasts').matches(':popover-open') || $('#dlgSettings').contains($('#toasts')));
      const accentInp = $('#accentCustom');
      const prevAccent = accentInp?.value || S.settings.accent;
      let accentCssOk = false;
      if (accentInp) {
        accentInp.value = '#12ab34';
        accentInp.dispatchEvent(new Event('input', { bubbles: true }));
        accentCssOk = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toLowerCase() === '#12ab34';
        accentInp.value = prevAccent;
      }
      gemInput.value = 'my-custom-gemini-4-test';
      gemInput.dispatchEvent(new Event('input', { bubbles: true }));
      gemInput.dispatchEvent(new Event('change', { bubbles: true }));
      const customKept = gemInput.value === 'my-custom-gemini-4-test';
      gemInput.value = prevGemVal;
      $('#tNotes').value = '';
      $('#dlgSettings').close();
      // 恢复测试前 ai_tasks
      await api('settings', { settings: { ai_tasks: savedSnap } });
      S.settings.ai_tasks = savedSnap;
      ok('可搜索模型 Combobox 与模态框 Top Layer：滚屏/Tab 关闭、Toast 置顶可见、#tImport/#accentCustom 生效',
        allOptsCount > 1 && filteredOpts.some(v => v.includes('neon')) && closedOnScroll && closedOnTab && customKept && hasTImport && tImported && hasAccentCustom && accentCssOk && toastTopLayerOk,
        { allOptsCount, filteredOpts, closedOnScroll, closedOnTab, customKept, hasTImport, tImported, hasAccentCustom, accentCssOk, toastTopLayerOk });

      // 1.5 DOMPurify file:/svg+xml 防护、liveView 宿主复用、圆桌流式渲染、课程重点新增取消不误删撤销栈、#trCorrect
      {
        const probe = document.createElement('div');
        window.safeSetHtml(
          probe,
          '<img class="file-img" src="file:///C:/test.png" onerror="alert(1)">'
          + '<img class="png-img" src="data:image/png;base64,iVBORw0KGgo=">'
          + '<img class="html-img" src="data:text/html,<script>alert(1)</script>">'
          + '<img class="svg-img" src="data:image/svg+xml;base64,PHN2Zz4=">'
          + '<a class="js-a" href="javascript:alert(2)">x</a>'
          + '<a class="svg-a" href="data:image/svg+xml;base64,PHN2Zz4=">y</a>'
        );
        const imgSrc = probe.querySelector('img.file-img')?.getAttribute('src') || '';
        const pngSrc = probe.querySelector('img.png-img')?.getAttribute('src') || '';
        const htmlImgSrc = probe.querySelector('img.html-img')?.getAttribute('src') || '';
        const svgImgSrc = probe.querySelector('img.svg-img')?.getAttribute('src') || '';
        const hasOnError = probe.querySelector('img.file-img')?.hasAttribute('onerror') || false;
        const linkHref = probe.querySelector('a.js-a')?.getAttribute('href') || '';
        const svgHref = probe.querySelector('a.svg-a')?.getAttribute('href') || '';
        ok('DOMPurify(safeSetHtml)：放行 file:/// 与 png dataURI，剥离 onerror / javascript: / data:text/html / data:image/svg+xml',
          imgSrc.startsWith('file:///C:/test.png') && pngSrc.startsWith('data:image/png;') && !htmlImgSrc && !svgImgSrc && !hasOnError && !linkHref.includes('javascript:') && !svgHref,
          { imgSrc, pngSrc, htmlImgSrc, svgImgSrc, hasOnError, linkHref, svgHref });

        const sumHtmlKeep = $('#summaryBox').innerHTML;
        const lv = liveView();
        lv.onItems(['## 流式小节\n\n第一行内容\n\n']);
        await wait(40);
        const settledHost1 = $('#summaryBox .stream-settled');
        lv.onItems(['第二段增量内容']);
        await wait(40);
        const settledHost2 = $('#summaryBox .stream-settled');
        lv.finish();
        const streamRendered = !!settledHost1 && settledHost1 === settledHost2
          && $('#summaryBox').textContent.includes('流式小节')
          && $('#summaryBox').textContent.includes('第一行内容')
          && $('#summaryBox').textContent.includes('第二段增量内容');
        lv.destroy();
        $('#summaryBox').innerHTML = sumHtmlKeep;
        ok('liveView() 连续 chunk 复用同一 .stream-settled 宿主且 destroy() 正常清理', streamRendered, streamRendered);

        // 圆桌流式渲染（在 R.job 未结束前断言 .stream-tail/.stream-settled 出现流式文本，区别于 round_load 终态文本）
        const origApiRd = window.api;
        const keepR = { mode: window.R.mode, round: window.R.round, job: window.R.job };
        window.R.mode = 'round';
        window.R.job = null;
        window.R.round = { id: 'rd-test-1', title: '圆桌测试', people: [{ name: '测试师', mid: 'm1' }], messages: [] };
        let rdStep = 0;
        let rdAskCalled = false;
        let releaseRdGate = null;
        const rdGate = new Promise(resolve => { releaseRdGate = resolve; });
        window.api = async (n, b) => {
          if (n === 'round_ask') { rdAskCalled = true; return { job: 'rd-job-1', chat: { ...window.R.round, messages: [{ role: 'user', content: b.question }] } }; }
          if (n === 'job' && b.id === 'rd-job-1') {
            rdStep++;
            if (rdStep === 1) return { job: { id: 'rd-job-1', status: 'running', total: 1, items: [{ kind: 'start', who: 'm1', role: 'teacher', name: '测试师', round: 1 }] } };
            if (rdStep === 2) return { job: { id: 'rd-job-1', status: 'running', total: 2, items: [{ kind: 'text', who: 'm1', text: '圆桌流式增量内容' }] } };
            await rdGate;
            return { job: { id: 'rd-job-1', status: 'done', total: 2, items: [] } };
          }
          if (n === 'round_load') return { chat: { ...window.R.round, messages: [{ role: 'user', content: 'q' }, { role: 'teacher', name: '测试师', mid: 'm1', content: '圆桌最终落盘内容' }] } };
          if (n === 'round_list') return { rounds: [], topics: [], folders: [] };
          return origApiRd(n, b);
        };
        const rdP = roundAsk('测试圆桌问题');
        const rdStreamVisible = await until(() => {
          if (window.R.job !== 'rd-job-1') return false;
          const host = $('#mentorMsgs').querySelector('.stream-tail, .stream-settled');
          return !!host && ($('#mentorMsgs').textContent || '').includes('圆桌流式增量内容');
        }, 4000);
        const rdStillRunning = window.R.job === 'rd-job-1';
        releaseRdGate?.();
        await rdP;
        const rdFinalized = ($('#mentorMsgs').textContent || '').includes('圆桌最终落盘内容');
        window.api = origApiRd;
        window.R.mode = keepR.mode; window.R.round = keepR.round; window.R.job = keepR.job;
        ok('圆桌讨论 followRound() 未结束前在 .stream-tail/.stream-settled 增量渲染，完成后切换落盘文本',
          rdStreamVisible && rdStillRunning && rdFinalized && rdAskCalled && rdStep >= 2,
          { rdAskCalled, rdStep, rdStreamVisible, rdStillRunning, rdFinalized });

        // 课程重点行内编辑：改字 -> Enter 新增空行 -> Esc 取消 -> Ctrl+Z 准确撤销上一行改动
        const keepSumStr = S.doc.summary;
        const keepSumUndo = (S.sumUndo || []).slice();
        const keepSumRedo = (S.sumRedo || []).slice();
        const keepUndoTarget = S.undoTarget;
        S.doc.summary = '- 撤销验证原句\n- 第二条';
        S.sumUndo = [];
        S.sumRedo = [];
        renderSummary(true);
        const firstLi = $('#summaryBox li');
        if (firstLi) openSumEditor(firstLi, false, false);
        const ta1 = $('#summaryBox .sum-edit textarea');
        if (ta1) {
          ta1.value = '撤销验证改后';
          ta1.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: false, bubbles: true, cancelable: true }));
        }
        await until(() => {
          const ta2 = $('#summaryBox .sum-edit textarea');
          return !!ta2 && ta2.value === '';
        }, 2000);
        const ta2 = $('#summaryBox .sum-edit textarea');
        if (ta2) {
          ta2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        }
        await until(() => !$('#summaryBox .sum-edit'), 2000);
        const afterEscOk = S.doc.summary.includes('撤销验证改后') && !S.doc.summary.includes('…');
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
        const afterCtrlZOk = S.doc.summary === '- 撤销验证原句\n- 第二条';
        S.doc.summary = keepSumStr;
        S.sumUndo = keepSumUndo;
        S.sumRedo = keepSumRedo;
        S.undoTarget = keepUndoTarget;
        renderSummary(true);
        ok('课程重点行内编辑：改字 -> Enter 新增空行 -> Esc 取消（无残留…）-> Ctrl+Z 准确撤销上一行',
          afterEscOk && afterCtrlZOk, { afterEscOk, afterCtrlZOk });

        // 生成字幕弹窗 #trCorrect 回归
        openTranscribe();
        await until(() => $('#dlgTranscribe').open, 2000);
        const trOk = !!$('#trCorrect') && typeof $('#trCorrect').checked === 'boolean' && !!$('#trWarn') && !!$('#trTeacherHint');
        $('#dlgTranscribe').close('cancel');
        ok('生成字幕弹窗：#trCorrect / #trWarn / #trTeacherHint 存在且可正常读取', trOk, trOk);
      }

      // 2. 长字幕 3000 句虚拟滚动、跳 2500 不击穿、编辑保焦、2999 句替换、仅译文不污染 undo、$& 转义
      const vKeepDoc = JSON.parse(JSON.stringify(S.doc));
      S.doc.segments = Array.from({ length: 3000 }, (_, i) => ({
        start: i * 2, end: i * 2 + 1.8,
        text: i === 2 ? '仅译文命中词beta' : `虚拟第${i}句 测试词alpha`,
        tr: i === 2 ? '只有译文有 测试词alpha' : '',
      }));
      S.doc.sub_shots = [{ t: 5000, at: 5000 }];
      renderCues();
      await wait(60);
      const domCueCount = document.querySelectorAll('#cues .cue').length;
      const cuesBox = $('#cues');
      // 验证 3000 句虚拟滚动从顶部向下小步滚动不会链式失控暴涨窜底
      cuesBox.scrollTop = 0;
      cuesBox.dispatchEvent(new Event('scroll'));
      await wait(40);
      cuesBox.scrollTop = 360;
      cuesBox.dispatchEvent(new Event('scroll'));
      await wait(120);
      const smallScrollStable = cuesBox.scrollTop >= 300 && cuesBox.scrollTop <= 900;
      const target2500 = ensureCueRendered(2500);
      await wait(40);
      const domCountAfter2500 = document.querySelectorAll('#cues .cue').length;
      const el2500Visible = !!target2500 && target2500.textContent.includes('虚拟第2500句') && cueEl(2500) === target2500;
      const hasShotInRange = !!document.querySelector('#cues .sub-shot');
      // 在 2500 句进入编辑态并滚回顶部，验证不失焦且未击穿虚拟滚动
      const src2500 = target2500?.querySelector('.src');
      src2500?.focus();
      await wait(20);
      cuesBox.scrollTop = 0;
      cuesBox.dispatchEvent(new Event('scroll'));
      await wait(60);
      const keptFocusOnEdit = document.activeElement === src2500;
      const domCountWhileEditing = document.querySelectorAll('#cues .cue').length;
      src2500?.blur();
      await wait(20);
      ok('长字幕 3000 句虚拟滚动：小步滚动不窜底、跳第 2500 句节点 < 100、编辑态滚屏不丢焦点且不击穿',
        smallScrollStable && domCueCount > 0 && domCueCount < 100 && domCountAfter2500 < 100 && domCountWhileEditing < 100 && el2500Visible && hasShotInRange && keptFocusOnEdit,
        { smallScrollStable, scrollTopAfterSmall: cuesBox.scrollTop, domCueCount, domCountAfter2500, domCountWhileEditing, el2500Visible, hasShotInRange, keptFocusOnEdit });

      // 3. 字幕词级查找与批量替换（记入 fixes，含 2999 句、$& 转义、仅译文不污染 undo）
      const searchIn = $('#search');
      if ($('#subReplaceBar').hidden) $('#btnToggleReplace').click();
      // 先测试仅译文命中点击单句替换，不应污染 S.undo
      S.undo = []; S.redo = [];
      searchIn.value = '测试词alpha';
      searchIn.dispatchEvent(new Event('input', { bubbles: true }));
      await wait(60);
      const trOnlyHit = S.hits.indexOf(2);
      if (trOnlyHit >= 0) {
        S.hitPos = trOnlyHit;
        $('#replaceInput').value = '不应写入';
        $('#btnReplaceOne').click();
        await wait(30);
      }
      const noUndoOnTrOnly = S.undo.length === 0;
      const hasMarkHit = !!document.querySelector('#cues mark');
      $('#replaceInput').value = '替换词$&beta';
      $('#btnReplaceAll').click();
      await wait(60);
      const replacedOk = S.doc.segments[0].text.includes('替换词$&beta')
        && S.doc.segments[2999].text.includes('替换词$&beta')
        && (S.doc.fixes || []).some(f => f.after.includes('替换词$&beta'));
      searchIn.value = ''; searchIn.dispatchEvent(new Event('input', { bubbles: true }));
      ok('字幕词级查找 <mark> 与全部替换：覆盖视口外 2999 句、$& 按字面替换、仅译文命中不污染 Undo',
        hasMarkHit && noUndoOnTrOnly && replacedOk, { hasMarkHit, noUndoOnTrOnly, replacedOk });

      // 多步 Undo/Redo
      S.doc = JSON.parse(JSON.stringify(vKeepDoc));
      renderCues();
      const origT0 = S.doc.segments[0].text;
      pushCueUndo();
      S.doc.segments[0].text = '多步撤销一';
      pushCueUndo();
      S.doc.segments[0].text = '多步撤销二';
      renderCues();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
      const afterUndo1 = S.doc.segments[0].text === '多步撤销一';
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, bubbles: true }));
      const afterRedo1 = S.doc.segments[0].text === '多步撤销二';
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
      ok('统一多步 Undo / Redo 快捷键有效', afterUndo1 && afterRedo1 && S.doc.segments[0].text === origT0, { afterUndo1, afterRedo1, cur: S.doc.segments[0].text });

      // 4. 全局命令面板 Ctrl+P / Ctrl+Shift+K 与 Ctrl+K 随时播放/暂停
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, bubbles: true }));
      await until(() => $('#dlgCmdPalette')?.open, 2000);
      const cmdOpen = !!$('#dlgCmdPalette')?.open && document.querySelectorAll('#cmdList .cmd-item').length > 0;
      $('#cmdSearchInput').value = '设置';
      $('#cmdSearchInput').dispatchEvent(new Event('input', { bubbles: true }));
      const cmdFiltered = document.querySelectorAll('#cmdList .cmd-item').length >= 1;
      $('#dlgCmdPalette').close();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, shiftKey: true, bubbles: true }));
      await until(() => $('#dlgCmdPalette')?.open, 2000);
      const cmdOpenShiftK = !!$('#dlgCmdPalette')?.open;
      $('#dlgCmdPalette').close();
      ok('全局命令面板 Ctrl+P / Ctrl+Shift+K 打开并支持搜索', cmdOpen && cmdFiltered && cmdOpenShiftK, { cmdOpen, cmdFiltered, cmdOpenShiftK });

      const vCtrlK = $('#video');
      const keepMutedK = vCtrlK.muted;
      vCtrlK.muted = true;
      vCtrlK.pause();
      vCtrlK.currentTime = 0;
      const editSrcK = document.querySelector('#cues .cue .src');
      editSrcK?.focus();
      (editSrcK || document).dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
      const playedByCtrlK = await until(() => !vCtrlK.paused, 2000);
      const noCmdOpenK = !$('#dlgCmdPalette')?.open;
      (editSrcK || document).dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
      const pausedByCtrlK = await until(() => vCtrlK.paused, 2000);
      vCtrlK.pause();
      vCtrlK.muted = keepMutedK;
      editSrcK?.blur();
      ok('Ctrl+K：编辑字幕时也能切换播放/暂停且不误开命令面板', playedByCtrlK && pausedByCtrlK && noCmdOpenK, { playedByCtrlK, pausedByCtrlK, noCmdOpenK, nowPaused: vCtrlK.paused });

      // 5. __mrEmit 实时推送驱动任务中心与后台暂停/继续
      ok('window.__mrEmit 已挂载', typeof window.__mrEmit === 'function');
      window.__mrEmit({ topic: 'bgqueue.changed', data: { paused: true, items: [{ id: 't-emit-1', path: 'D:\\测试\\推送.mp4', title: '推送测试课', status: 'waiting', step: '等待中' }] }, ts: Date.now() });
      await wait(60);
      const bgText = $('#bgbar')?.textContent || '';
      const badgeText = $('#taskCenterBadge')?.textContent || '';
      $('#btnTaskCenter')?.click();
      await wait(40);
      const drawerVisible = $('#taskDrawer') && !$('#taskDrawer').hidden && $('#taskDrawer').textContent.includes('推送测试课');
      const bgCalls = [];
      const origApiBg = window.api;
      window.api = async (n, b) => {
        if (n === 'bg_resume' || n === 'bg_pause') {
          bgCalls.push(n);
          return { paused: n === 'bg_pause', items: [{ id: 't-emit-1', path: 'D:\\测试\\推送.mp4', title: '推送测试课', status: 'waiting', step: '等待中' }] };
        }
        return origApiBg(n, b);
      };
      $('#tdPauseResume')?.click();
      await wait(40);
      $('#tdPauseResume')?.click();
      await wait(40);
      window.api = origApiBg;
      $('#tdClose')?.click();
      window.__mrEmit({ topic: 'bgqueue.changed', data: { paused: false, items: [] }, ts: Date.now() });
      ok('__mrEmit 实时推送驱动 #bgbar 与任务中心抽屉更新，暂停/继续真实调用 bg_resume/bg_pause',
        bgText.includes('已暂停') && badgeText.includes('1') && drawerVisible && bgCalls.includes('bg_resume') && bgCalls.includes('bg_pause'),
        { bgText, badgeText, drawerVisible, bgCalls });

      // 6. 双 Canvas 截图编辑器关闭释放显存
      S.doc.sub_shots = [{ t: 1 }]; placeSubShots();
      document.querySelector('#cues .sub-shot [data-ss="edit"]')?.click();
      await until(() => $('#dlgShotEdit').open && SE.img, 4000);
      const dualSized = ($('#seBaseCanvas')?.width || 0) > 0 && ($('#seCanvas')?.width || 0) > 0;
      $('#seCancel').click();
      await until(() => !$('#dlgShotEdit').open, 2000);
      const released = ($('#seBaseCanvas')?.width || 0) === 0 && ($('#seCanvas')?.width || 0) === 0;
      S.doc.sub_shots = []; placeSubShots();
      ok('双 Canvas 截图编辑器关闭后释放显存', dualSized && released, { dualSized, released });

      // 6b. 后台实时字幕推送 bg.items（含 seq 去重）与任务中心「打开」按钮、课程重点 kind:text 流式输出
      await flushSave();
      const oldSegCount = (S.doc.segments || []).length;
      window.__mrEmit({
        topic: 'bg.items',
        data: {
          id: 'bg-live-1',
          path: S.path,
          items: [
            { seq: 1, item: { kind: 'reset' } },
            { seq: 2, item: { kind: 'cue', start: 0.2, end: 1.5, text: '后台实时第一句' } },
            { seq: 2, item: { kind: 'cue', start: 0.2, end: 1.5, text: '重复序号应跳过' } },
          ],
        },
        ts: Date.now(),
      });
      await wait(40);
      const bgCueApplied = (S.doc.segments || []).length === 1 && S.doc.segments[0].text === '后台实时第一句';
      const lv = window.liveView ? window.liveView({ mode: 'summary' }) : null;
      if (lv) {
        lv.onItems([{ kind: 'text', text: '流式课程重点测试' }]);
        lv.finish();
        lv.destroy();
      }
      const sumStreamOk = ($('#summaryBox')?.textContent || '').includes('流式课程重点测试');
      S.activeJobs.set('tmp-fg-1', { id: 'tmp-fg-1', path: S.path, title: '即时课', label: '生成字幕', progress: 0.5, message: '识别中', status: 'running' });
      $('#btnTaskCenter')?.click();
      await wait(40);
      const hasFgOpenBtn = !!document.querySelector('#taskDrawer [data-td-open]');
      $('#tdClose')?.click();
      S.activeJobs.delete('tmp-fg-1');
      await api('doc', { path: S.path }).then(r => { if (r && r.doc) { S.doc = r.doc; renderCues(); renderSummary(); } });
      ok('后台 bg.items 实时字幕（含去重）、kind:text 课程重点流式渲染、任务中心即时任务打开按钮',
        bgCueApplied && sumStreamOk && hasFgOpenBtn && (S.doc.segments || []).length === oldSegCount,
        { bgCueApplied, sumStreamOk, hasFgOpenBtn });

      // 7. 零原生 confirm/prompt 调用
      ok('零原生 window.confirm / window.prompt 调用', nativeDialogCalls === 0, nativeDialogCalls);
    }

    // 改完马上关窗（--selftest-close 时会接着走关闭流程，检查这句有没有存下来）
    S.doc.segments[1].text = '关闭前最后一改'; markDirty();
    ok('关闭前有未保存的修改', S.dirty === true);
  } catch (e) {
    R.push('ERROR ' + (e.stack || e));
  }
  return R;
})()])
