import { S, SUMMARY_STALE_AT } from '../core/state';
import { $, $$, esc, fmt } from '../core/dom';
import { api } from '../core/api';
import { showConfirm, showPrompt } from '../components/modal';
import { hideCtx, showCtx } from '../components/contextMenu';
import { fail, toast } from '../components/toast';
import { applyAreaText, savePrefs } from './theme';
import { bgAdd, bgOf, bgTag, applyBg, pollBg } from './jobs';

export const BOOK_EXTS = ['pdf', 'docx', 'doc', 'epub', 'mobi', 'azw3', 'azw', 'pptx', 'ppt', 'txt', 'md'];
export const BOOK_FILE_RE = new RegExp(`\\.(${BOOK_EXTS.join('|')})$`, 'i');

export interface LibraryBridge {
  openPath: (p: string) => Promise<any>;
  flushSave: () => Promise<boolean>;
  switchView: (view: string) => void;
  openDistill: (opts?: any) => void;
  teacherOptions: (cur: string, none?: string) => string;
  teacherById: (id: string) => any;
  fillDbPickers: (modelSel: HTMLSelectElement, acctSel: HTMLSelectElement) => void;
  releaseMedia: () => void;
}

let bridge: LibraryBridge | null = null;
let patchLibTimer: any = null;
const libSelectedOriginals = new Map<string, string>();

const normLibPath = (p: string) => String(p || '').toLowerCase();

function pruneLibSelection(): void {
  if (!S.libSelected.size) {
    libSelectedOriginals.clear();
    return;
  }
  const q = ($<HTMLInputElement>('#libSearch')?.value || '').trim().toLowerCase();
  const visible = new Set(
    libFiles()
      .filter(it => kindOf(it) === libKind() && itemMatchFilter(it) && (!q || String(it.path || it.name || '').toLowerCase().includes(q)))
      .map(it => normLibPath(it.path))
  );
  for (const k of [...S.libSelected]) {
    if (!visible.has(k)) {
      S.libSelected.delete(k);
      libSelectedOriginals.delete(k);
    }
  }
}

export const libKind = () => (S.view === 'book' ? 'book' : 'media');
export const kindOf = (it: any) => it.kind || (BOOK_FILE_RE.test(it.path) ? 'book' : 'media');

export function libFiles(nodes: any[] = S.lib): any[] {
  const out: any[] = [];
  for (const n of nodes || []) {
    if (n.type === 'folder') out.push(...libFiles(n.children));
    else out.push(n);
  }
  return out;
}

export function libNode(path: string, nodes: any[] = S.lib): any {
  const p = (path || '').toLowerCase();
  for (const n of nodes || []) {
    if (n.path.toLowerCase() === p) return n;
    if (n.type === 'folder') {
      const f = libNode(path, n.children);
      if (f) return f;
    }
  }
  return null;
}

export function insideDir(file: string, dir: string): boolean {
  const a = (file || '').toLowerCase().replace(/[\\/]+$/, '');
  const b = (dir || '').toLowerCase().replace(/[\\/]+$/, '');
  return !!a && !!b && a.startsWith(b + '\\');
}

export function libAsr(path: string): string {
  let found = '';
  const walk = (nodes: any[]) => {
    for (const n of nodes || []) {
      if (n.type !== 'folder' || !insideDir(path, n.path)) continue;
      if (n.asr) found = n.asr;
      walk(n.children);
    }
  };
  walk(S.lib);
  return found;
}

export const ASR_SHORT_NAMES: Record<string, string> = {
  local: '本机识别',
  doubao: '豆包',
  gemini: 'Gemini',
  openai: 'OpenAI',
  siliconflow: '硅基流动',
};

export function libAsrModel(path: string): string {
  let found = '';
  const walk = (nodes: any[]) => {
    for (const n of nodes || []) {
      if (n.type !== 'folder' || !insideDir(path, n.path)) continue;
      if (n.asr) found = n.asr_model || '';
      walk(n.children);
    }
  };
  walk(S.lib);
  return found;
}

export function asrDefault(lang: string): string {
  return lang === 'en' ? S.settings.asr_en : (S.folderAsr || S.settings.asr_zh);
}

export function libNoSummary(path: string): boolean {
  let no = false;
  const walk = (nodes: any[]) => {
    for (const n of nodes || []) {
      if (n.type !== 'folder' || !insideDir(path, n.path)) continue;
      if (n.summary === 'off') no = true;
      else if (n.summary === 'on') no = false;
      walk(n.children);
    }
  };
  walk(S.lib);
  return no;
}

const STEP_LABEL: Record<string, string> = {
  transcribe: '生成字幕', correct: 'AI 校对', frames: '找关键帧（已去掉）', recheck: '用画面复核存疑句（已去掉）',
  translate: '翻译', summary: '课程重点', review: '查漏补缺', terms: '新术语',
  chapters: '分章', organize: '逐章整理', overview: '全书总览',
};

function pendingTag(it: any): string {
  const left = it.pending || [];
  const done = it.book ? it.book.total && it.book.done === it.book.total : it.summary || (it.no_summary && it.subs);
  if (!done || !left.length) return '';
  return `<span class="tag warn" title="一键整理还差：${left.map((n: string) => STEP_LABEL[n] || n).join('、')}">未整理完</span>`;
}

function itemMatchFilter(it: any): boolean {
  const f = S.libFilter || 'all';
  if (f === 'all') return true;
  if (f === 'unorganized') return it.book ? !(it.book.done > 0) : !it.subs && !it.summary;
  if (f === 'unreviewed') return !it.reviewed && (!!it.subs || (it.doubts || 0) > 0);
  if (f === 'done') return it.book ? (it.book.total > 0 && it.book.done === it.book.total) : (!!it.reviewed || !!it.clipped);
  return true;
}

