import { S, LAYOUT_KEYS } from '../core/state';
import { $, $$, clamp, esc } from '../core/dom';
import { api } from '../core/api';
import { toast } from '../components/toast';

export const THEMES = [
  { id: 'dark', name: '墨黑', bg: '#0e0e10', fg: '#ebe8e1' },
  { id: 'purple', name: '帝王紫', bg: '#170f25', fg: '#efe9f7' },
  { id: 'dim', name: '深灰', bg: '#24252a', fg: '#ecebe7' },
  { id: 'light', name: '浅色', bg: '#fbf9f5', fg: '#22201c' },
];

export const ACCENTS = ['#e8b04a', '#ff8a3d', '#ff5a5a', '#b48cff', '#4c9bff', '#3ccf91', '#ece8df'];

export const FONTS: Record<string, string> = {
  yahei: '"Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", sans-serif',
  hei: 'SimHei, "Heiti SC", sans-serif',
  deng: 'DengXian, "Microsoft YaHei", sans-serif',
  song: 'SimSun, "Songti SC", serif',
  kai: 'KaiTi, STKaiti, serif',
  fang: 'FangSong, STFangsong, serif',
};

export const TEXT_AREAS: Record<string, [string, string]> = {
  course_library: ['课程列表', '#libBody, #libSearch'],
  book_library: ['书籍列表', '#libBody, #libSearch'],
  teacher_list: ['老师列表', '#mentorList, #mentorSearch'],
  summary: ['课程重点', '#summaryBox, #summaryEdit'],
  course_chat: ['课程 AI 对话', '#chatBox, #chatInput'],
  book_source: ['原书文字版', '#bookText, #bkSrcText'],
  book_toc: ['书籍目录', '#bookToc .bk-toc-body'],
  book_note: ['书籍笔记', '#bkView, #bkEditor'],
  book_chat: ['书籍 AI 对话', '#bkChatBox, #bkChatInput'],
  mentor: ['老师内容（对话、圆桌、主题）', '#mentorMsgs, #mentorInput, #mentorDistill'],
  distill: ['老师蒸馏设置', '#dlgDistill > form, #dlgMulti > form'],
  prompts: ['AI 提示词', '#prList'],
};

const AREA_DEFAULTS = { font_size: 17, line_height: 1.6, gap: 9, width: 0, font_family: 'yahei' };

export function areaTextStyle(area: string): any {
  const s = S.settings || {};
  const fallback = {
    font_size: s.font_size ?? AREA_DEFAULTS.font_size,
    line_height: s.line_height ?? AREA_DEFAULTS.line_height,
    gap: s.cue_gap ?? AREA_DEFAULTS.gap,
    width: s.cue_width ?? AREA_DEFAULTS.width,
    font_family: s.font_family ?? AREA_DEFAULTS.font_family,
  };
  const raw = (s.text_styles && s.text_styles[area]) || {};
  const size = clamp(Number(raw.font_size ?? fallback.font_size) || AREA_DEFAULTS.font_size, 12, 32);
  const line = +clamp(Number(raw.line_height ?? fallback.line_height) || AREA_DEFAULTS.line_height, 1.2, 2.5).toFixed(2);
  const gap = clamp(Number(raw.gap ?? fallback.gap) || 0, 0, 28);
  const width = clamp(Number(raw.width ?? fallback.width) || 0, 0, 1400);
  const font = FONTS[raw.font_family] ? raw.font_family : (FONTS[fallback.font_family] ? fallback.font_family : 'yahei');
  return { font_size: size, line_height: line, gap, width, font_family: font };
}

export function applyAreaText(area?: string): void {
  if (!S.settings) return;
  const targets = area ? [[area, TEXT_AREAS[area]] as const] : Object.entries(TEXT_AREAS);
  for (const [key, meta] of targets) {
    if (!meta) continue;
    if ((key === 'course_library' || key === 'book_library') && !area) continue;
    const st = areaTextStyle(key);
    const w = st.width ? st.width + 'px' : 'none';
    const figW = st.width ? st.width + 'px' : '100%';
    for (const el of $$(meta[1])) {
      el.classList.add('text-area');
      el.style.setProperty('--area-size', st.font_size + 'px');
      el.style.setProperty('--area-line', String(st.line_height));
      el.style.setProperty('--area-gap', st.gap + 'px');
      el.style.setProperty('--area-width', w);
      el.style.setProperty('--area-figure-width', figW);
      el.style.setProperty('--area-font', FONTS[st.font_family] || FONTS.yahei);
    }
  }
  if (!area) {
    applyAreaText(S.view === 'book' ? 'book_library' : 'course_library');
  }
}

