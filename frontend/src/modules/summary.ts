import { S } from '../core/state';
import { $, $$, clamp, esc, fmt, safeSetHtml } from '../core/dom';
import { api } from '../core/api';
import { md } from '../core/markdown';
import { showConfirm } from '../components/modal';
import { hideCtx, showCtx } from '../components/contextMenu';
import { fail, toast } from '../components/toast';
import { frameUrl, setShotProp, doubtOf, findIndex, markDirty, save, flushSave } from './subtitles';
import { openShotEdit } from './shotedit';

export interface SummaryBridge {
  syncLibFromDoc: () => void;
  updateButtons: () => void;
  loadLibrary: () => Promise<any>;
  seek: (t: number, play?: boolean) => void;
  runSteps: (steps: string[], label: string, opts?: any) => Promise<any>;
  renderDoc: () => void;
  stepResult: (res: any, name: string) => any;
  stageOf: (task: any, name: string) => any;
  reviewToast: (out: any) => void;
  liveView: () => any;
  ttsPauseSummaryEdit?: (box: HTMLElement) => void;
  ttsResumeSummaryEdit?: () => void;
  ttsBeforeSummaryRender?: (box: HTMLElement) => any;
  ttsAfterSummaryRender?: (pb: any) => void;
}

let bridge: SummaryBridge | null = null;
export let summaryEditing = false;

export const FIG_LINE = /^\s*!\[\[\s*画面\s*\d{1,2}:\d{2}(?::\d{2})?\s*\]\]\s*$/;
const TS_T = String.raw`\d{1,2}:\d{2}(?::\d{2})?`;
const TS_ONE = String.raw`\[${TS_T}(?:\s*[-–—~～]\s*${TS_T})?\]`;
const TS_RUN = String.raw`${TS_ONE}(?:\s*[-–—~～至到、,，]\s*${TS_ONE})*`;
const TS_STRIP = new RegExp(String.raw`[（(]\s*(?:${TS_RUN}|${TS_T}(?:\s*[-–—~～、,，]\s*${TS_T})*)\s*[）)]|[ \t]*${TS_RUN}`, 'g');