export function itemHTML(it: any, depth = 0, parent = ''): string {
  const tags: string[] = [];
  if (it.book) tags.push(`<span class="tag ${it.book.done ? 'ok' : ''}">整理 ${it.book.done}/${it.book.total}</span>`);
  if (it.subs) tags.push(`<span class="tag ok" title="这节课的字幕有 ${it.subs} 句">字幕 ${it.subs} 句</span>`);
  if (it.doubts && !it.reviewed) tags.push(`<span class="tag warn" title="AI 校对标出 ${it.doubts} 句存疑">存疑 ${it.doubts}</span>`);
  const summaryOutdated = it.summary_outdated == null
    ? !it.summary_stale_dismissed && (it.summary_changes || 0) >= SUMMARY_STALE_AT
    : it.summary_outdated;
  if (it.summary) {
    tags.push(summaryOutdated
      ? `<span class="tag warn" title="生成课程重点之后，字幕又改了 ${it.summary_changes} 句">重点待更新</span>`
      : '<span class="tag acc">重点</span>');
  }
  if (pendingTag(it)) tags.push(pendingTag(it));
  if (bgTag(it)) tags.push(bgTag(it));
  if (it.reviewed) tags.push('<span class="tag ok">已校对</span>');
  if (it.clipped) {
    tags.push(it.stale
      ? '<span class="tag warn" title="剪藏后又改过，再剪藏一次才会更新 Obsidian">待更新剪藏</span>'
      : '<span class="tag" title="Obsidian 里的笔记和软件里的内容一致">已剪藏</span>');
  }
  if (it.pos && it.duration) tags.push(`<span class="lib-pos-txt">看到 ${fmt(it.pos)}</span>`);
  const pct = it.pos && it.duration ? Math.min(100, it.pos / it.duration * 100) : 0;
  const dot = it.clipped && !it.stale ? 'done' : (it.subs || (it.book && it.book.done) ? 'has' : '');
  const checked = S.libSelected.has(normLibPath(it.path)) ? ' checked' : '';
  const active = S.path && it.path.toLowerCase() === S.path.toLowerCase() ? ' active' : '';
  return `<div class="lib-item${active}${checked ? ' selected' : ''}" data-open="${esc(it.path)}" title="${esc(it.path)}"
    draggable="true" data-drag="${esc(it.path)}" data-parent="${esc(parent)}" data-fname="${esc(it.fname || '')}" data-num="${it.num ? 1 : 0}" style="--depth:${depth}">
    ${S.libSelectMode ? `<input type="checkbox" class="lib-chk"${checked}>` : ''}
    <i class="dot ${dot}"></i><div class="lib-name">${esc(it.name)}</div>
    ${tags.length ? `<div class="lib-meta">${tags.join('')}</div>` : ''}
    ${pct ? `<div class="lib-prog"><i style="width:${pct.toFixed(1)}%"></i></div>` : ''}</div>`;
}

function kindCount(n: any): number {
  if (n.type !== 'folder') return kindOf(n) === libKind() && itemMatchFilter(n) ? 1 : 0;
  return n.children.reduce((s: number, c: any) => s + kindCount(c), 0);
}

function libMatch(n: any, q: string, chain: string): boolean {
  if (n.type === 'folder') {
    if (!kindCount(n) && !(n.top && (!n.count || n.missing) && S.libFilter === 'all')) return false;
    if (!q) return true;
    return (chain + ' ' + n.name).toLowerCase().includes(q) || n.children.some((c: any) => libMatch(c, q, chain + ' ' + n.name));
  }
  if (kindOf(n) !== libKind() || !itemMatchFilter(n)) return false;
  return !q || (chain + ' ' + n.name).toLowerCase().includes(q);
}

function folderHTML(n: any, depth: number, parent: string, q: string, chain: string): string {
  const kids = n.children.filter((c: any) => libMatch(c, q, chain + ' ' + n.name));
  const open = q || S.libFilter !== 'all' || !n.collapsed;
  const t = n.teacher && bridge?.teacherById(n.teacher);
  return `<div class="lib-group ${open ? '' : 'collapsed'} ${n.top ? 'top' : ''}">
    <div class="lib-ghead" data-folder="${esc(n.path)}" draggable="true" data-drag="${esc(n.path)}" data-parent="${esc(parent)}"
      data-fname="${esc(n.fname || '')}" data-num="${n.num ? 1 : 0}" style="--depth:${depth}" title="${esc(n.path)}">
      <svg class="caret" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>
      <span class="lib-gname">${esc(n.name)}</span>
      ${t ? `<span class="lib-gteacher" title="这个文件夹的课用这位老师的术语表">${esc(t.name)}</span>` : ''}
      ${n.summary === 'off' ? '<span class="lib-gteacher" title="这个文件夹的课不写课程重点">不写重点</span>'
        : n.summary === 'on' ? '<span class="lib-gteacher" title="上层设了不写课程重点，这个文件夹单独设成要写">写重点</span>' : ''}
      ${n.asr ? `<span class="lib-gteacher" title="这个文件夹的中文课用${esc(ASR_SHORT_NAMES[n.asr] || n.asr)}${n.asr_model ? '（' + esc(n.asr_model) + '）' : ''}生成字幕">${esc(ASR_SHORT_NAMES[n.asr] || n.asr)}</span>` : ''}
      <span class="lib-gcount">${kindCount(n)}</span>
      <button class="lib-more" data-more="${esc(n.path)}" title="更多">⋯</button>
    </div>
    ${n.missing ? `<div class="lib-missing" style="--depth:${depth}">找不到这个文件夹，可能被移动或删除了</div>` : ''}
    <div class="lib-items">${kids.map((c: any) => nodeHTML(c, depth + 1, n.path, q, chain + ' ' + n.name)).join('')
      || (n.missing ? '' : `<div class="lib-missing muted" style="--depth:${depth + 1}">${n.count ? (libKind() === 'book' ? '这里没有匹配的书和文档' : '这里没有匹配的课程') : '没有音视频和文档'}</div>`)}</div>
  </div>`;
}