export function setAreaText(area: string, patch: Record<string, any>): void {
  if (!S.settings || !TEXT_AREAS[area]) return;
  S.settings.text_styles = S.settings.text_styles || {};
  S.settings.text_styles[area] = Object.assign(areaTextStyle(area), patch);
  applyAreaText(area);
}

export function areaTextScope(btn: HTMLElement): string {
  const kind = btn.dataset.areaText || '';
  if (kind === 'library') return S.view === 'mentor' ? 'teacher_list' : (S.view === 'book' ? 'book_library' : 'course_library');
  if (kind === 'course') return $('.ai-tabs .tab[data-tab="chat"]')?.classList.contains('active') ? 'course_chat' : 'summary';
  if (kind === 'book') return $('#bkNoteMode .on')?.dataset.m === 'chat' ? 'book_chat' : 'book_note';
  return kind;
}

export function bindAreaText(): void {
  const menu = document.createElement('div');
  menu.id = 'areaTextMenu';
  menu.className = 'menu text-menu area-text-menu';
  menu.innerHTML = `<div class="tm-title"><b id="atTitle"></b></div>
    <div class="tm-row"><span>字号</span><button type="button" data-area-step="font_size:-1">－</button><output id="atSize"></output><button type="button" data-area-step="font_size:1">＋</button></div>
    <div class="tm-row"><span>行距</span><button type="button" data-area-step="line_height:-0.1">－</button><output id="atLine"></output><button type="button" data-area-step="line_height:0.1">＋</button></div>
    <div class="tm-row"><span>间距</span><button type="button" data-area-step="gap:-2">－</button><output id="atGap"></output><button type="button" data-area-step="gap:2">＋</button></div>
    <div class="tm-row"><span>宽度</span><button type="button" data-area-step="width:-60">→←</button><output id="atWidth"></output><button type="button" data-area-step="width:60">←→</button></div>
    <div class="tm-row"><span>字体</span><select id="atFont" data-area-value="font_family">
      <option value="yahei">微软雅黑</option><option value="hei">黑体</option><option value="deng">等线</option>
      <option value="song">宋体</option><option value="kai">楷体</option><option value="fang">仿宋</option></select></div>
    <div class="tm-row"><span>主题</span><select id="atTheme" data-area-value="theme">${THEMES.map(t => `<option value="${t.id}">${t.name}</option>`).join('')}</select></div>
    <div class="tm-row"><button type="button" class="btn small" id="atFollowCues" data-area-reset="1" style="width:100%">采用当前字幕设置</button></div>
    <p class="hint">字号、行距、间距、宽度、字体只影响这个区域，主题全软件共用。</p>`;
  document.body.appendChild(menu);

  let curArea = '';
  const sync = () => {
    if (!curArea || !S.settings) return;
    const st = areaTextStyle(curArea);
    menu.dataset.area = curArea;
    $('#atTitle', menu)!.textContent = (TEXT_AREAS[curArea] || [curArea])[0];
    $('#atSize', menu)!.textContent = st.font_size + 'px';
    $('#atLine', menu)!.textContent = st.line_height.toFixed(1);
    $('#atGap', menu)!.textContent = st.gap + 'px';
    $('#atWidth', menu)!.textContent = st.width ? st.width + 'px' : '随窗口';
    $<HTMLSelectElement>('#atFont', menu)!.value = st.font_family;
    $<HTMLSelectElement>('#atTheme', menu)!.value = S.settings.theme || 'dark';
  };
  const place = (btn: HTMLElement) => {
    const r = btn.getBoundingClientRect();
    const mw = menu.offsetWidth || 256;
    const mh = menu.offsetHeight || 280;
    menu.style.left = clamp(r.right - mw, 8, Math.max(8, window.innerWidth - mw - 8)) + 'px';
    const top = r.bottom + 6 + mh <= window.innerHeight - 8 ? r.bottom + 6 : Math.max(8, r.top - mh - 6);
    menu.style.top = top + 'px';
  };

  document.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    const btn = target.closest<HTMLElement>('[data-area-text]');
    if (btn) {
      e.stopPropagation();
      const area = areaTextScope(btn);
      const opening = !(menu.classList.contains('open') && curArea === area);
      $('#menuText')?.classList.remove('open');
      if (!opening) { menu.classList.remove('open'); return; }
      curArea = area;
      const dlg = btn.closest('dialog');
      (dlg || document.body).appendChild(menu);
      sync();
      menu.classList.add('open');
      place(btn);
      return;
    }
    if (!target.closest('#areaTextMenu')) menu.classList.remove('open');
  });

  menu.addEventListener('click', e => e.stopPropagation());
  $$('[data-area-step]', menu).forEach(b => (b as HTMLElement).onclick = () => {
    if (!curArea) return;
    const [k, d] = b.dataset.areaStep!.split(':');
    const st = areaTextStyle(curArea);
    let next = st[k] + Number(d);
    if (k === 'width') {
      if (!st.width) {
        const boxEl = $(TEXT_AREAS[curArea]?.[1] || '#summaryBox');
        const cw = boxEl?.clientWidth || 720;
        next = Number(d) < 0 ? Math.max(320, Math.min(720, Math.floor((cw - 60) / 20) * 20)) : 720;
      } else if (next < 320 || next > 1400) {
        next = 0;
      }
    }
    setAreaText(curArea, { [k]: next });
    sync();
    savePrefs({ text_styles: S.settings.text_styles });
  });
  $<HTMLSelectElement>('#atFont', menu)!.onchange = e => {
    if (!curArea) return;
    setAreaText(curArea, { font_family: (e.target as HTMLSelectElement).value });
    sync();
    savePrefs({ text_styles: S.settings.text_styles });
  };
  $<HTMLSelectElement>('#atTheme', menu)!.onchange = e => {
    S.settings.theme = (e.target as HTMLSelectElement).value;
    applyLook();
    sync();
    api('settings', { settings: { theme: S.settings.theme } }).catch(() => {});
  };
  $('#atFollowCues', menu)!.onclick = () => {
    if (!curArea) return;
    const s = S.settings;
    setAreaText(curArea, {
      font_size: s.font_size,
      line_height: s.line_height,
      gap: s.cue_gap,
      width: s.cue_width,
      font_family: s.font_family,
    });
    sync();
    savePrefs();
  };
}