export function stripTs(text: string): string {
  let fence = false;
  return String(text || '').split('\n').map(l => {
    if (/^\s*(```|~~~)/.test(l)) { fence = !fence; return l; }
    return fence || FIG_LINE.test(l) ? l : l.replace(TS_STRIP, '').replace(/[ \t]+$/, '');
  }).join('\n');
}

export function isSummaryEditing(): boolean {
  return summaryEditing;
}

export function showLightbox(url: string): void {
  if (!url) return;
  const lb = document.createElement('div');
  lb.className = 'lightbox';
  const img = document.createElement('img');
  img.src = url;
  img.alt = '';
  lb.appendChild(img);
  lb.onclick = () => lb.remove();
  document.body.appendChild(lb);
}

export function figTime(line: string): number | null {
  const m = String(line || '').match(/^\s*!\[\[\s*画面\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*\]\]\s*$/);
  if (!m) return null;
  const parts = m[1].split(':').map(Number);
  return parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1];
}

const figShot = (t: number) =>
  (S.doc.frames || []).filter((f: any) => Math.abs(f.t - t) <= 3).sort((a: any, b: any) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];

const REDRAW_LABEL = 'AI辅助理解图｜根据老师讲解和画面整理，非原画面';

function redrawHTML(r: any): string {
  if (!r || !r.code) return '';
  if (r.kind === 'svg') return `<img class="redraw-svg" alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(r.code)}">`;
  return `<pre class="redraw-code" title="流程图代码：剪藏到 Obsidian 后会显示成图">${esc(r.code)}</pre>`;
}

export function hydrateFigures(root: HTMLElement): void {
  if (!S.path) return;
  $$('[data-ft]', root).forEach(fig => {
    const t = +(fig.dataset.ft || 0);
    const img = fig.querySelector('img');
    if (!img) return;
    const shot = figShot(t);
    if (shot && shot.redraw && shot.redraw.code) {
      img.outerHTML = redrawHTML(shot.redraw);
      fig.querySelector('figcaption')?.insertAdjacentHTML('beforeend', `　<b>${REDRAW_LABEL}</b>${shot.redraw.kind === 'mermaid' ? '（流程图，剪藏到 Obsidian 后显示成图）' : ''}`);
      return;
    }
    const e = (S.doc.fig_edits || {})[String(t)] || {};
    if (e.w) fig.style.maxWidth = e.w + 'px';
    frameUrl(shot ? shot.t : t, false, e.crop, e.marks).then(u => { if (u) img.src = u; }).catch(() => {});
  });
}

function setFigEdit(t: number, k: string, v: any): void {
  const key = String(t);
  const all = (S.doc.fig_edits = S.doc.fig_edits || {});
  const e = setShotProp(all[key] || {}, k, v);
  if (Object.keys(e).length) all[key] = e;
  else delete all[key];
}

async function exportShot(kind: 'copy' | 'save', t: number, edit: any): Promise<void> {
  edit = edit || {};
  const body = { path: S.path, t, crop: edit.crop || null, marks: edit.marks || null };
  try {
    if (kind === 'copy') {
      await api('shot_copy', body);
      toast('已复制到剪贴板，可以直接粘贴');
    } else {
      const r = await api('shot_save', Object.assign(body, { name: `${(S.doc && S.doc.title) || '截图'}_${fmt(t).replace(/:/g, '-')}` }));
      if (r.path) toast('已保存：' + r.path);
    }
  } catch (e) { fail(e); }
}

const SIZE_PRESETS: Array<[string, number]> = [['小', 240], ['中', 400], ['大', 600], ['自动', 0]];

export function openSizeMenu(btn: HTMLElement, { w, cur, set, all }: { w: number | null; cur: number; set: (v: number | null) => void; all: (v: number | null) => void }): void {
  const r = btn.getBoundingClientRect();
  const val = w || clamp(Math.round((cur || 480) / 10) * 10, 120, 960);
  showCtx(r.left, r.bottom + 4, `<div class="menu-label">显示大小（拖动滑块，图马上跟着变）</div>
    <div class="size-row"><input type="range" data-a="w" min="120" max="960" step="10" value="${val}"><span data-a="lab"></span></div>
    <div class="size-presets">${SIZE_PRESETS.map(([n, v]) => `<button data-p="${v}">${n}</button>`).join('')}</div>
    <button class="menu-item" data-a="all">这节课的图都用这个大小</button>`, m => {
    let now = w || null;
    const show = () => {
      $('[data-a=lab]', m)!.textContent = now ? `${now} 像素宽` : '自动';
      $$('[data-p]', m).forEach(b => b.classList.toggle('on', +(b.dataset.p || 0) === (now || 0)));
    };
    const pick = (v: number) => {
      now = v || null;
      if (now) $<HTMLInputElement>('[data-a=w]', m)!.value = String(now);
      set(now);
      markDirty();
      show();
    };
    $<HTMLInputElement>('[data-a=w]', m)!.oninput = e => pick(+(e.target as HTMLInputElement).value);
    $$('[data-p]', m).forEach(b => (b as HTMLElement).onclick = () => pick(+(b.dataset.p || 0)));
    $('[data-a=all]', m)!.onclick = () => {
      hideCtx();
      all(now);
      markDirty();
      toast(now ? `这节课的图都改成 ${now} 像素宽了` : '这节课的图都恢复成原来的大小了');
    };
    show();
  });
}

export function sizeAllShots(w: number | null): void {
  const ts = new Set((S.doc.summary || '').split('\n').map(figTime).filter((t: number | null) => t !== null) as number[]);
  ts.forEach(t => setFigEdit(t, 'w', w));
  (S.doc.sub_shots || []).forEach((x: any) => setShotProp(x, 'w', w));
  renderSummary();
  (window as any).placeSubShots?.();
  (window as any).refollowActiveCue?.();
}

export function renderSummaryStale(): void {
  const n = S.summaryChanges || 0;
  const show = !!(S.doc && S.mode !== 'book' && (S.doc.summary || '').trim() && S.summaryOutdated);
  const el = $('#summaryStale');
  if (el) el.hidden = !show;
  if (show) {
    $('#summaryStaleText')!.textContent = `生成课程重点之后，字幕又改了 ${n} 句，重点里可能还是改之前的说法。建议重新生成（不另花钱，约 1～2 分钟）。`;
  }
  bridge?.syncLibFromDoc();
}

function refreshCoverage(): void {
  const doc = S.doc;
  if (!doc || !(doc.summary || '').trim()) return;
  api('coverage', { doc: { segments: doc.segments, summary: doc.summary } }).then(r => {
    if (S.doc !== doc || S.chatAbort) return;
    const gaps = r.gaps.length ? `，有 ${r.gaps.length} 段没有出处（如 ${r.gaps.slice(0, 3).map((g: any) => fmt(g[0])).join('、')}）` : '';
    $('#summaryHint')!.textContent = `字幕被引用约 ${Math.round(r.ratio * 100)}%${gaps}；可以编辑，剪藏时放在笔记上半部分`;
  }).catch(() => {});
}

let sumToolsEl: HTMLElement | null = null;
let sumToolsBlock: HTMLElement | null = null;

function hideSumTools(): void {
  if (sumToolsEl) sumToolsEl.hidden = true;
  sumToolsBlock = null;
}

export function renderSummary(preservePlayback = false): void {
  const box = $('#summaryBox');
  if (!box) return;
  const playback = preservePlayback ? bridge?.ttsBeforeSummaryRender?.(box) : null;
  const s = S.doc && S.doc.summary;
  S.sumEditing = false;
  hideSumTools();
  if (s) {
    safeSetHtml(box, md(s, { lines: true }));
  } else {
    box.innerHTML = `<div class="ai-empty">生成字幕后，点「生成课程重点」：<br>AI 按老师这节课的知识体系整理重点，每条标出处时间，<br>再自动对照字幕查漏补缺；剪藏时放在笔记的上半部分。</div>`;
  }
  $('#btnSummary')!.textContent = s ? '重新生成' : '生成课程重点';
  $<HTMLButtonElement>('#btnCopySummary')!.disabled = !s;
  $<HTMLButtonElement>('#btnEditSummary')!.disabled = !S.doc;
  $('#summaryHint')!.textContent = s ? '可以编辑；剪藏时放在笔记上半部分' : '';
  renderSummaryStale();
  bridge?.updateButtons();
  if (s) refreshCoverage();
  hydrateFigures(box);
  $$('.shot-fig', box).forEach((fig, n) => fig.querySelector('figcaption')?.insertAdjacentHTML('beforeend',
    `<span class="fig-tools tts-skip" data-n="${n}"><button data-sf="drag" title="拖动图片到其他位置">⠿ 拖动</button><button data-sf="up" title="挪到上一条重点前面">↑ 上移</button><button data-sf="down" title="挪到下一条重点后面">↓ 下移</button>${fig.querySelector('.redraw-svg, .redraw-code') ? '' : '<button data-sf="edit" title="编辑截图">✏ 编辑</button><button data-sf="copy" title="复制这张截图到剪贴板">复制</button><button data-sf="save" title="另存为这张截图">另存为</button>'}${fig.querySelector('.redraw-code') ? '' : '<button data-sf="size" title="调整大小">⇲ 大小</button>'}<button data-sf="del" title="从课程重点里删掉这张图">删除</button></span>`));
  if (playback) bridge?.ttsAfterSummaryRender?.(playback);
}

function keepSumViewport(box: HTMLElement, fn: () => void, skipRange?: [number, number]): void {
  const bounds = box.getBoundingClientRect();
  const lines = (S.doc?.summary || '').split('\n');
  const anchors = $$<HTMLElement>('[data-l]', box).map(el => {
    const spec = (el.dataset.l || '').split('-').map(Number);
    const start = spec[0] ?? 0, end = spec[1] ?? start;
    const rect = el.getBoundingClientRect();
    return { el, start, end, top: rect.top, bottom: rect.bottom, text: lines.slice(start, end + 1).join('\n') };
  }).filter(a => a.text && a.bottom > bounds.top && a.top < bounds.bottom
    && (!skipRange || a.end < skipRange[0] || a.start > skipRange[1]))
    .sort((a, b) => a.top - b.top);
  const st0 = box.scrollTop;
  fn();
  const curLines = (S.doc?.summary || '').split('\n');
  const curBlocks = sumBlocks(S.doc?.summary || '');
  const findAfter = (): HTMLElement | null => {
    for (const anchor of anchors) {
      const ranges = curBlocks.filter(bk => curLines.slice(bk.a, bk.b + 1).join('\n') === anchor.text);
      ranges.sort((x, y) => Math.abs(x.a - anchor.start) - Math.abs(y.a - anchor.start));
      for (const bk of ranges) {
        const nodes = $$<HTMLElement>(`[data-l^="${bk.a}-"]`, box);
        const match = nodes.find(n => n.tagName === anchor.el.tagName) || nodes[0];
        if (match) return match;
      }
    }
    return null;
  };
  let targetAnchor: typeof anchors[0] | null = null;
  for (const anchor of anchors) {
    const ranges = curBlocks.filter(bk => curLines.slice(bk.a, bk.b + 1).join('\n') === anchor.text);
    if (ranges.length) { targetAnchor = anchor; break; }
  }
  const behavior = box.style.scrollBehavior;
  const align = () => {
    const after = findAfter();
    box.style.scrollBehavior = 'auto';
    if (after && after.isConnected && targetAnchor) box.scrollTop += after.getBoundingClientRect().top - targetAnchor.top;
    else box.scrollTop = st0;
    box.style.scrollBehavior = behavior;
  };
  align();
  const pending = $$<HTMLImageElement>('img', box).filter(img => !img.complete || !img.naturalWidth);
  if (!pending.length) return;
  let left = pending.length;
  let active = true;
  let timer: any;
  const cleanup = () => {
    if (!active) return;
    active = false;
    clearTimeout(timer);
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(ev => box.removeEventListener(ev, onUser));
    pending.forEach(img => { img.removeEventListener('load', onLoad); img.removeEventListener('error', onLoad); });
  };
  const onUser = () => cleanup();
  const onLoad = () => {
    if (!active) return;
    align();
    if (!--left) cleanup();
  };
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(ev => box.addEventListener(ev, onUser, { passive: true }));
  pending.forEach(img => {
    img.addEventListener('load', onLoad, { once: true });
    img.addEventListener('error', onLoad, { once: true });
  });
  timer = setTimeout(cleanup, 1200);
}

function sumBlocks(mdText: string): Array<{ a: number; b: number; lines: string[]; kind: string; text: string }> {
  const lines = String(mdText || '').split('\n');
  const blocks: any[] = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (/^\s*```/.test(l)) {
      const a = i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) i++;
      if (i < lines.length) i++;
      blocks.push({ a, b: i - 1, lines: lines.slice(a, i), kind: 'code', text: '' });
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] || '')) {
      const a = i; i += 2;
      while (i < lines.length && /^\s*\|/.test(lines[i])) i++;
      blocks.push({ a, b: i - 1, lines: lines.slice(a, i), kind: 'table', text: lines.slice(a, i).join('\n') });
      continue;
    }
    if (FIG_LINE.test(l)) { blocks.push({ a: i, b: i, lines: [l], kind: 'fig', text: '' }); i++; continue; }
    if (/^\s*#{1,6}\s+/.test(l)) { blocks.push({ a: i, b: i, lines: [l], kind: 'head', text: l }); i++; continue; }
    if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(l)) {
      const a = i++;
      while (i < lines.length && lines[i].trim() && !/^\s*(?:[-*+]|\d+[.)])\s+|^\s*#{1,6}\s+|^\s*```|^\s*>/.test(lines[i]) && !FIG_LINE.test(lines[i])) i++;
      blocks.push({ a, b: i - 1, lines: lines.slice(a, i), kind: 'list', text: lines.slice(a, i).join('\n') });
      continue;
    }
    const a = i++;
    while (i < lines.length && lines[i].trim() && !/^\s*(?:[-*+]|\d+[.)])\s+|^\s*#{1,6}\s+|^\s*```|^\s*>/.test(lines[i]) && !FIG_LINE.test(lines[i])) i++;
    blocks.push({ a, b: i - 1, lines: lines.slice(a, i), kind: 'para', text: lines.slice(a, i).join('\n') });
  }
  return blocks;
}

function sumBlockTimes(text: string): number[] {
  const out: number[] = [];
  for (const m of String(text || '').matchAll(/\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?/g)) {
    const parts = m[1].split(':').map(Number);
    if (!parts.some(isNaN)) out.push(parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1]);
  }
  return out;
}