function nodeHTML(n: any, depth: number, parent: string, q: string, chain: string): string {
  return n.type === 'folder' ? folderHTML(n, depth, parent, q, chain) : itemHTML(n, depth, parent);
}

export function revealInLibrary(path: string): void {
  let changed = false;
  const walk = (nodes: any[]) => {
    for (const n of nodes || []) {
      if (n.type !== 'folder' || !insideDir(path, n.path)) continue;
      if (n.collapsed) {
        n.collapsed = false;
        changed = true;
        api('library_set', { path: n.path, collapsed: false }).catch(() => {});
      }
      walk(n.children);
    }
  };
  walk(S.lib);
  if (changed) renderLibrary();
}

export function renderLibrary(): void {
  const searchEl = $<HTMLInputElement>('#libSearch');
  const q = (searchEl?.value || '').trim().toLowerCase();
  const body = $('#libBody');
  if (!body) return;
  pruneLibSelection();
  if (S.libError && !S.lib.length) {
    body.innerHTML = `<div class="lib-empty">媒体库暂时读不出来：<br>${esc(S.libError)}<br>点上面的「刷新」重试。</div>`;
    syncBatchBar();
    return;
  }
  if (!S.lib.length) {
    body.innerHTML = '<div class="lib-empty">还没有添加文件。<br>点上面的 <b>＋文件夹</b> 一次加入整个文件夹（含子文件夹）里的视频、音频和文档，以后点哪个看哪个。</div>';
    syncBatchBar();
    return;
  }
  const scroll = body.scrollTop;
  body.innerHTML = S.lib.filter(n => libMatch(n, q, '')).map(n => nodeHTML(n, 0, '', q, '')).join('')
    || `<div class="lib-empty">${q || S.libFilter !== 'all' ? '没有找到匹配的文件。' : libKind() === 'book'
      ? '媒体库里还没有书。<br>加进来的文件夹里的 PDF、Word、EPUB、MOBI、PPT 会列在这里；也可以点上面的 <b>＋文件</b> 单独加一本。'
      : '媒体库里还没有视频、音频。<br>加进来的文件夹里的视频、音频会列在这里。'}</div>`;
  body.scrollTop = scroll;
  syncBatchBar();
}

function syncBatchBar(): void {
  const bar = $('#libBatchBar');
  if (!bar) return;
  bar.hidden = !S.libSelectMode;
  const cnt = $('#libSelCount');
  if (cnt) cnt.textContent = `已选 ${S.libSelected.size} 项`;
  const btn = $<HTMLButtonElement>('#btnLibBatchQueue');
  if (btn) btn.disabled = S.libSelected.size === 0;
}

/**
 * 性能黑洞 #2 修复：播放中每 5 秒只做原地局部 DOM 更新，绝不重绘整个媒体库。
 */
export function patchLibDomOnly(path: string, patch: { pos: number; duration: number }): void {
  if (!path) return;
  const p = path.toLowerCase();
  for (const it of libFiles()) {
    if (it.path.toLowerCase() === p) Object.assign(it, patch);
  }
  const el = $$('#libBody .lib-item').find(e => (e.dataset.open || '').toLowerCase() === p);
  if (!el) return;
  const pct = patch.pos && patch.duration ? Math.min(100, patch.pos / patch.duration * 100) : 0;
  let prog = $('.lib-prog', el);
  if (pct > 0) {
    if (!prog) {
      prog = document.createElement('div');
      prog.className = 'lib-prog';
      prog.innerHTML = '<i></i>';
      el.appendChild(prog);
    }
    const bar = $('i', prog);
    if (bar) bar.style.width = `${pct.toFixed(1)}%`;
  } else if (prog) {
    prog.remove();
  }
  let posSpan = $('.lib-pos-txt', el);
  if (patch.pos && patch.duration) {
    if (!posSpan) {
      let meta = $('.lib-meta', el);
      if (!meta) {
        meta = document.createElement('div');
        meta.className = 'lib-meta';
        el.appendChild(meta);
      }
      posSpan = document.createElement('span');
      posSpan.className = 'lib-pos-txt';
      meta.appendChild(posSpan);
    }
    posSpan.textContent = `看到 ${fmt(patch.pos)}`;
  } else if (posSpan) {
    posSpan.remove();
  }
}

export function patchLib(path: string, patch: Record<string, any>, later = false): void {
  if (!path) return;
  const p = path.toLowerCase();
  for (const it of libFiles()) if (it.path.toLowerCase() === p) Object.assign(it, patch);
  clearTimeout(patchLibTimer);
  if (later) patchLibTimer = setTimeout(renderLibrary, 800);
  else renderLibrary();
}

export function syncLibFromDoc(): void {
  if (!S.doc || !S.path) return;
  if (S.doc.kind === 'book') {
    const chs = S.doc.chapters || [];
    patchLib(S.path, { book: { done: chs.filter((c: any) => (c.md || '').trim()).length, total: chs.length }, clipped: !!S.doc.clip, pending: S.pending || [] });
    return;
  }
  patchLib(S.path, {
    subs: S.doc.segments.length,
    summary: !!(S.doc.summary || '').trim(),
    clipped: !!S.doc.clip,
    stale: !!S.docStale,
    reviewed: !!S.doc.reviewed,
    duration: S.doc.duration,
    doubts: (S.doc.doubts || []).length,
    summary_changes: S.summaryChanges || 0,
    summary_outdated: S.summaryOutdated,
    pending: S.pending || [],
  });
}