export function applyAccentVars(accent: string): void {
  const r = document.documentElement;
  const val = accent || '#e8b04a';
  r.style.setProperty('--accent', val);
  const m = val.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (m) {
    const [R, G, B] = [1, 2, 3].map(i => parseInt(m[i], 16));
    r.style.setProperty('--accent-weak', `rgba(${R},${G},${B},.14)`);
    r.style.setProperty('--accent-line', `rgba(${R},${G},${B},.42)`);
    const fg = (0.299 * R + 0.587 * G + 0.114 * B) / 255 > 0.6 ? '#141416' : '#ffffff';
    r.style.setProperty('--accent-fg', fg);
    r.style.setProperty('--accent-ink', fg);
  }
}

export function applyLook(override?: { theme?: string; accent?: string }): void {
  const s = S.settings || {};
  const theme = override?.theme || s.theme || 'dark';
  const accent = override?.accent || s.accent || '#e8b04a';
  document.documentElement.dataset.theme = theme;
  applyAccentVars(accent);
  const txTheme = $<HTMLSelectElement>('#txTheme');
  if (txTheme) txTheme.value = theme;
  applyLayout();
}

export function renderThemePickers(curTheme?: string, curAccent?: string): void {
  const th = curTheme || S.settings?.theme || 'dark';
  const ac = curAccent || S.settings?.accent || '#e8b04a';
  const themePick = $('#themePick');
  if (themePick) {
    themePick.innerHTML = THEMES.map(t =>
      `<button type="button" class="theme-chip${th === t.id ? ' active' : ''}" data-theme="${t.id}" data-th="${t.id}" style="background:${t.bg};color:${t.fg}">${t.name}</button>`
    ).join('');
  }
  const accentPick = $('#accentPick');
  if (accentPick) {
    accentPick.innerHTML = ACCENTS.map(c =>
      `<button type="button" class="accent-dot${ac.toLowerCase() === c.toLowerCase() ? ' active' : ''}" data-accent="${c}" data-ac="${c}" style="background:${c}"></button>`
    ).join('') + `<input type="color" id="accentCustom" value="${esc(ac)}" title="自己选颜色">`;
  }
}

export function taskAi(task: string): { provider: string; model: string; effort: string } {
  const s = S.settings || {};
  const t = (s.ai_tasks || {})[task] || {};
  const meta = (S.aiTasks || []).find(x => x.id === task) || { slot: 'chat' };
  const provider = t.provider || s[meta.slot] || '';
  const model = t.model || ((s.providers || {})[provider] || {}).chat_model || '';
  const effort = (S.effortProviders || []).includes(provider) ? (t.effort || '') : '';
  return { provider, model, effort };
}