function sumAnchor(mdText: string, t: number): number {
  const lines = String(mdText || '').split('\n');
  let best = -1;
  let bestAt = -1;
  sumBlocks(mdText).forEach(b => {
    const ts = sumBlockTimes(b.text).filter(x => x <= t + 2);
    if (ts.length && Math.max(...ts) >= best) {
      best = Math.max(...ts);
      bestAt = b.b;
    }
  });
  return bestAt >= 0 ? bestAt + 1 : lines.length;
}

function joinBlocks(blocks: Array<{ lines: string[]; kind?: string }>): string {
  const out: string[] = [];
  blocks.forEach((b, k) => {
    if (k) {
      const prev = blocks[k - 1];
      const bothList = prev.kind === 'list' && b.kind === 'list';
      if (!bothList) out.push('');
    }
    out.push(...b.lines);
  });
  return out.join('\n');
}

export function pushSumUndo(): void {
  if (!S.doc) return;
  S.sumUndo = S.sumUndo || [];
  S.sumUndo.push({ summary: S.doc.summary || '', sum_shots: (S.doc.sum_shots || []).slice() });
  if (S.sumUndo.length > 40) S.sumUndo.shift();
  S.sumRedo = [];
  S.undoTarget = 'sum';
}

const ITEM_RE = /^(\s*)([-*+]|\d+[.)])(\s+)(.*)$/;
const HEAD_RE = /^(#{1,6})\s+(.*)$/;
const lineW = (s: string) => (String(s).match(/^\s*/)?.[0] || '').replace(/\t/g, '    ').length;
const sumKind = (el: HTMLElement | null) => !el ? 'other' : el.tagName === 'LI' ? 'item' : /^H[1-6]$/.test(el.tagName) ? 'head' : 'other';

function sumUnitEnd(lines: string[], l0: number, kind: string, l1: number): number {
  if (kind === 'item') {
    const w = lineW(lines[l0] || '');
    let end = l0, j = l0 + 1;
    while (j < lines.length) {
      if (!lines[j].trim()) {
        let k = j;
        while (k < lines.length && !lines[k].trim()) k++;
        if (k < lines.length && lineW(lines[k]) > w) { j = k; continue; }
        break;
      }
      if (lineW(lines[j]) > w) { end = j; j++; } else break;
    }
    return end;
  }
  if (kind === 'head') {
    const hm = (lines[l0] || '').match(HEAD_RE);
    const h = hm ? hm[1].length : 2;
    let j = l0 + 1;
    while (j < lines.length) {
      const m = lines[j].match(HEAD_RE);
      if (m && m[1].length <= h) break;
      j++;
    }
    j--;
    while (j > l0 && !lines[j].trim()) j--;
    return j;
  }
  return l1;
}

const prevNonBlank = (lines: string[], i: number) => { while (i >= 0 && !lines[i].trim()) i--; return i; };
const nextNonBlank = (lines: string[], i: number) => { while (i < lines.length && !lines[i].trim()) i++; return i; };

function prevSibling(lines: string[], l0: number): number {
  const w = lineW(lines[l0] || '');
  for (let k = l0 - 1; k >= 0; k--) {
    if (!lines[k].trim()) continue;
    const lw = lineW(lines[k]);
    if (lw > w) continue;
    return lw === w && ITEM_RE.test(lines[k]) ? k : -1;
  }
  return -1;
}

function nextSibling(lines: string[], e0: number, w: number): number {
  for (let k = e0 + 1; k < lines.length; k++) {
    if (!lines[k].trim()) continue;
    const lw = lineW(lines[k]);
    if (lw > w) continue;
    return lw === w && ITEM_RE.test(lines[k]) ? k : -1;
  }
  return -1;
}

function swapRanges(lines: string[], a0: number, a1: number, b0: number, b1: number): string[] {
  const A = lines.slice(a0, a1 + 1), gap = lines.slice(a1 + 1, b0), B = lines.slice(b0, b1 + 1);
  return [...lines.slice(0, a0), ...B, ...gap, ...A, ...lines.slice(b1 + 1)];
}

function indentLines(lines: string[], l0: number, dir: number): string[] | string {
  const e0 = sumUnitEnd(lines, l0, 'item', l0), w = lineW(lines[l0] || '');
  let to: number;
  if (dir > 0) {
    const k = prevSibling(lines, l0);
    if (k < 0) return '上面没有同一级的条目，不能再缩进';
    const m = lines[k].match(ITEM_RE)!;
    to = lineW(lines[k]) + m[2].length + m[3].length;
  } else {
    if (!w) return '已经是最外一级了';
    let k = l0 - 1;
    while (k >= 0 && !(lines[k].trim() && lineW(lines[k]) < w && ITEM_RE.test(lines[k]))) k--;
    to = k >= 0 ? lineW(lines[k]) : 0;
  }
  const d = to - w, out = lines.slice();
  for (let j = l0; j <= e0; j++) {
    if (!out[j].trim()) continue;
    if (d >= 0) out[j] = ' '.repeat(d) + out[j];
    else {
      let cut = 0, rem = -d;
      while (cut < out[j].length && rem > 0 && (out[j][cut] === ' ' || out[j][cut] === '\t')) {
        rem -= out[j][cut] === '\t' ? 4 : 1;
        cut++;
      }
      out[j] = out[j].slice(cut);
    }
  }
  return out;
}

function sumMove(l0: number, l1: number, kind: string, dir: number): void {
  const box = $('#summaryBox')!;
  const lines = (S.doc.summary || '').split('\n');
  const e0 = sumUnitEnd(lines, l0, kind, l1);
  let out: string[] | null = null;
  if (kind === 'head') {
    const h = (lines[l0].match(HEAD_RE)?.[1] || '##').length;
    if (dir < 0) {
      let k = l0 - 1;
      while (k >= 0 && !(HEAD_RE.test(lines[k]) && lines[k].match(HEAD_RE)![1].length <= h)) k--;
      if (k >= 0 && lines[k].match(HEAD_RE)![1].length === h) out = swapRanges(lines, k, prevNonBlank(lines, l0 - 1), l0, e0);
    } else {
      const k = nextNonBlank(lines, e0 + 1);
      const m = k < lines.length ? lines[k].match(HEAD_RE) : null;
      if (m && m[1].length === h) out = swapRanges(lines, l0, e0, k, sumUnitEnd(lines, k, 'head', k));
    }
    if (!out) { toast(dir < 0 ? '这一节已经是同一级里的第一节了' : '这一节已经是同一级里的最后一节了'); return; }
  } else if (kind === 'item') {
    const w = lineW(lines[l0] || '');
    if (dir < 0) {
      const k = prevSibling(lines, l0);
      if (k >= 0) out = swapRanges(lines, k, prevNonBlank(lines, l0 - 1), l0, e0);
      else if (w === 0) {
        const p = prevNonBlank(lines, l0 - 1);
        if (p >= 0) {
          const bk = sumBlocks(S.doc.summary || '').find(x => x.a <= p && p <= x.b);
          const pa = bk ? bk.a : p;
          out = swapRanges(lines, pa, p, l0, e0);
        }
      }
    } else {
      const k = nextSibling(lines, e0, w);
      if (k >= 0) out = swapRanges(lines, l0, e0, k, sumUnitEnd(lines, k, 'item', k));
      else if (w === 0) {
        const n = nextNonBlank(lines, e0 + 1);
        if (n < lines.length) {
          const bk = sumBlocks(S.doc.summary || '').find(x => x.a <= n && n <= x.b);
          const nb = bk ? bk.b : n;
          out = swapRanges(lines, l0, e0, n, nb);
        }
      }
    }
    if (!out) { toast(dir < 0 ? '已经是第一条了' : '已经是最后一条了'); return; }
  } else {
    const blocks = sumBlocks(S.doc.summary || '');
    const bi = blocks.findIndex(x => x.a === l0 && x.b === l1);
    const bj = bi + dir;
    if (bi < 0 || bj < 0 || bj >= blocks.length) { toast(dir < 0 ? '已经在最前面了' : '已经在最后面了'); return; }
    [blocks[bi], blocks[bj]] = [blocks[bj], blocks[bi]];
    out = joinBlocks(blocks).split('\n');
  }
  keepSumViewport(box, () => {
    pushSumUndo();
    S.doc.summary = sumTidy(out!);
    markDirty();
    renderSummary(true);
  }, [l0, e0]);
}

function sumMerge(l0: number): void {
  const box = $('#summaryBox')!;
  const lines = (S.doc.summary || '').split('\n');
  const k = prevSibling(lines, l0);
  if (k < 0) { toast('上面没有同一级的条目，不能合并'); return; }
  const prev = lines[k].replace(/\s+$/, '');
  const cur = (lines[l0].match(ITEM_RE)?.[4] || '').trim();
  const join = /[。！？；…．.!?;：:）)】」』"”\]]$/.test(prev) ? '' : '；';
  keepSumViewport(box, () => {
    pushSumUndo();
    lines[k] = prev + join + cur;
    lines.splice(l0, 1);
    S.doc.summary = sumTidy(lines);
    markDirty();
    renderSummary(true);
    toast('已经并到上一条');
  }, [k, l0]);
}

function sumIndent(l0: number, dir: number): void {
  const out = indentLines((S.doc.summary || '').split('\n'), l0, dir);
  if (typeof out === 'string') { toast(out); return; }
  pushSumUndo();
  S.doc.summary = out.join('\n');
  markDirty();
  renderSummary(true);
}

export function sumUndo(): boolean {
  if (!S.doc || !(S.sumUndo || []).length) return false;
  const prev = S.sumUndo.pop();
  S.sumRedo = S.sumRedo || [];
  S.sumRedo.push({ summary: S.doc.summary || '', sum_shots: (S.doc.sum_shots || []).slice() });
  if (S.sumRedo.length > 40) S.sumRedo.shift();
  const box = $('#summaryBox')!;
  const apply = () => {
    if (typeof prev === 'string') {
      S.doc.summary = prev;
    } else if (prev) {
      S.doc.summary = prev.summary;
      if (Array.isArray(prev.sum_shots)) S.doc.sum_shots = prev.sum_shots;
    }
    if (summaryEditing) $<HTMLTextAreaElement>('#summaryEdit')!.value = S.doc.summary;
    else renderSummary(true);
    markDirty();
  };
  if (summaryEditing) apply();
  else keepSumViewport(box, apply);
  S.undoTarget = 'sum';
  toast('已撤销课程重点的修改');
  return true;
}

export function sumRedo(): boolean {
  if (!S.doc || !(S.sumRedo || []).length) return false;
  const next = S.sumRedo.pop();
  S.sumUndo = S.sumUndo || [];
  S.sumUndo.push({ summary: S.doc.summary || '', sum_shots: (S.doc.sum_shots || []).slice() });
  if (S.sumUndo.length > 40) S.sumUndo.shift();
  const box = $('#summaryBox')!;
  const apply = () => {
    if (typeof next === 'string') {
      S.doc.summary = next;
    } else if (next) {
      S.doc.summary = next.summary;
      if (Array.isArray(next.sum_shots)) S.doc.sum_shots = next.sum_shots;
    }
    if (summaryEditing) $<HTMLTextAreaElement>('#summaryEdit')!.value = S.doc.summary;
    else renderSummary(true);
    markDirty();
  };
  if (summaryEditing) apply();
  else keepSumViewport(box, apply);
  S.undoTarget = 'sum';
  toast('已重做课程重点的修改');
  return true;
}

export function sumDelete(l0: number, l1: number, kind?: string): void {
  if (!S.doc) return;
  const box = $('#summaryBox')!;
  const lines = (S.doc.summary || '').split('\n');
  const k = kind || 'other';
  const end = k === 'item' ? sumUnitEnd(lines, l0, 'item', l1) : k === 'head' ? l0 : l1;
  keepSumViewport(box, () => {
    pushSumUndo();
    lines.splice(l0, end - l0 + 1);
    S.doc.summary = sumTidy(lines);
    markDirty();
    renderSummary(true);
  }, [l0, end]);
  toast(k === 'head' ? '已删除这个小标题（下面的内容留着，并到上一节）' : '已删除');
}

function insertSumShot(): void {
  const v = $<HTMLVideoElement>('#video')!;
  if (!S.doc || !(S.doc.summary || '').trim() || !v.getAttribute('src')) return;
  if (!S.info || !S.info.has_video) { toast('这是音频，没有画面可以截'); return; }
  v.pause();
  const t = +v.currentTime.toFixed(2);
  const tag = `![[画面 ${fmt(t)}]]`;
  if (summaryEditing) {
    const ta = $<HTMLTextAreaElement>('#summaryEdit')!;
    const pos = ta.selectionStart ?? ta.value.length;
    const nl = ta.value.indexOf('\n', pos);
    const at = nl < 0 ? ta.value.length : nl;
    const before = ta.value.slice(0, at);
    const after = ta.value.slice(at);
    ta.value = before + (before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '') + tag + (after ? '\n\n' + after.replace(/^\n+/, '') : '');
    S.doc.summary = ta.value;
    S.doc.sum_shots = S.doc.sum_shots || [];
    if (!S.doc.sum_shots.some((x: number) => Math.abs(x - t) < 0.5)) S.doc.sum_shots.push(t);
    markDirty();
    toast('截图插进去了；点「完成编辑」就能看到');
    return;
  }
  const blocks = sumBlocks(S.doc.summary || '');
  const near = blocks.findIndex(b => { const ft = figTime(b.lines[0]); return ft !== null && Math.abs(ft - t) < 0.5; });
  if (near >= 0) { toast('这个时间已经插过一张了'); return; }
  const lines = (S.doc.summary || '').split('\n');
  const at = sumAnchor(S.doc.summary || '', t);
  pushSumUndo();
  const ins = (at > 0 && lines[at - 1].trim() ? [''] : []).concat([tag], at < lines.length && lines[at].trim() ? [''] : []);
  lines.splice(at, 0, ...ins);
  S.doc.summary = lines.join('\n');
  S.doc.sum_shots = S.doc.sum_shots || [];
  if (!S.doc.sum_shots.some((x: number) => Math.abs(x - t) < 0.5)) S.doc.sum_shots.push(t);
  renderSummary();
  markDirty();
  const fig = $$('#summaryBox .shot-fig').find(f => Math.abs(+(f.dataset.ft || 0) - t) < 0.1);
  if (fig) fig.scrollIntoView({ block: 'nearest' });
  toast('截图插进课程重点了；位置不对可以拖动图下的「拖动」或点「上移 / 下移」', { ms: 5000 });
}

export async function moveSumShot(n: number, act: string): Promise<void> {
  if (!S.doc || !(S.doc.summary || '').trim()) return;
  const blocks = sumBlocks(S.doc.summary);
  const figs = blocks.map((b, i) => b.kind === 'fig' ? i : -1).filter(i => i >= 0);
  const bi = figs[n];
  if (bi == null) return;
  const t = figTime(blocks[bi].lines[0]);
  if (act === 'copy' || act === 'save') {
    const s = t != null ? figShot(t) : null;
    const e = t != null ? (S.doc.fig_edits || {})[String(t)] : null;
    await exportShot(act, s ? s.t : t!, e);
    return;
  }
  if (act === 'edit') {
    if (t == null) return;
    const s = figShot(t);
    const edit = (S.doc.fig_edits || {})[String(t)] || {};
    const r = await openShotEdit(s ? s.t : t, edit);
    if (r) {
      setFigEdit(t, 'crop', r.crop);
      setFigEdit(t, 'marks', r.marks);
      renderSummary();
      markDirty();
    }
    return;
  }
  const box = $('#summaryBox')!;
  if (act === 'del') {
    if (!(await showConfirm('从课程重点里删掉这张图？', { okText: '删除', danger: true }))) return;
    keepSumViewport(box, () => {
      pushSumUndo();
      blocks.splice(bi, 1);
      if (t != null && S.doc.sum_shots) S.doc.sum_shots = S.doc.sum_shots.filter((x: number) => Math.abs(x - t) >= 0.5);
      S.doc.summary = joinBlocks(blocks);
      renderSummary(true);
      markDirty();
    }, [blocks[bi].a, blocks[bi].b]);
    return;
  }
  const bj = act === 'up' ? bi - 1 : bi + 1;
  if (bj < 0 || bj >= blocks.length) { toast(act === 'up' ? '已经在最前面了' : '已经在最后面了'); return; }
  keepSumViewport(box, () => {
    pushSumUndo();
    [blocks[bi], blocks[bj]] = [blocks[bj], blocks[bi]];
    S.doc.summary = joinBlocks(blocks);
    renderSummary(true);
    markDirty();
  }, [blocks[bi].a, blocks[bi].b]);
}

export function toggleSummaryEdit(on?: boolean): void {
  summaryEditing = on ?? !summaryEditing;
  if (summaryEditing) bridge?.ttsPauseSummaryEdit?.($('#summaryBox')!);
  $('#summaryEdit')!.hidden = !summaryEditing;
  $('#summaryBox')!.hidden = summaryEditing;
  $('#summaryFormatBar')!.hidden = !summaryEditing;
  $('#btnEditSummary')!.textContent = summaryEditing ? '完成编辑' : '编辑';
  $('#btnEditSummary')!.classList.toggle('primary', summaryEditing);
  if (summaryEditing) {
    pushSumUndo();
    $<HTMLTextAreaElement>('#summaryEdit')!.value = S.doc.summary || '';
    $<HTMLTextAreaElement>('#summaryEdit')!.focus();
  } else {
    renderSummary(true);
    bridge?.ttsResumeSummaryEdit?.();
  }
}

export function applySummaryFormat(action: string, ta: HTMLTextAreaElement = $<HTMLTextAreaElement>('#summaryEdit')!): void {
  const value = ta.value;
  const start = ta.selectionStart;
  const end = ta.selectionEnd;
  let next = value;
  let selStart = start;
  let selEnd = end;
  if (action === 'bold' || action === 'italic') {
    const mark = action === 'bold' ? '**' : '*';
    if (start === end) {
      const sample = '文字';
      const wrap = mark + sample + mark;
      next = value.slice(0, start) + wrap + value.slice(end);
      selStart = start + mark.length;
      selEnd = selStart + sample.length;
    } else {
      const selected = value.slice(start, end);
      const inside = selected.startsWith(mark) && selected.endsWith(mark) && selected.length >= mark.length * 2;
      const outside = start >= mark.length && value.slice(start - mark.length, start) === mark
        && value.slice(end, end + mark.length) === mark
        && (mark !== '*' || (value[start - 2] !== '*' && value[end + 1] !== '*'));
      if (inside) {
        const rep = selected.slice(mark.length, -mark.length);
        next = value.slice(0, start) + rep + value.slice(end);
        selStart = start;
        selEnd = start + rep.length;
      } else if (outside) {
        next = value.slice(0, start - mark.length) + selected + value.slice(end + mark.length);
        selStart = start - mark.length;
        selEnd = end - mark.length;
      } else {
        next = value.slice(0, start) + mark + selected + mark + value.slice(end);
        selStart = start + mark.length;
        selEnd = end + mark.length;
      }
    }
  } else {
    const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const rawEnd = value.indexOf('\n', end);
    const lineEnd = rawEnd < 0 ? value.length : rawEnd;
    const lines = value.slice(lineStart, lineEnd).split('\n');
    const toggle = (re: RegExp, add: (line: string, i: number) => string) => {
      const all = lines.every(l => !l.trim() || re.test(l));
      return lines.map((l, i) => !l.trim() ? l : (all ? l.replace(re, '') : add(l, i))).join('\n');
    };
    const stripHead = (l: string) => l.replace(/^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+|\d+[.)]\s+)/, '');
    let rep = lines.join('\n');
    if (action === 'h2') rep = toggle(/^\s*##\s+/, l => '## ' + stripHead(l));
    else if (action === 'h3') rep = toggle(/^\s*###\s+/, l => '### ' + stripHead(l));
    else if (action === 'ul') rep = toggle(/^\s*[-*+]\s+/, l => '- ' + stripHead(l));
    else if (action === 'ol') rep = toggle(/^\s*\d+[.)]\s+/, (l, i) => `${i + 1}. ` + stripHead(l));
    else if (action === 'quote') rep = toggle(/^\s*>\s?/, l => '> ' + stripHead(l));
    next = value.slice(0, lineStart) + rep + value.slice(lineEnd);
    selStart = lineStart;
    selEnd = lineStart + rep.length;
  }
  ta.value = next;
  ta.focus();
  ta.setSelectionRange(selStart, selEnd);
  if (ta.id === 'summaryEdit' && S.doc) { S.doc.summary = ta.value; markDirty(); }
  else ta.dispatchEvent(new Event('input', { bubbles: true }));
}