export async function loadLibrary(groups?: any[]): Promise<void> {
  if (groups) {
    S.lib = groups;
    S.libError = '';
  } else {
    try {
      const r = await api('library');
      S.lib = r.groups;
      S.libError = '';
    } catch (e: any) {
      S.libError = e.message || String(e);
      if (!S.lib.length) fail(e);
    }
  }
  renderLibrary();
  applyAreaText();
  if (S.path && S.mode !== 'book') {
    const cur = libFiles().find(it => it.path.toLowerCase() === S.path!.toLowerCase());
    if (cur) S.docStale = !!cur.stale;
  }
}

export function folderMenu(path: string, x: number, y: number): void {
  const n = libNode(path);
  if (!n || !bridge) return;
  const folderAsr = n.asr || '';
  const folderModel = n.asr_model || '';
  const modelChoices = (): Array<[string, string]> => {
    if (folderAsr === 'local') {
      return [['', '自动（按语言选）'], ['qwen3_asr', 'Qwen3-ASR 0.6B（支持热词）'], ['sensevoice', 'SenseVoice Small（轻量）'], ['parakeet_en', 'Parakeet TDT 0.6B v2（英文）']];
    }
    if (folderAsr === 'gemini') {
      return [['', '默认识别模型'], ['gemini-4-hydrogen', 'gemini-4-hydrogen'], ['gemini-3.8-flash', 'gemini-3.8-flash'],
        ['gemini-4-neon', 'gemini-4-neon'], ['gemini-4-carbon', 'gemini-4-carbon'], ['gemini-3.5-transcribe', 'gemini-3.5-transcribe']];
    }
    if (folderAsr === 'openai') {
      return [['', '默认识别模型'], ['whisper-1', 'whisper-1'], ['gpt-transcribe', 'gpt-transcribe'],
        ['gpt-4o-transcribe', 'gpt-4o-transcribe'], ['gpt-4o-mini-transcribe', 'gpt-4o-mini-transcribe']];
    }
    if (folderAsr === 'siliconflow') {
      return [['', '默认识别模型'], ['Qwen/Qwen3-ASR-1.7B', 'Qwen3-ASR-1.7B'],
        ['FunAudioLLM/SenseVoiceSmall', 'SenseVoiceSmall'], ['XingChenAGI/XingChenASR-V3.2', 'XingChenASR-V3.2']];
    }
    return [];
  };
  const mChoices = modelChoices();
  const hasCustom = folderModel && !mChoices.some(([v]) => v === folderModel);
  const modelRow = mChoices.length ? `<div class="menu-label">指定识别模型</div>
    <select data-a="asr_model">
      ${mChoices.map(([v, t]) => `<option value="${esc(v)}" ${v === folderModel ? 'selected' : ''}>${esc(t)}</option>`).join('')}
      ${hasCustom ? `<option value="${esc(folderModel)}" selected>${esc(folderModel)}（自定义）</option>` : ''}
      ${folderAsr !== 'local' ? '<option value="__custom">自定义模型 ID…</option>' : ''}
    </select>` : '';
  showCtx(x, y, `<div class="menu-label">这个文件夹的老师 / 术语表</div>
    <select data-a="teacher">${bridge.teacherOptions(n.teacher, n.top ? '不指定' : '不指定（沿用上一层）')}</select>
    <div class="menu-label">生成字幕用（这里的中文课）</div>
    <select data-a="asr">${[
      ['', n.top ? '按设置里的默认' : '沿用上一层'],
      ['local', '本机识别（免费）'],
      ['doubao', '豆包语音（术语多的课）'],
      ['gemini', 'Google Gemini'],
      ['openai', 'OpenAI（API Key）'],
      ['siliconflow', '硅基流动'],
    ].map(([v, t]) => `<option value="${v}" ${v === (n.asr || '') ? 'selected' : ''}>${t}</option>`).join('')}</select>
    ${modelRow}
    <button class="menu-item" data-a="bgall" title="定好整理规则，把这个文件夹里没整理完的课排进后台整理">整个文件夹排进后台整理…</button>
    <button class="menu-item" data-a="nosum">${n.no_summary ? '✓ ' : ''}这里的课不写课程重点</button>
    <button class="menu-item" data-a="rename">重命名…</button>
    <button class="menu-item" data-a="rescan">重新扫描</button>
    <button class="menu-item" data-a="reveal">在资源管理器中打开</button>
    <button class="menu-item" data-a="distill">用这个文件夹的课蒸馏一位老师…</button>
    ${n.top ? '<button class="menu-item danger" data-a="remove">从媒体库移除（不删除文件）</button>' : ''}`, m => {
    $('[data-a=distill]', m)!.onclick = () => { hideCtx(); bridge?.switchView('mentor'); bridge?.openDistill({ folder: n.path, name: n.name }); };
    $<HTMLSelectElement>('[data-a=teacher]', m)!.onchange = async e => {
      n.teacher = (e.target as HTMLSelectElement).value;
      hideCtx();
      await api('library_set', { path: n.path, teacher: n.teacher });
      renderLibrary();
      toast(n.teacher ? '已设置：这个文件夹和它下面没单独绑定的文件夹，里面的课都用这位老师的术语表' : (n.top ? '已取消绑定' : '已取消绑定，沿用上一层文件夹的设置'));
    };
    $<HTMLSelectElement>('[data-a=asr]', m)!.onchange = async e => {
      const v = (e.target as HTMLSelectElement).value;
      hideCtx();
      try { await loadLibrary((await api('library_set', { path: n.path, asr: v, asr_model: '', refresh: true })).groups); } catch (err) { fail(err); return; }
      if (S.path && insideDir(S.path, n.path)) { S.folderAsr = libAsr(S.path); S.folderAsrModel = libAsrModel(S.path); }
      toast(v ? `「${n.name}」里的中文课以后用${ASR_SHORT_NAMES[v] || v}生成字幕` : `「${n.name}」恢复成默认识别方式`, { ms: 6000 });
    };
    const modelSel = $<HTMLSelectElement>('[data-a=asr_model]', m);
    if (modelSel) {
      modelSel.onchange = async () => {
        let mv = modelSel.value;
        hideCtx();
        if (mv === '__custom') {
          const raw = await showPrompt('输入要使用的识别模型 ID：', folderModel, { title: '指定识别模型' });
          if (raw == null) return;
          mv = raw.trim();
        }
        try { await loadLibrary((await api('library_set', { path: n.path, asr_model: mv, refresh: true })).groups); } catch (err) { fail(err); return; }
        if (S.path && insideDir(S.path, n.path)) S.folderAsrModel = libAsrModel(S.path);
        toast(mv ? `「${n.name}」的识别模型已设为 ${mv}` : `「${n.name}」恢复成默认识别模型`, { ms: 5000 });
      };
    }
    $('[data-a=bgall]', m)!.onclick = () => { hideCtx(); openFolderBg(n); };
    $('[data-a=nosum]', m)!.onclick = async () => {
      hideCtx();
      const off = !n.no_summary;
      try { await loadLibrary((await api('library_set', { path: n.path, no_summary: off, refresh: true })).groups); } catch (e) { fail(e); return; }
      if (S.path && insideDir(S.path, n.path)) S.noSummary = libNoSummary(S.path);
      toast(off ? `「${n.name}」里的课以后不写课程重点` : `「${n.name}」里的课以后照常写课程重点`, { ms: 6000 });
    };
    $('[data-a=rename]', m)!.onclick = () => { hideCtx(); renameNode(n); };
    $('[data-a=rescan]', m)!.onclick = () => { hideCtx(); loadLibrary(); };
    $('[data-a=reveal]', m)!.onclick = () => { hideCtx(); api('reveal', { target: n.path }); };
    const rm = $('[data-a=remove]', m);
    if (rm) {
      rm.onclick = async () => {
        hideCtx();
        if (await showConfirm(`从媒体库移除「${n.name}」？\n不会删除电脑上的文件。`, { okText: '移除', danger: true })) {
          loadLibrary((await api('library_remove', { kind: 'folder', path: n.path })).groups);
        }
      };
    }
  });
}