export function applyLayout(): void {
  const s = S.settings;
  if (!s) return;
  const r = document.documentElement;
  r.style.setProperty('--cue-size', s.font_size + 'px');
  r.style.setProperty('--cue-line', String(s.line_height));
  r.style.setProperty('--cue-gap', s.cue_gap + 'px');
  r.style.setProperty('--cue-width', s.cue_width ? s.cue_width + 'px' : 'none');
  r.style.setProperty('--cue-font', FONTS[s.font_family] || FONTS.yahei);

  r.dataset.cueTools = s.cue_tools || 'row';

  const lib = $('#library');
  const libSplit = $('#libSplit');
  const btnLib = $('#btnLibrary');
  if (lib) {
    lib.style.width = (s.lib_w || 270) + 'px';
    lib.hidden = !s.sidebar;
  }
  if (libSplit) libSplit.hidden = !s.sidebar;
  if (btnLib) btnLib.classList.toggle('active', !!s.sidebar);

  const txSize = $('#txSize');
  const txLine = $('#txLine');
  const txGap = $('#txGap');
  const txWidth = $('#txWidth');
  const txFont = $<HTMLSelectElement>('#txFont');
  const txTools = $<HTMLSelectElement>('#txTools');
  if (txSize) txSize.textContent = s.font_size + 'px';
  if (txLine) txLine.textContent = Number(s.line_height).toFixed(1);
  if (txGap) txGap.textContent = s.cue_gap + 'px';
  if (txWidth) txWidth.textContent = s.cue_width ? s.cue_width + 'px' : '随窗口';
  if (txFont) txFont.value = s.font_family;
  if (txTools) txTools.value = s.cue_tools || 'row';

  const optFollow = $<HTMLInputElement>('#optFollow');
  const optTr = $<HTMLInputElement>('#optTr');
  const optOverlay = $<HTMLInputElement>('#optOverlay');
  const optPrintTsSum = $<HTMLInputElement>('#optPrintTsSum');
  const optPrintTsSubs = $<HTMLInputElement>('#optPrintTsSubs');
  if (optFollow) optFollow.checked = s.follow;
  if (optTr) optTr.checked = s.show_tr;
  if (optOverlay) optOverlay.checked = s.overlay;
  if (optPrintTsSum) optPrintTsSum.checked = !!s.print_ts_summary;
  if (optPrintTsSubs) optPrintTsSubs.checked = s.print_ts_subs !== false;

  const right = $('#right');
  const cues = $('#cues');
  const overlay = $('#overlay');
  if (right) right.classList.toggle('hide-tr', !s.show_tr);
  if (cues) cues.classList.toggle('hide-tr', !s.show_tr);
  if (overlay) overlay.hidden = !s.overlay;

  const main = $('#stageMain');
  const panel = $('#aiPanel');
  const left = $('#left');
  if (main && panel && left) {
    const side = s.ai_dock === 'side';
    const hide = { video: !!s.video_hidden, subs: !!s.subs_hidden, ai: !!s.ai_hidden };
    const leftRail = hide.video && (side || hide.ai);
    main.classList.toggle('ai-side', side);
    main.classList.toggle('ai-collapsed', hide.ai);
    main.classList.toggle('video-hidden', hide.video);
    main.classList.toggle('subs-hidden', hide.subs);
    main.classList.toggle('left-rail', leftRail);

    const target = side ? $('#aiDockSide') : $('#aiDockBottom');
    if (target && panel.parentElement !== target) target.appendChild(panel);
    panel.classList.add('docked');
    $('#playerArea')?.classList.toggle('pane-collapsed', hide.video);
    right?.classList.toggle('pane-collapsed', hide.subs);
    panel.classList.toggle('pane-collapsed', hide.ai);
    $('#btnAiDock')?.classList.toggle('active', side);

    const stageW = $('#stage')?.getBoundingClientRect().width || 1200;
    const aiW = clamp(s.ai_w || 440, 280, Math.max(300, stageW * 0.65));
    const aiSide = $('#aiDockSide');
    if (aiSide) aiSide.style.width = aiW + 'px';
    left.style.flex = '';
    left.style.width = (side && !hide.ai)
      ? `calc((100% - ${Math.round(aiW + 20)}px) * ${(s.split || 0.5).toFixed(3)})`
      : Math.round((s.split || 0.5) * 100) + '%';
    const pa = $('#playerArea');
    if (pa) {
      pa.style.flex = (!side && !hide.ai && !hide.video && !$('#playerWrap')?.classList.contains('audio'))
        ? `0 0 ${Math.round((s.video_h || 0.55) * 100)}%`
        : '';
    }
    const ttsActive = (window as any).TTS?.active?.();
    if (ttsActive && ttsActive.root && ttsActive.root.closest('.pane-collapsed')) {
      (window as any).ttsStop?.();
    }
  }

  const ai = taskAi($('.ai-tabs .tab[data-tab="chat"]')?.classList.contains('active') ? 'chat' : 'summary');
  const aiModel = $('#aiModel');
  if (aiModel) {
    aiModel.textContent = `${S.providerNames[ai.provider] || ai.provider} · ${ai.model || '未选模型'}${ai.effort ? ' · 思考 ' + ai.effort : ''}`;
  }
  const mentorAi = taskAi('mentor');
  const mentorModel = $('#mentorModel');
  if (mentorModel) {
    mentorModel.textContent = `${S.providerNames[mentorAi.provider] || mentorAi.provider} · ${mentorAi.model || '未选模型'}${mentorAi.effort ? ' · 思考 ' + mentorAi.effort : ''}`;
  }
  applyAreaText();
}