export function openSumEditor(block: HTMLElement, isNew = false, split = false, init?: string, caret?: number, hasNewUndo = false): void {
  const box = $('#summaryBox')!;
  const boxTop = box.scrollTop;
  const spec = (block.dataset.l || '').split('-').map(Number);
  if (spec.length < 2 || spec.some(isNaN)) return;
  const [a, b] = spec;
  const lines = (S.doc.summary || '').split('\n');
  const raw = lines.slice(a, b + 1).join('\n');
  const kind = sumKind(block);
  const canSplit = kind === 'item';
  S.sumEditing = true;
  bridge?.ttsPauseSummaryEdit?.(box);
  hideSumTools();
  const ed = document.createElement('div');
  ed.className = 'sum-edit';
  ed.innerHTML = `<div class="sum-format-bar" aria-label="格式工具">
      <button type="button" data-se="format-bold" title="加粗（Ctrl+B）"><b>B</b></button>
      <button type="button" data-se="format-italic" title="斜体（Ctrl+I）"><i>I</i></button>
      ${kind === 'item' ? '' : '<button type="button" data-se="format-h2" title="大标题">大标题</button><button type="button" data-se="format-h3" title="小标题">小标题</button>'}
      <span class="grow"></span>
      <span class="muted small-text">${kind === 'item' ? 'Enter 保存并加一条 · Tab 缩进 · Shift+Tab 取消缩进 · Esc 取消' : 'Enter 保存 · Esc 取消'}</span>
    </div>
    <textarea rows="1" spellcheck="false"></textarea>
    <div class="sum-edit-bar">
      <button type="button" class="btn primary small" data-se="save">保存</button>
      <button type="button" class="btn small" data-se="cancel">取消</button>
      ${canSplit ? '<button type="button" class="btn small" data-se="split">在光标处拆成两条</button>' : ''}
    </div>`;
  const im = kind === 'item' && a === b ? raw.match(ITEM_RE) : null;
  const hm = kind === 'head' && a === b ? raw.match(HEAD_RE) : null;
  const itemPre = im ? im[1] + im[2] + im[3] : '';
  const initVal = init !== undefined ? init : isNew ? '' : (im ? im[4] : hm ? hm[2] : raw);
  const ta = $<HTMLTextAreaElement>('textarea', ed)!;
  ta.value = initVal;
  const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.max(32, ta.scrollHeight + 2) + 'px'; };
  const editPath = S.path;
  const editDoc = S.doc;
  let blurTimer: any = null;
  let closed = false;

  const retab = (dir: number) => {
    if (S.path !== editPath || S.doc !== editDoc) { closed = true; S.sumEditing = false; return; }
    closed = true;
    S.sumEditing = false;
    clearTimeout(blurTimer);
    const cur = (S.doc.summary || '').split('\n');
    const m = (cur[a] || '').match(ITEM_RE);
    if (!m) return;
    const text = ta.value.replace(/\s*\n\s*/g, ' ').trim();
    const pos = ta.selectionStart ?? text.length;
    cur[a] = m[1] + m[2] + m[3] + (text || '…');
    if (!isNew) pushSumUndo();
    const out = indentLines(cur, a, dir);
    if (typeof out === 'string') toast(out);
    S.doc.summary = (typeof out === 'string' ? cur : out).join('\n');
    markDirty();
    const prevTop = box.scrollTop;
    renderSummary(true);
    box.scrollTop = prevTop;
    const again = $<HTMLElement>(`[data-l^="${a}-"]`, box);
    if (again) openSumEditor(again, isNew, false, text, pos, hasNewUndo);
  };

  const finish = (doSave: boolean, nextLine = false) => {
    if (closed) return;
    closed = true;
    S.sumEditing = false;
    clearTimeout(blurTimer);
    if (S.path !== editPath || S.doc !== editDoc) return;
    const cur = (S.doc.summary || '').split('\n');
    const txt = ta.value;
    if (!doSave || (isNew && !txt.trim())) {
      if (isNew) {
        cur.splice(a, b - a + 1);
        S.doc.summary = sumTidy(cur);
        if (hasNewUndo && (S.sumUndo || []).length) S.sumUndo.pop();
        renderSummary(true);
      } else {
        keepSumViewport(box, () => renderSummary(true), [a, b]);
      }
      bridge?.ttsResumeSummaryEdit?.();
      return;
    }
    let rep: string[] = [];
    if (kind === 'item') {
      const heading = !split && txt.trim().match(/^(#{1,6})\s+([\s\S]+)$/);
      if (heading) {
        rep = [heading[1] + ' ' + heading[2].trim()];
      } else {
        const m = (cur[a] || '').match(ITEM_RE);
        const indent = m ? m[1] : '';
        const marker = m ? m[2] : '-';
        const space = m ? m[3] : ' ';
        const num = parseInt(marker, 10);
        const parts = txt.split('\n').map(t => t.trim().replace(/^([-*+]|\d+[.)])\s+/, '')).filter(Boolean);
        rep = parts.map((t, k) => indent + (isNaN(num) ? marker : (num + k) + marker.slice(-1)) + space + t);
      }
    } else if (kind === 'head') {
      const rawLine = txt.replace(/\s*\n\s*/g, ' ').trim();
      const heading = rawLine.match(/^(#{1,6})\s+(.*)$/);
      const titleText = (heading ? heading[2] : rawLine).trim();
      const prefix = heading ? heading[1] : (hm ? hm[1] : '##');
      rep = titleText ? [prefix + ' ' + titleText] : [];
    } else {
      rep = txt.trim() ? txt.replace(/\s+$/, '').split('\n') : [];
    }
    const outputKind = rep.length && HEAD_RE.test(rep[0]) ? 'head' : kind;
    const changed = rep.join('\n') !== raw;
    if (isNew || changed) {
      if (!hasNewUndo) pushSumUndo();
      cur.splice(a, b - a + 1, ...rep);
    }
    if (nextLine && rep.length) {
      const cleanSummary = sumTidy(cur);
      S.doc.summary = cleanSummary;
      pushSumUndo();
      let at = a + rep.length;
      let ins: string[];
      let nl: number;
      if (outputKind === 'head') {
        at = a + 1;
        ins = ['', '- …', ''];
        nl = at + 1;
      } else if (kind === 'item') {
        const lastSavedIdx = a + rep.length - 1;
        const unitEnd = sumUnitEnd(cur, lastSavedIdx, 'item', lastSavedIdx);
        const m = (cur[lastSavedIdx] || '').match(ITEM_RE);
        const indent = m ? m[1] : '';
        const marker = m ? m[2] : '-';
        const space = m ? m[3] : ' ';
        const num = parseInt(marker, 10);
        const nextMarker = isNaN(num) ? marker : (num + 1) + marker.slice(-1);
        at = unitEnd + 1;
        ins = [indent + nextMarker + space + '…'];
        nl = at;
      } else {
        ins = ['', '…', ''];
        nl = at + 1;
      }
      cur.splice(at, 0, ...ins);
      S.doc.summary = cur.join('\n');
      markDirty();
      const prevTop = box.scrollTop;
      renderSummary(true);
      box.scrollTop = prevTop;
      const nextEl = $<HTMLElement>(`[data-l^="${nl}-"]`, box);
      if (nextEl) {
        openSumEditor(nextEl, true, false, undefined, undefined, true);
      } else {
        S.doc.summary = cleanSummary;
        if ((S.sumUndo || []).length) S.sumUndo.pop();
        if (isNew || changed) markDirty();
        keepSumViewport(box, () => renderSummary(true), [a, b]);
        bridge?.ttsResumeSummaryEdit?.();
      }
      return;
    }
    if (isNew || changed) {
      S.doc.summary = sumTidy(cur);
      markDirty();
    }
    keepSumViewport(box, () => renderSummary(true), [a, b]);
    bridge?.ttsResumeSummaryEdit?.();
  };

  if (kind === 'item') { block.textContent = ''; block.appendChild(ed); }
  else block.replaceWith(ed);
  fit();
  box.scrollTop = boxTop;
  try { ta.focus({ preventScroll: true }); } catch (_) { ta.focus(); }
  box.scrollTop = boxTop;
  const pos = caret != null ? caret : split ? Math.floor(ta.value.length / 2) : ta.value.length;
  ta.setSelectionRange(pos, pos);

  ed.addEventListener('pointerdown', e => {
    if ((e.target as HTMLElement).closest('[data-se]')) { e.preventDefault(); clearTimeout(blurTimer); }
  });
  ed.addEventListener('click', e => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-se]');
    if (!btn) return;
    const act = btn.dataset.se!;
    if (act.startsWith('format-')) {
      applySummaryFormat(act.slice(7), ta);
      fit();
      return;
    }
    if (act === 'cancel') { finish(false); return; }
    if (act === 'save') { finish(true); return; }
    if (act === 'split') {
      const p = ta.selectionStart ?? Math.round(ta.value.length / 2);
      const pre = itemPre || '- ';
      const left = ta.value.slice(0, p).trimEnd();
      const right = ta.value.slice(p).trimStart();
      closed = true;
      S.sumEditing = false;
      clearTimeout(blurTimer);
      pushSumUndo();
      const cur = (S.doc.summary || '').split('\n');
      cur.splice(a, b - a + 1, pre + left, pre + right);
      S.doc.summary = sumTidy(cur);
      markDirty();
      keepSumViewport(box, () => renderSummary(true), [a, b]);
      bridge?.ttsResumeSummaryEdit?.();
    }
  });
  ta.addEventListener('input', () => {
    const prevTop = box.scrollTop;
    const prevScroll = ta.scrollTop;
    fit();
    box.scrollTop = prevTop;
    ta.scrollTop = prevScroll;
  });
  ta.addEventListener('keydown', e => {
    if (e.isComposing || (e as any).keyCode === 229) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key.toLowerCase() === 'b' || e.key.toLowerCase() === 'i')) {
      e.preventDefault();
      e.stopPropagation();
      applySummaryFormat(e.key.toLowerCase() === 'b' ? 'bold' : 'italic', ta);
      fit();
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
    else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); finish(true, !split); }
    else if (e.key === 'Tab' && kind === 'item') {
      e.preventDefault();
      e.stopPropagation();
      if (/^#{1,6}\s+/.test(ta.value.trimStart())) toast('标题不能缩进，按 Enter 保存标题');
      else retab(e.shiftKey ? -1 : 1);
    }
  });
  ta.addEventListener('blur', () => {
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => {
      if (!ed.isConnected || S.path !== editPath || S.doc !== editDoc) return;
      if (document.activeElement && ed.contains(document.activeElement)) return;
      finish(true);
    }, 120);
  });
}