export function itemMenu(path: string, x: number, y: number): void {
  const n = libNode(path);
  if (!n) return;
  showCtx(x, y, `<button class="menu-item" data-a="open">打开</button>
    ${bgOf(path) ? '' : '<button class="menu-item" data-a="bg">排进后台整理</button>'}
    <button class="menu-item" data-a="rename">重命名…</button>
    <button class="menu-item" data-a="reveal">在资源管理器中显示</button>
    ${n.top ? '<button class="menu-item danger" data-a="remove">从媒体库移除（不删除文件）</button>' : ''}`, m => {
    $('[data-a=open]', m)!.onclick = () => { hideCtx(); bridge?.openPath(path); };
    const bg = $('[data-a=bg]', m);
    if (bg) {
      bg.onclick = async () => {
        hideCtx();
        if (S.path && S.path.toLowerCase() === path.toLowerCase()) await bridge?.flushSave();
        try {
          await bgAdd({ path });
          toast(`《${n.name}》排进后台整理了：只做还没做完的步骤，整理完会提示你`);
        } catch (e) { fail(e); }
      };
    }
    $('[data-a=rename]', m)!.onclick = () => { hideCtx(); renameNode(n); };
    $('[data-a=reveal]', m)!.onclick = () => { hideCtx(); api('reveal', { target: path }); };
    const rm = $('[data-a=remove]', m);
    if (rm) {
      rm.onclick = async () => {
        hideCtx();
        loadLibrary((await api('library_remove', { kind: 'file', path })).groups);
      };
    }
  });
}

const FB_DEFAULT = ['transcribe', 'correct', 'translate', 'summary', 'review', 'terms'];