const PANE_KEY: Record<string, string> = { video: 'video_hidden', subs: 'subs_hidden', ai: 'ai_hidden' };

export function setPane(pane: string, hide: boolean): void {
  const s = S.settings;
  if (!s) return;
  if (hide && Object.entries(PANE_KEY).every(([x, key]) => x === pane || s[key])) {
    toast('至少要留一块，不能全部隐藏');
    return;
  }
  if (pane === 'ai' && hide) $('#stageMain')?.classList.remove('ai-max');
  savePrefs({ [PANE_KEY[pane] || `${pane}_hidden`]: hide });
}

let prefTimer: any = null;
let prefPatch: Record<string, any> = {};
export function savePrefs(patch?: Record<string, any>): void {
  if (patch && S.settings) {
    Object.assign(S.settings, patch);
    Object.assign(prefPatch, patch);
    applyLook();
  }
  clearTimeout(prefTimer);
  prefTimer = setTimeout(() => {
    const out: Record<string, any> = Object.keys(prefPatch).length ? { ...prefPatch } : {};
    prefPatch = {};
    if (!Object.keys(out).length && S.settings) {
      for (const k of LAYOUT_KEYS) out[k] = S.settings[k];
      for (const k of ['follow', 'show_tr', 'overlay', 'print_ts_summary', 'print_ts_subs']) out[k] = S.settings[k];
    }
    api('settings', { settings: out }).catch(() => {});
  }, 400);
}

export function keepLayout(prev: any): void {
  if (!prev) return;
  for (const k of LAYOUT_KEYS) {
    if (prev[k] !== undefined && k !== 'text_styles') S.settings[k] = prev[k];
  }
  S.settings.text_styles = Object.assign({}, S.settings.text_styles || {}, prev.text_styles || {});
}

export function populateThemeSelects(): void {
  const txTheme = $('#txTheme');
  if (txTheme) txTheme.innerHTML = THEMES.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
  renderThemePickers();
}