const SUM_ICONS: Record<string, string> = {
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V5m-6 6l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 5v14m-6-6l6 6 6-6"/></svg>',
  merge: '<svg viewBox="0 0 24 24"><path d="M5 4h14M12 20V9m-5 5l5-5 5 5"/></svg>',
  split: '<svg viewBox="0 0 24 24"><path d="M4 7h6v10H4zM14 7h6v10h-6zM12 4v16"/></svg>',
  del: '<svg viewBox="0 0 24 24"><path d="M6 7h12M9 7V4h6v3m-7 0v13h8V7"/></svg>',
};

export function sumToolsHTML(kind: string): string {
  const B = (a: string, title: string) => `<button data-st="${a}" title="${title}">${SUM_ICONS[a]}</button>`;
  return B('edit', '编辑这一条')
    + B('up', kind === 'head' ? '整节上移' : '上移')
    + B('down', kind === 'head' ? '整节下移' : '下移')
    + (kind === 'item' ? B('merge', '并到上一条') + B('split', '在光标处拆成两条') : '')
    + B('del', kind === 'head' ? '删除这个小标题（内容并到上一节）' : kind === 'item' ? '删除这一条' : '删除这一段');
}

function showSumTools(el: HTMLElement): void {
  const box = $('#summaryBox')!;
  const pane = box.parentElement || box;
  if (!sumToolsEl) {
    sumToolsEl = document.createElement('div');
    sumToolsEl.id = 'sumTools';
    sumToolsEl.className = 'sum-tools tts-skip';
    sumToolsEl.hidden = true;
    pane.appendChild(sumToolsEl);
    sumToolsEl.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-st]');
      const block = sumToolsBlock;
      if (!b || !block || !block.isConnected) return;
      e.stopPropagation();
      const act = b.dataset.st!;
      const [l0, l1] = (block.dataset.l || '').split('-').map(Number);
      const kind = sumKind(block);
      hideSumTools();
      if (act === 'edit') openSumEditor(block, false, false);
      else if (act === 'split') openSumEditor(block, false, true);
      else if (act === 'up' || act === 'down') sumMove(l0, l1, kind, act === 'up' ? -1 : 1);
      else if (act === 'merge') sumMerge(l0);
      else if (act === 'del') sumDelete(l0, l1, kind);
    });
  }
  if (!sumToolsEl.isConnected) pane.appendChild(sumToolsEl);
  sumToolsEl.innerHTML = sumToolsHTML(sumKind(el));
  sumToolsBlock = el;
  sumToolsEl.hidden = false;
  const pr = pane.getBoundingClientRect();
  const er = el.getBoundingClientRect();
  sumToolsEl.style.top = Math.max(0, er.top - pr.top - 2) + 'px';
  sumToolsEl.style.right = Math.max(4, pr.right - er.right) + 'px';
}