export async function openFolderBg(n: any): Promise<void> {
  let info: any;
  try { info = await api('folder_rule', { path: n.path }); } catch (e) { fail(e); return; }
  const dlg = $<HTMLDialogElement>('#dlgFolderBg')!;
  const rule = info.rule || {};
  const has = new Set(rule.steps || FB_DEFAULT.filter(s => !(info.no_summary && (s === 'summary' || s === 'review'))));
  $('#fbTitle')!.textContent = `整个文件夹排进后台整理：${n.name}`;
  $('#fbInfo')!.textContent = `里面有 ${info.lessons} 节音视频${info.books ? `（另有 ${info.books} 本书 / 文档，步骤不一样，这次不排）` : ''}。`
    + (info.rule ? '下面是上次定的规则，可以改。' : '定好下面的规则，点「开始排队」。');
  $<HTMLInputElement>('#fbAsr')!.checked = has.has('transcribe');
  $<HTMLInputElement>('#fbCorrect')!.checked = has.has('correct');
  $<HTMLInputElement>('#fbTranslate')!.checked = has.has('translate');
  $<HTMLInputElement>('#fbSummary')!.checked = has.has('summary');
  $<HTMLInputElement>('#fbTerms')!.checked = has.has('terms');
  $('#fbTeacher')!.innerHTML = bridge?.teacherOptions(info.teacher || '') || '';
  const lang = rule.lang || (bridge?.teacherById(info.teacher) || {}).lang || S.settings.last_lang || 'zh';
  $$<HTMLInputElement>('input[name=fbLang]').forEach(r => { r.checked = r.value === lang; });
  const fbDbModel = $<HTMLSelectElement>('#fbDbModel')!;
  const fbDbAcct = $<HTMLSelectElement>('#fbDbAcct')!;
  bridge?.fillDbPickers(fbDbModel, fbDbAcct);
  for (const [el, v] of [[fbDbModel, rule.doubao_model], [fbDbAcct, rule.doubao_account]] as Array<[HTMLSelectElement, string]>) {
    if (v && [...el.options].some(o => o.value === v)) el.value = v;
  }
  const fbProv = $<HTMLSelectElement>('#fbProvider')!;
  const fbModelField = $('#fbModelField');
  const fbLocalModel = $<HTMLSelectElement>('#fbLocalModel')!;
  const fbAsrModel = $<HTMLInputElement>('#fbAsrModel')!;
  const cbProvFor = (p: string) => ({ gemini: 'gemini_asr', openai: 'openai_asr', siliconflow: 'siliconflow_asr' } as Record<string, string>)[p] || '';
  fbProv.value = info.asr || '';
  fbProv.dataset.was = info.asr || '';
  const initModel = rule.asr_model || info.asr_model || '';
  fbLocalModel.value = ['auto', 'qwen3_asr', 'sensevoice', 'parakeet_en'].includes(initModel) ? initModel : 'auto';
  fbAsrModel.value = initModel;
  const syncDb = (resetModel = false) => {
    const asrOn = $<HTMLInputElement>('#fbAsr')!.checked;
    const l = $<HTMLInputElement>('input[name=fbLang]:checked')!.value;
    const prov = fbProv.value || (l === 'en' ? S.settings.asr_en : S.settings.asr_zh);
    $('#fbDbField')!.hidden = !asrOn || prov !== 'doubao';
    const cbProv = cbProvFor(fbProv.value);
    const isLocal = fbProv.value === 'local';
    if (fbModelField) fbModelField.hidden = !asrOn || (!isLocal && !cbProv);
    fbLocalModel.hidden = !isLocal;
    fbAsrModel.hidden = !cbProv;
    const cbWrap = fbAsrModel.closest('.cb-wrap') as HTMLElement | null;
    if (cbWrap) cbWrap.hidden = !cbProv;
    if (resetModel) {
      fbLocalModel.value = 'auto';
      fbAsrModel.value = '';
    }
  };
  import('../components/combobox').then(({ attachCombobox }) => {
    attachCombobox(fbAsrModel, { provider: () => cbProvFor(fbProv.value) });
    syncDb(false);
  });
  fbProv.onchange = () => syncDb(true);
  $<HTMLInputElement>('#fbAsr')!.onchange = () => syncDb(false);
  $$<HTMLInputElement>('input[name=fbLang]').forEach(r => { r.onchange = () => syncDb(false); });
  syncDb(false);
  dlg.returnValue = '';
  dlg.showModal();
  dlg.onclose = () => { if (dlg.returnValue === 'ok') startFolderBg(n); };
}

export async function startFolderBg(n: any): Promise<void> {
  const steps: string[] = [];
  if ($<HTMLInputElement>('#fbAsr')!.checked) steps.push('transcribe');
  if ($<HTMLInputElement>('#fbCorrect')!.checked) steps.push('correct');
  if ($<HTMLInputElement>('#fbTranslate')!.checked) steps.push('translate');
  if ($<HTMLInputElement>('#fbSummary')!.checked) steps.push('summary', 'review');
  if ($<HTMLInputElement>('#fbTerms')!.checked) steps.push('terms');
  if (!steps.length) { toast('没有勾选要做的步骤，没有排队', { error: true }); return; }
  const inside = S.path && insideDir(S.path, n.path);
  try {
    if (inside) await bridge?.flushSave();
    const fbProv = $<HTMLSelectElement>('#fbProvider')!;
    const asrNow = fbProv.value;
    const asrWas = fbProv.dataset.was || '';
    const asrModel = asrNow && asrNow !== 'doubao'
      ? (asrNow === 'local' ? $<HTMLSelectElement>('#fbLocalModel')!.value : $<HTMLInputElement>('#fbAsrModel')!.value.trim())
      : '';
    const r = await api('bg_add_folder', Object.assign({
      path: n.path,
      steps,
      lang: $<HTMLInputElement>('input[name=fbLang]:checked')!.value,
      teacher: $<HTMLSelectElement>('#fbTeacher')!.value,
      provider: asrNow,
      asr_model: asrModel,
      doubao_model: $<HTMLSelectElement>('#fbDbModel')!.value,
      doubao_account: $<HTMLSelectElement>('#fbDbAcct')!.value,
    }, asrNow !== asrWas ? { asr: asrNow } : {}));
    applyBg(r.items, r.paused);
    if (!S.bgPaused) pollBg();
    await loadLibrary();
    if (inside) S.noSummary = libNoSummary(S.path!);
    const more = [
      r.done ? `${r.done} 节已经按这个规则整理完` : '',
      r.busy ? `${r.busy} 节本来就在排队或正在整理` : '',
      r.books ? `${r.books} 本书 / 文档不排` : '',
      r.errors ? `${r.errors} 节读不出字幕文件，跳过了（详见日志）` : '',
    ].filter(Boolean).join('，');
    toast(r.added
      ? `「${n.name}」排进后台整理 ${r.added} 节，一节一节做，可以照常看课、校对。${more ? more + '。' : ''}`
      : `「${n.name}」里没有要整理的课${more ? '：' + more : ''}`, { ms: 10000, error: !!r.errors && !r.added });
  } catch (e) { fail(e); }
}