export function initThemeAndLayoutUi(): void {
  populateThemeSelects();
  bindAreaText();

  const btnText = $('#btnText');
  const menuText = $('#menuText');
  if (btnText && menuText) {
    btnText.onclick = e => { e.stopPropagation(); menuText.classList.toggle('open'); };
    menuText.onclick = e => e.stopPropagation();
  }
  $$('#menuText [data-tx]').forEach(b => (b as HTMLElement).onclick = () => {
    const [k, d] = b.dataset.tx!.split(':');
    let v = S.settings[k] + Number(d);
    if (k === 'font_size') v = clamp(v, 12, 32);
    if (k === 'line_height') v = +clamp(v, 1.2, 2.5).toFixed(1);
    if (k === 'cue_gap') v = clamp(v, 0, 28);
    if (k === 'cue_width') {
      if (!S.settings.cue_width) v = Number(d) < 0 ? 520 : 640;
      else v = (v < 320 || v > 1400) ? 0 : v;
    }
    S.settings[k] = v;
    applyLayout();
    savePrefs();
  });
  const txFont = $<HTMLSelectElement>('#txFont');
  if (txFont) txFont.onchange = e => { S.settings.font_family = (e.target as HTMLSelectElement).value; applyLayout(); savePrefs(); };
  const txTools = $<HTMLSelectElement>('#txTools');
  if (txTools) txTools.onchange = e => { S.settings.cue_tools = (e.target as HTMLSelectElement).value; applyLayout(); savePrefs(); };
  const txTheme = $<HTMLSelectElement>('#txTheme');
  if (txTheme) txTheme.onchange = e => {
    S.settings.theme = (e.target as HTMLSelectElement).value;
    applyLook();
    api('settings', { settings: { theme: S.settings.theme } }).catch(() => {});
  };

  const btnTheme = $('#btnTheme');
  if (btnTheme) btnTheme.onclick = () => {
    S.settings.theme = S.settings.theme === 'light' ? 'dark' : 'light';
    applyLook();
    api('settings', { settings: { theme: S.settings.theme } }).catch(() => {});
  };
  const btnLib = $('#btnLibrary');
  if (btnLib) btnLib.onclick = () => { S.settings.sidebar = !S.settings.sidebar; applyLayout(); savePrefs(); };
  const btnAiDock = $('#btnAiDock');
  if (btnAiDock) btnAiDock.onclick = () => {
    S.settings.ai_dock = S.settings.ai_dock === 'side' ? 'bottom' : 'side';
    S.settings.ai_hidden = false;
    $('#stageMain')?.classList.remove('ai-max');
    applyLayout();
    savePrefs();
  };
  const btnAiMax = $('#btnAiMax');
  if (btnAiMax) btnAiMax.onclick = () => {
    const small = (S.settings.video_h || 0.55) < 0.25;
    savePrefs({ ai_hidden: false, ai_dock: 'bottom', video_h: small ? 0.55 : 0.15 });
  };
  $$('[data-pane-hide]').forEach(b => (b as HTMLElement).onclick = () => setPane(b.dataset.paneHide!, true));
  $$('[data-pane-show]').forEach(b => (b as HTMLElement).onclick = () => setPane(b.dataset.paneShow!, false));

  // 分隔条拖拽（使用 body.dragging-col::after 遮罩，零通配符重排）
  const bindSplit = (barSel: string, row: boolean, moveFn: (e: PointerEvent) => void) => {
    const bar = $(barSel);
    if (!bar) return;
    let dragging = false;
    const cls = row ? 'dragging-row' : 'dragging-col';
    bar.addEventListener('pointerdown', (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true;
      bar.classList.add('dragging');
      document.body.classList.add(cls);
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener('pointermove', (e: PointerEvent) => {
      if (dragging) moveFn(e);
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      bar.classList.remove('dragging');
      document.body.classList.remove(cls);
      savePrefs();
    };
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
  };

  bindSplit('#libSplit', false, e => {
    const r = $('#workspace')!.getBoundingClientRect();
    S.settings.lib_w = Math.round(clamp(e.clientX - r.left, 200, 480));
    applyLayout();
  });
  bindSplit('#splitter', false, e => {
    const r = $('#stageMain')!.getBoundingClientRect();
    const reserve = S.settings.ai_dock === 'side' && !S.settings.ai_hidden ? (S.settings.ai_w || 440) + 12 : 0;
    const w = Math.max(600, r.width - reserve);
    S.settings.split = +clamp((e.clientX - r.left) / w, 0.25, 0.78).toFixed(3);
    applyLayout();
  });
  bindSplit('#aiSplit', false, e => {
    const r = $('#stageMain')!.getBoundingClientRect();
    S.settings.ai_w = Math.round(clamp(r.right - e.clientX, 280, r.width * 0.65));
    applyLayout();
  });
  bindSplit('#vSplit', true, e => {
    const r = $('#left')!.getBoundingClientRect();
    S.settings.video_h = +clamp((e.clientY - r.top) / r.height, 0.2, 0.85).toFixed(3);
    applyLayout();
  });

  const optPrintSum = $<HTMLInputElement>('#optPrintTsSum');
  if (optPrintSum) optPrintSum.onchange = e => { S.settings.print_ts_summary = (e.target as HTMLInputElement).checked; savePrefs(); };
  const optPrintSubs = $<HTMLInputElement>('#optPrintTsSubs');
  if (optPrintSubs) optPrintSubs.onchange = e => { S.settings.print_ts_subs = (e.target as HTMLInputElement).checked; savePrefs(); };
}