export async function askPdfPath(sub: string): Promise<string | null> {
  const name = `${(S.doc?.title || '猛人学习').replace(/[\\/:*?"<>|]/g, '_')}（${sub}）.pdf`;
  return (await api('save_dialog', { ext: 'pdf', name })).path || null;
}

export async function systemPrint(): Promise<void> {
  await api('print_state', { on: true }).catch(() => {});
  await new Promise<void>(resolve => {
    window.addEventListener('afterprint', () => resolve(), { once: true });
    window.print();
  });
  api('print_state', { on: false }).catch(() => {});
}

export async function printDoc(kind: string, bodyHtml: string, fillImages?: (box: HTMLElement) => void, pdf = false): Promise<void> {
  const askFn = (window as any).askPdfPath || askPdfPath;
  const printFn = (window as any).systemPrint || systemPrint;
  const destPath = pdf ? await askFn(kind) : null;
  if (pdf && !destPath) return;

  $$('#printArea').forEach(el => el.remove());
  const area = document.createElement('div');
  area.id = 'printArea';
  area.className = 'md';
  const title = (S.doc && S.doc.title) || kind;
  safeSetHtml(area, `<h1>${esc(title)}</h1><div class="print-sub">${esc(kind)}</div>${bodyHtml}`);
  document.body.appendChild(area);
  if (fillImages) fillImages(area);

  const t0 = Date.now();
  while (Date.now() - t0 < 8000 && $$<HTMLImageElement>('img', area).some(img => !img.getAttribute('src') || !img.complete)) {
    await new Promise(r => setTimeout(r, 100));
  }

  document.body.classList.add('printing');
  const pageTitle = title.length > 30 ? title.slice(0, 29) + '…' : title;
  const d = new Date();
  const when = `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  const cssStr = (t: string) => '"' + String(t).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' ') + '"';
  const head = 'font-size: 8pt; color: #555;';
  const st = document.createElement('style');
  st.id = 'printPage';
  st.textContent = `@page { margin: 18mm 14mm 12mm;
    @top-left { content: ${cssStr(when)}; ${head} }
    @top-center { content: ${cssStr(pageTitle)}; ${head} }
    @top-right { content: "第 " counter(page) " / " counter(pages) " 页"; ${head} }
    @bottom-center { content: ""; } }`;
  document.head.appendChild(st);

  try {
    if (pdf) {
      toast('正在导出 PDF…', { ms: 2000 });
      const r = await api('print_pdf', { path: destPath });
      toast(`已导出 PDF：${r.path}`, { ms: 8000, action: { label: '打开 PDF', run: () => api('open_file', { path: r.path }) } });
    } else {
      await printFn();
    }
  } catch (e) {
    fail(e);
  } finally {
    document.body.classList.remove('printing');
    area.remove();
    st.remove();
  }
}

export function printSummary(pdf = false): Promise<void> {
  if (!S.doc || !(S.doc.summary || '').trim()) return Promise.resolve();
  const withTs = !!S.settings.print_ts_summary;
  const src = withTs ? S.doc.summary : stripTs(S.doc.summary);
  const html = md(src, { figureTimes: withTs });
  return printDoc('课程重点', html, box => hydrateFigures(box), pdf);
}

export function printSubs(pdf = false): Promise<void> {
  if (!S.doc || !S.doc.segments.length) return Promise.resolve();
  const shots: Record<number, any[]> = {};
  (S.doc.sub_shots || []).forEach((x: any) => { const i = findIndex(x.at); (shots[i] = shots[i] || []).push(x); });
  const figs = (i: number) => (shots[i] || []).sort((a, b) => a.t - b.t).map(x =>
    `<figure class="shot-fig" data-pk="${S.doc.sub_shots.indexOf(x)}"${x.w ? ` style="max-width:${x.w}px"` : ''}><img alt=""></figure>`).join('');
  const html = figs(-1) + S.doc.segments.map((s: any, i: number) => {
    const d = doubtOf(s);
    return `<div class="print-cue">${S.settings.print_ts_subs !== false ? `<span class="print-t">[${fmt(s.start)}]</span> ` : ''}${esc(s.text)}${d ? ` <span class="print-doubt">〔存疑：${esc(d.reason || '')}〕</span>` : ''}`
      + `${(s.tr || '').trim() ? `<div class="print-tr">${esc(s.tr)}</div>` : ''}</div>${figs(i)}`;
  }).join('');
  return printDoc('完整字幕', html, box => $$('[data-pk]', box).forEach(f => {
    const x = S.doc.sub_shots[+(f.dataset.pk || 0)];
    if (x) frameUrl(x.t, false, x.crop, x.marks).then(u => { if (u) f.querySelector('img')!.src = u; }).catch(() => {});
  }), pdf);
}

export async function saveClipRecord(path: string, _doc: any, clip: any): Promise<boolean> {
  if (S.doc && S.path && S.path.toLowerCase() === String(path || '').toLowerCase()) {
    S.doc.clip = clip;
    S.docStale = false;
    markDirty();
    await save();
    return true;
  }
  await api('clip_record', { path, clip });
  bridge?.loadLibrary();
  return false;
}

export async function doClip(): Promise<boolean> {
  try {
    await flushSave();
    const path = S.path!;
    const doc = S.doc;
    const title = doc.title || '';
    let r = await api('clip', { path, doc });
    if (r.conflict) {
      const name = r.path.split(/[\\/]/).pop();
      const ok = await showConfirm(
        `「${name}」上次剪藏后在 Obsidian 里改过（最后修改 ${r.modified}）。\n\n继续剪藏会用软件里的内容更新「课程重点」和「完整字幕」：你在这两块里直接改的文字会没掉。你自己加的小节、标注（> [!…]）、属性和状态会保留。旧笔记会先备份到：\n%APPDATA%\\猛人学习\\backups\\笔记\n\n要继续剪藏吗？`,
        { title: '笔记在 Obsidian 里被修改过', okText: '继续剪藏' }
      );
      if (!ok) {
        toast('没有剪藏，Obsidian 里的笔记保持不变');
        return true;
      }
      r = await api('clip', { path, doc, force: true });
    }
    const here = await saveClipRecord(path, doc, { path: r.path, time: r.time, hash: r.hash, file_hash: r.file_hash, tags: r.tags, img_base: r.img_base });
    toast(
      (here ? '' : `《${title}》`) + (doc.reviewed ? '已剪藏到 Obsidian' : '已剪藏到 Obsidian（字幕还没标记为已校对）') + (r.backup ? '。覆盖前的旧笔记已备份' : ''),
      { action: { label: '在 Obsidian 中打开', run: () => api('reveal', { target: r.uri }) }, ms: 7000 }
    );
    return true;
  } catch (e) { fail(e); return false; }
}

let suppressFigClick = 0;

function sumTidy(lines: string[]): string {
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
}

function dropSumShot(n: number, at: number): void {
  if (!S.doc || summaryEditing || S.sumEditing || S.chatAbort) return;
  const lines = (S.doc.summary || '').split('\n');
  const images = sumBlocks(S.doc.summary || '').filter(bk => FIG_LINE.test(lines[bk.a] || ''));
  const block = images[n];
  if (!block) return;
  const from = block.a;
  const tag = lines[from];
  lines.splice(from, 1);
  lines.splice(Math.max(0, Math.min(lines.length, at > from ? at - 1 : at)), 0, '', tag, '');
  const summary = sumTidy(lines);
  if (summary === S.doc.summary) return;
  const box = $('#summaryBox')!;
  keepSumViewport(box, () => {
    pushSumUndo();
    S.doc.summary = summary;
    markDirty();
    renderSummary(true);
  }, [block.a, block.b]);
}

function bindSumShotDrag(box: HTMLElement): void {
  let drag: any = null;
  let frame = 0;
  const finish = (apply = false) => {
    const d = drag;
    if (!d) return;
    drag = null;
    cancelAnimationFrame(frame);
    d.fig.classList.remove('sum-drag-source');
    document.body.classList.remove('sum-dragging');
    if (d.line) d.line.remove();
    try { d.source.releasePointerCapture(d.id); } catch (_) {}
    if (!d.active) return;
    suppressFigClick = Date.now() + 250;
    const unchanged = S.doc === d.doc && S.path === d.path && S.doc.summary === d.summary;
    if (apply && unchanged && d.at != null) dropSumShot(d.n, d.at);
    bridge?.ttsResumeSummaryEdit?.();
  };
  const locate = () => {
    if (!drag || !drag.active) return;
    const d = drag;
    const r = box.getBoundingClientRect();
    d.at = null;
    d.line.hidden = true;
    if (!d.fig.isConnected || S.doc !== d.doc || S.doc.summary !== d.summary) { finish(); return; }
    if (d.x < r.left || d.x > r.right || d.y < r.top || d.y > r.bottom) return;
    const nodes = $$<HTMLElement>('[data-l]', box).filter(el => el !== d.fig);
    const next = nodes.find(el => { const b = el.getBoundingClientRect(); return d.y < (b.top + b.bottom) / 2; });
    const last = nodes[nodes.length - 1];
    d.at = next ? +(next.dataset.l || '').split('-')[0] : (S.doc.summary || '').split('\n').length;
    const y = next ? next.getBoundingClientRect().top : last ? last.getBoundingClientRect().bottom : r.top + 14;
    d.line.style.cssText = `left:${r.left + 10}px;top:${Math.max(r.top + 2, Math.min(r.bottom - 3, y))}px;width:${r.width - 20}px`;
    d.line.hidden = false;
  };
  const tick = () => {
    if (!drag || !drag.active) return;
    const r = box.getBoundingClientRect();
    const y = drag.y;
    if (drag.x >= r.left && drag.x <= r.right && y >= r.top && y <= r.bottom) {
      const speed = y < r.top + 44 ? -Math.ceil((r.top + 44 - y) / 2) : y > r.bottom - 44 ? Math.ceil((y - r.bottom + 44) / 2) : 0;
      if (speed) box.scrollTop += speed;
    }
    locate();
    if (drag) frame = requestAnimationFrame(tick);
  };
  box.addEventListener('pointerdown', (e: PointerEvent) => {
    const source = (e.target as HTMLElement).closest<HTMLElement>('.shot-fig img, .fig-tools [data-sf="drag"]');
    if (!source || e.button !== 0 || e.isPrimary === false || !S.doc || summaryEditing || S.sumEditing || S.chatAbort) return;
    finish();
    const fig = source.closest<HTMLElement>('.shot-fig')!;
    drag = {
      source, fig, id: e.pointerId, n: $$('.shot-fig', box).indexOf(fig),
      doc: S.doc, path: S.path, summary: S.doc.summary,
      x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, active: false,
    };
    e.preventDefault();
    try { source.setPointerCapture(e.pointerId); } catch (_) {}
  });
  document.addEventListener('pointermove', (e: PointerEvent) => {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    if (!(e.buttons & 1)) { finish(); return; }
    d.x = e.clientX;
    d.y = e.clientY;
    if (!d.active && Math.hypot(d.x - d.x0, d.y - d.y0) >= 5) {
      d.active = true;
      hideSumTools();
      bridge?.ttsPauseSummaryEdit?.(box);
      d.fig.classList.add('sum-drag-source');
      document.body.classList.add('sum-dragging');
      d.line = document.createElement('div');
      d.line.className = 'sum-drop-line tts-skip';
      document.body.appendChild(d.line);
      frame = requestAnimationFrame(tick);
    }
    if (d.active) { e.preventDefault(); locate(); }
  });
  document.addEventListener('pointerup', (e: PointerEvent) => {
    if (drag && e.pointerId === drag.id) { drag.x = e.clientX; drag.y = e.clientY; locate(); finish(true); }
  });
  document.addEventListener('pointercancel', (e: PointerEvent) => { if (drag && e.pointerId === drag.id) finish(); });
  box.addEventListener('lostpointercapture', () => { if (drag && !drag.source.isConnected) finish(); });
  box.addEventListener('scroll', locate, { passive: true });
  box.addEventListener('dragstart', e => { if ((e.target as HTMLElement).closest('.shot-fig')) e.preventDefault(); });
}

export function bindSummary(b: SummaryBridge): void {
  bridge = b;
  const box = $('#summaryBox');
  if (!box) return;
  bindSumShotDrag(box);

  box.addEventListener('mouseover', e => {
    if (S.sumEditing) return;
    const t = (e.target as HTMLElement).closest<HTMLElement>('#summaryBox [data-l]');
    if (!t || t.classList.contains('shot-fig') || t.classList.contains('book-fig')) return;
    showSumTools(t);
  });
  (box.parentElement || box).addEventListener('mouseleave', () => {
    if (!S.sumEditing) hideSumTools();
  });
  box.addEventListener('scroll', () => { if (!S.sumEditing) hideSumTools(); }, { passive: true });

  box.addEventListener('click', async e => {
    const target = e.target as HTMLElement;
    const sf = target.closest<HTMLElement>('.fig-tools [data-sf]');
    if (sf) {
      e.stopPropagation();
      const act = sf.dataset.sf!;
      if (act === 'drag') return;
      const fig = sf.closest<HTMLElement>('.shot-fig');
      const n = +(sf.parentElement!.dataset.n || 0);
      if (act === 'size') {
        const t = +(fig?.dataset.ft || 0);
        const cur = ((S.doc.fig_edits || {})[String(t)] || {}).w || null;
        openSizeMenu(sf, {
          w: cur,
          cur: fig ? fig.getBoundingClientRect().width : 480,
          set: w => { setFigEdit(t, 'w', w); if (fig) fig.style.maxWidth = w ? w + 'px' : ''; },
          all: sizeAllShots,
        });
        return;
      }
      await moveSumShot(n, act);
      return;
    }

    const simg = target.closest<HTMLImageElement>('.shot-fig img, .book-fig img');
    if (simg?.src) {
      if (Date.now() < suppressFigClick) { e.stopPropagation(); return; }
      showLightbox(simg.src);
      return;
    }

    const ts = target.closest<HTMLElement>('.tslink');
    if (ts && ts.dataset.t != null) {
      bridge?.seek(+ts.dataset.t, true);
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || !sumToolsEl || sumToolsEl.hidden || !sumToolsBlock || !sumToolsBlock.isConnected) return;
    if (sumKind(sumToolsBlock) !== 'item' || (e.target as HTMLElement)?.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    const l0 = +(sumToolsBlock.dataset.l || '').split('-')[0];
    hideSumTools();
    sumIndent(l0, e.shiftKey ? -1 : 1);
  });

  $('#btnSumShot')!.onclick = () => { if (!S.job) insertSumShot(); };
  $('#btnPrint')!.onclick = () => printSummary(false);
  $('#btnPdf')!.onclick = () => printSummary(true);
  $('#btnSubPrint')!.onclick = () => printSubs(false);
  $('#btnSubPdf')!.onclick = () => printSubs(true);
  $('#btnEditSummary')!.onclick = () => toggleSummaryEdit();
  $('#btnCopySummary')!.onclick = () => {
    if (S.doc?.summary) navigator.clipboard.writeText(S.doc.summary).then(() => toast('已复制课程重点'));
  };
  const sumEditEl = $<HTMLTextAreaElement>('#summaryEdit')!;
  sumEditEl.addEventListener('input', e => {
    if (S.doc) { S.doc.summary = (e.target as HTMLTextAreaElement).value; markDirty(); }
  });
  sumEditEl.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'b' || k === 'i') {
        e.preventDefault();
        e.stopPropagation();
        applySummaryFormat(k === 'b' ? 'bold' : 'italic', sumEditEl);
      }
    }
  });
  $('#summaryFormatBar')!.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-sum-format]');
    if (b) applySummaryFormat(b.dataset.sumFormat!);
  });
  $('#btnSummaryStale')!.onclick = () => { (window as any).doSummary?.(); };
  $('#btnSummaryStaleDismiss')!.onclick = () => {
    if (!S.doc) return;
    S.doc.summary_stale_dismissed = true;
    delete S.doc.summary_stale_dismissed_src;
    S.summaryOutdated = false;
    renderSummaryStale();
    markDirty();
    (window as any).save?.();
  };
}