export async function renameNode(n: any, suggested?: string): Promise<boolean> {
  const isDir = n.type === 'folder';
  const cur = isDir ? (n.fname || n.path.split(/[\\/]/).pop()) : n.name;
  const raw = await showPrompt(
    `给这个${isDir ? '文件夹' : '文件'}改名（电脑上的${isDir ? '文件夹' : '文件'}也会改名${isDir ? '' : '，扩展名不变'}）：`,
    suggested || cur,
    { title: '重命名' }
  );
  const name = (raw || '').trim();
  if (!name || name === cur) return false;
  const affected = !!S.path && (S.path.toLowerCase() === n.path.toLowerCase() || (isDir && insideDir(S.path, n.path)));
  if (affected && S.job) { toast('这节课还有任务在进行，等它完成后再改名', { error: true }); return false; }
  const oldOpen = S.path;
  if (affected) { await bridge?.flushSave(); bridge?.releaseMedia(); }
  try {
    const r = await api('rename', { path: n.path, name });
    S.lib = r.groups;
    renderLibrary();
    if (affected) await bridge?.openPath(isDir ? r.path + oldOpen!.slice(n.path.length) : r.path);
    toast('已改名' + (n.clipped || isDir ? '。Obsidian 里已经剪藏的笔记保留原来的文件名' : ''), { ms: 6000 });
    return true;
  } catch (e) {
    fail(e);
    if (affected && oldOpen) await bridge?.openPath(oldOpen);
    return false;
  }
}

export async function addFolder(): Promise<void> {
  try {
    toast('选择窗口里只显示文件夹，看不到里面的文件是正常的：选中要加的文件夹，点「选择文件夹」就行', { ms: 8000 });
    let r = await api('library_add_folder');
    if (r.status === 'cancel') return;
    if (r.status === 'need_merge') {
      const what = [r.children.length ? `文件夹「${r.children.join('」「')}」` : '', r.files ? `${r.files} 个单独加的文件` : ''].filter(Boolean).join('和');
      const merge = await showConfirm(
        `媒体库里已经单独加了它下面的${what}。\n\n确定：合并。按实际层级显示，原来单独加的并进这个文件夹里。\n取消：重复加入。原来的不动，它们会在媒体库里出现两次。`,
        { title: '发现已添加的子项', okText: '合并', cancelText: '重复加入' }
      );
      r = await api('library_add_folder', { path: r.path, merge });
    }
    if (r.status === 'exists') { toast('这个文件夹已经在媒体库里了'); return; }
    if (r.status === 'inside') { toast(`这个文件夹已经在「${r.parent_name}」里面了，展开它就能看到`, { ms: 6000 }); return; }
    loadLibrary(r.groups);
    if (!S.settings.sidebar) savePrefs();
    const got = [r.video ? `视频 ${r.video} 个` : '', r.audio ? `音频 ${r.audio} 个` : '', r.doc ? `文档 ${r.doc} 个` : ''].filter(Boolean).join('、');
    toast(got ? `已加入：${got}` : '这个文件夹里没有找到视频、音频或文档', { ms: 10000 });
  } catch (e) { fail(e); }
}

export async function addFiles(): Promise<void> {
  try {
    const r = await api('library_add_files');
    if (!r.added?.length) return;
    loadLibrary(r.groups);
    toast(`已加入 ${r.added.length} 个文件`);
  } catch (e) { fail(e); }
}

function libDrag(): void {
  const body = $('#libBody');
  if (!body) return;
  let drag: any = null;
  const siblings = (parent: string) => $$('[data-drag]', body).filter(el => el.dataset.parent === parent);
  const clear = () => $$('.drop-before,.drop-after', body).forEach(el => el.classList.remove('drop-before', 'drop-after'));

  body.addEventListener('dragstart', e => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-drag]');
    if (!el || ($<HTMLInputElement>('#libSearch')?.value || '').trim()) { e.preventDefault(); return; }
    drag = { el, path: el.dataset.drag, parent: el.dataset.parent };
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', drag.path);
    }
  });
  body.addEventListener('dragover', e => {
    if (!drag) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-drag]');
    clear();
    if (!el || el === drag.el || el.dataset.parent !== drag.parent) return;
    e.preventDefault();
    e.stopPropagation();
    const r = el.getBoundingClientRect();
    el.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
  });
  body.addEventListener('dragleave', e => { if (!body.contains(e.relatedTarget as Node)) clear(); });
  body.addEventListener('dragend', () => { clear(); drag = null; });
  body.addEventListener('drop', async e => {
    if (!drag) return;
    e.preventDefault();
    e.stopPropagation();
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-drag]');
    const d = drag;
    drag = null;
    const before = el && el.classList.contains('drop-before');
    clear();
    if (!el || el === d.el || el.dataset.parent !== d.parent) return;
    const list = siblings(d.parent).filter(x => x !== d.el);
    list.splice(list.indexOf(el) + (before ? 0 : 1), 0, d.el);
    await libReorder(d, list);
  });
}

export async function libReorder(d: any, list: HTMLElement[]): Promise<void> {
  const top = !d.parent;
  if (!top && d.el.dataset.num === '1') {
    const nums = list.filter(x => x.dataset.num === '1').map(x => x.dataset.drag);
    const now = siblings0(d.parent).filter(x => x.dataset.num === '1').map(x => x.dataset.drag);
    if (nums.join('\n') !== now.join('\n')) {
      const n = libNode(d.path);
      toast('带序号的文件按序号排列。要把它排到这里，请改一下序号', { ms: 9000 });
      if (n) await renameNode(n);
      return;
    }
  }
  const names = list.map(x => top ? x.dataset.drag : x.dataset.fname);
  const all = top ? S.lib : ((libNode(d.parent) || {}).children || []);
  for (const n of all) {
    const name = top ? n.path : n.fname;
    if (name && !list.some(x => x.dataset.drag!.toLowerCase() === n.path.toLowerCase())) names.push(name);
  }
  try { loadLibrary((await api('library_reorder', { parent: d.parent, names })).groups); } catch (e) { fail(e); }
}

export const siblings0 = (parent: string) => $$('[data-drag]', $('#libBody')!).filter(el => el.dataset.parent === parent);

export function bindLibrary(b: LibraryBridge): void {
  bridge = b;
  libDrag();

  $('#libAddFolder')!.onclick = addFolder;
  $('#btnAddFolder2')!.onclick = addFolder;
  $('#libAddFiles')!.onclick = addFiles;
  $('#libRefresh')!.onclick = () => loadLibrary();
  $<HTMLInputElement>('#libSearch')!.oninput = renderLibrary;

  // 筛选芯片
  $('#libFilters')?.addEventListener('click', e => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-filter]');
    if (!btn) return;
    S.libFilter = btn.dataset.filter || 'all';
    $$('#libFilters .filter-chip').forEach(c => c.classList.toggle('active', c === btn));
    renderLibrary();
  });

  // 多选批量排队
  const btnSelect = $('#btnLibSelect');
  if (btnSelect) {
    btnSelect.onclick = () => {
      S.libSelectMode = !S.libSelectMode;
      if (!S.libSelectMode) {
        S.libSelected.clear();
        libSelectedOriginals.clear();
      }
      btnSelect.classList.toggle('active', S.libSelectMode);
      renderLibrary();
    };
  }
  $('#btnLibBatchCancel')?.addEventListener('click', () => {
    S.libSelectMode = false;
    S.libSelected.clear();
    libSelectedOriginals.clear();
    $('#btnLibSelect')?.classList.remove('active');
    renderLibrary();
  });
  $('#btnLibBatchQueue')?.addEventListener('click', async () => {
    pruneLibSelection();
    const keys = [...S.libSelected];
    if (!keys.length) {
      syncBatchBar();
      return;
    }
    const paths = keys.map(k => libSelectedOriginals.get(k) || k);
    let added = 0;
    let skipped = 0;
    const errors: string[] = [];
    let lastRes: any = null;
    if (S.path && paths.some(p => normLibPath(p) === normLibPath(S.path!))) {
      try { await bridge?.flushSave(); } catch (_) {}
    }
    for (const p of paths) {
      if (bgOf(p)) { skipped++; continue; }
      try {
        lastRes = await api('bg_add', { path: p });
        added++;
      } catch (e: any) {
        errors.push(`${p.split(/[\\/]/).pop() || p}：${e?.message || e}`);
      }
    }
    if (lastRes) {
      applyBg(lastRes.items, lastRes.paused);
      if (!lastRes.paused) pollBg();
    }
    S.libSelectMode = false;
    S.libSelected.clear();
    libSelectedOriginals.clear();
    $('#btnLibSelect')?.classList.remove('active');
    renderLibrary();
    if (errors.length && !added) {
      toast(`批量排入失败：${errors[0]}`, { error: true, ms: 7000 });
    } else {
      const tail = [skipped ? `跳过 ${skipped} 项` : '', errors.length ? `失败 ${errors.length} 项` : ''].filter(Boolean).join('，');
      toast(
        `已将 ${added} 项排入后台整理` + (tail ? `（${tail}）` : '') + (lastRes?.paused ? '（队列已暂停）' : ''),
        { error: errors.length > 0, ms: errors.length ? 7000 : 4000 }
      );
    }
  });

  $('#libBody')!.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    const more = target.closest<HTMLElement>('[data-more]');
    if (more) {
      e.stopPropagation();
      const r = more.getBoundingClientRect();
      folderMenu(more.dataset.more!, r.left, r.bottom + 4);
      return;
    }
    const gh = target.closest<HTMLElement>('.lib-ghead');
    if (gh) {
      const n = libNode(gh.dataset.folder!);
      if (n) {
        n.collapsed = !n.collapsed;
        gh.parentElement!.classList.toggle('collapsed', n.collapsed);
        api('library_set', { path: n.path, collapsed: n.collapsed }).catch(() => {});
      }
      return;
    }
    const it = target.closest<HTMLElement>('[data-open]');
    if (!it) return;
    const path = it.dataset.open!;
    if (S.libSelectMode || (e as MouseEvent).ctrlKey) {
      if (!S.libSelectMode) {
        S.libSelectMode = true;
        $('#btnLibSelect')?.classList.add('active');
      }
      const key = normLibPath(path);
      if (S.libSelected.has(key)) {
        S.libSelected.delete(key);
        libSelectedOriginals.delete(key);
      } else {
        S.libSelected.add(key);
        libSelectedOriginals.set(key, path);
      }
      renderLibrary();
      return;
    }
    bridge?.openPath(path);
  });

  $('#libBody')!.addEventListener('contextmenu', e => {
    e.preventDefault();
    const target = e.target as HTMLElement;
    const gh = target.closest<HTMLElement>('.lib-ghead');
    if (gh) { folderMenu(gh.dataset.folder!, (e as MouseEvent).clientX, (e as MouseEvent).clientY); return; }
    const it = target.closest<HTMLElement>('[data-open]');
    if (it) itemMenu(it.dataset.open!, (e as MouseEvent).clientX, (e as MouseEvent).clientY);
  });
}
