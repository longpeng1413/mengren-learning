import { S } from '../core/state';
import { $, $$, esc, fmt } from '../core/dom';
import { api } from '../core/api';
import { CueVirtualList } from '../components/virtualList';
import { pushCueUndo, applyCueSnapshot, syncUndoButtons, makeSnapshot, MAX_UNDO } from '../core/undo';
import { showConfirm } from '../components/modal';
import { fail, toast } from '../components/toast';
import { marksKey, openShotEdit } from './shotedit';
import { highlightPlainText } from './subSearch';

export interface SubtitlesBridge {
  syncLibFromDoc: () => void;
  updateButtons: () => void;
  renderSummaryStale: () => void;
  savePosition: (force?: boolean) => Promise<any>;
  openPath: (p: string) => Promise<any>;
  seek: (t: number, play?: boolean) => void;
  updateActive: (force?: boolean, preservePlayback?: boolean) => void;
  runSearch: (jump: boolean) => void;
  refollowActiveCue: () => void;
  followCue: (i: number) => void;
  showLightbox: (src: string) => void;
  sumUndo: () => boolean;
  openSizeMenu: (btn: HTMLElement, opts: { w: number | null; cur: number; set: (v: number | null) => void; all: (v: number | null) => void }) => void;
  sizeAllShots: (w: number | null) => void;
}

let bridge: SubtitlesBridge | null = null;
let vlist: CueVirtualList | null = null;
let lastCaret = { i: -1, field: 'src', pos: null as number | null };

const ICONS = {
  split: '<svg viewBox="0 0 24 24"><path d="M4 12h16M12 4v4m0 8v4"/></svg>',
  merge: '<svg viewBox="0 0 24 24"><path d="M7 4v6a5 5 0 0 0 10 0V4M12 15v5"/></svg>',
  translate: '<svg viewBox="0 0 24 24"><path d="M4 5h9M8 3v2m3 0c-1 4-4 7-7 8m3-5c1 2 3 4 6 5"/><path d="M13 21l4-9 4 9m-7-3h6"/></svg>',
  del: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
};

export const cueToolsHTML = () =>
  `<button data-act="split" title="在光标处拆成两句，并从拆开处播放">${ICONS.split}</button>`
  + `<button data-act="merge" title="与下一句合并">${ICONS.merge}</button>`
  + `<button data-act="translate" title="重新翻译这一句（结合前后文）">${ICONS.translate}</button>`
  + `<button data-act="del" title="删除这一句">${ICONS.del}</button>`;

export function doubtOf(seg: any): any {
  const ds = S.doc && S.doc.doubts;
  return ds && seg ? ds.find((d: any) => Math.abs(d.t - seg.start) < 0.02) || null : null;
}

export async function frameUrl(t: number, small = false, crop?: any, marks?: any): Promise<string> {
  const key = `${S.path}|${t}|${small ? 's' : ''}|${crop ? crop.join(',') : ''}|${marksKey(marks)}`;
  const cache = S.frameUrls as Record<string, any>;
  if (!cache[key]) {
    cache[key] = api('frame_url', { path: S.path, t, small, crop: crop || null, marks: marks || null })
      .then((r: any) => r.url || '')
      .catch(() => { delete cache[key]; return ''; });
  }
  return cache[key];
}

export function setShotProp(x: any, k: string, v: any): any {
  if (v) x[k] = v;
  else delete x[k];
  return x;
}

function createShotElement(x: any, k: number): HTMLElement {
  const tpl = document.createElement('template');
  tpl.innerHTML = `<div class="sub-shot" data-key="">
    <img alt="" title="点击看大图">
    <div class="sub-shot-bar"><a class="tslink" data-t="${x.t}">[${fmt(x.t)}]</a> 截图
      <span class="grow"></span>
      <button data-ss="up" title="挪到上一句后面">↑ 上移</button><button data-ss="down" title="挪到下一句后面">↓ 下移</button><button data-ss="edit" title="编辑截图：裁剪、画箭头方框、写字、翻译、复制、保存">✏ 编辑</button><button data-ss="size" title="调整大小">⇲ 大小</button><button data-ss="copy" title="复制这张截图到剪贴板">复制</button><button data-ss="save" title="另存为这张截图">另存为</button><button data-ss="del" title="删掉这张截图">删除</button></div>
  </div>`;
  const el = tpl.content.firstElementChild as HTMLElement;
  el.dataset.sk = String(k);
  el.classList.toggle('sized', !!x.w);
  el.style.maxWidth = x.w ? `${x.w + 2}px` : '';
  const img = $('img', el) as HTMLImageElement;
  img.onload = () => bridge?.refollowActiveCue();
  img.onerror = () => bridge?.refollowActiveCue();
  frameUrl(x.t, false, x.crop, x.marks).then(u => { if (u && img) img.src = u; }).catch(() => {});
  return el;
}

export function ensureVList(): CueVirtualList | null {
  const box = $('#cues');
  if (!box) return null;
  if (!vlist) {
    vlist = new CueVirtualList(box, {
      doubtOf,
      cueToolsHTML,
      createShotElement,
      highlightNodeText: highlightPlainText,
    });
  }
  return vlist;
}

export function cueEl(i: number): HTMLElement | null {
  return ensureVList()?.cueEl(i) || null;
}

export function ensureCueRendered(i: number): HTMLElement | null {
  return ensureVList()?.ensureRendered(i) || null;
}

export function updateCueHighlights(): void {
  ensureVList()?.updateCueHighlights();
}

export function findIndex(t: number): number {
  const segs = S.doc ? S.doc.segments : [];
  let lo = 0, hi = segs.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (segs[mid].start <= t + 0.05) { ans = mid; lo = mid + 1; }
    else hi = mid - 1;
  }
  return ans;
}

export function isEditing(): boolean {
  const el = S.editing;
  if (el && el.isConnected && document.activeElement === el) return true;
  S.editing = null;
  return false;
}

function cuePlaybackTop(): number | null {
  const v = $<HTMLVideoElement>('#video');
  if (!v || v.paused || !S.settings?.follow || isEditing() || Date.now() - S.userScrollAt < 2500) return null;
  const el = cueEl(S.active) || cueEl(findIndex(v.currentTime || 0));
  if (!el) return null;
  const box = $('#cues')!.getBoundingClientRect();
  const rect = el.getBoundingClientRect();
  return rect.bottom > box.top && rect.top < box.bottom ? rect.top : null;
}

function restoreCuePlayback(top: number | null): void {
  const v = $<HTMLVideoElement>('#video');
  const box = $('#cues');
  if (top == null || !v || !box || v.paused || !S.settings?.follow) return;
  const i = findIndex(v.currentTime || 0);
  const el = ensureCueRendered(i);
  if (!el) return;
  const behavior = box.style.scrollBehavior;
  box.style.scrollBehavior = 'auto';
  box.scrollTop += el.getBoundingClientRect().top - top;
  box.style.scrollBehavior = behavior;
  bridge?.followCue(i);
}

function syncTrToolVisibility(): void {
  const show = !!S.doc && (S.doc.lang === 'en' || !!(S.doc.segments || []).some((x: any) => String(x.tr || '').trim()));
  document.documentElement.dataset.trTool = show ? '1' : '0';
}

export function renderCues(): void {
  const box = $('#cues');
  if (!box) return;
  syncTrToolVisibility();
  const playbackTop = cuePlaybackTop();
  const segs = S.doc ? S.doc.segments : [];
  const oldShots = [...$$('.sub-shot', box)];
  ensureVList()?.renderAll(oldShots);
  S.active = -1;
  $('#cueCount')!.textContent = segs.length ? `${segs.length} 句` : '';
  updateDoubtBtn();
  bridge?.runSearch(false);
  const behavior = box.style.scrollBehavior;
  if (playbackTop != null) box.style.scrollBehavior = 'auto';
  bridge?.updateActive(true, playbackTop != null);
  if (playbackTop != null) {
    restoreCuePlayback(playbackTop);
    box.style.scrollBehavior = behavior;
  }
  syncUndoButtons();
}

export function placeSubShots(_old?: HTMLElement[], preservePlayback = true): void {
  const playbackTop = preservePlayback ? cuePlaybackTop() : null;
  ensureVList()?.refreshShotsOnly();
  if (playbackTop != null) restoreCuePlayback(playbackTop);
}

export function keepCueInPlace(i: number, fn: () => void): void {
  const playbackTop = cuePlaybackTop();
  if (playbackTop != null) { fn(); return; }
  const box = $('#cues')!;
  const a = cueEl(i);
  const top0 = a ? a.getBoundingClientRect().top : null;
  const st0 = box.scrollTop;
  fn();
  const segs = S.doc.segments;
  const el = ensureCueRendered(Math.min(i, segs.length - 1));
  box.style.scrollBehavior = 'auto';
  if (el && top0 != null) box.scrollTop += el.getBoundingClientRect().top - top0;
  else box.scrollTop = st0;
  box.style.scrollBehavior = '';
}

export function insertSubShot(): void {
  const v = $<HTMLVideoElement>('#video')!;
  if (!S.doc || !v.getAttribute('src')) return;
  if (!S.info || !S.info.has_video) { toast('这是音频，没有画面可以截'); return; }
  if (!S.doc.segments.length) { toast('还没有字幕，先生成字幕再插截图'); return; }
  v.pause();
  const t = +v.currentTime.toFixed(2);
  const i = Math.max(0, findIndex(t));
  S.doc.sub_shots = S.doc.sub_shots || [];
  if (S.doc.sub_shots.some((x: any) => Math.abs(x.t - t) < 0.5)) { toast('这个时间已经插过一张了'); return; }
  snapshot();
  S.doc.sub_shots.push({ t, at: S.doc.segments[i].start });
  placeSubShots();
  markDirty();
  ensureCueRendered(i);
  const el = $(`.sub-shot[data-sk="${S.doc.sub_shots.length - 1}"]`);
  if (el) el.scrollIntoView({ block: 'nearest' });
  toast('截图插在这一句后面了；位置不对可以点图下面的「上移 / 下移」', { ms: 5000 });
}

export async function moveSubShot(k: number, act: string): Promise<void> {
  const x = (S.doc.sub_shots || [])[k];
  const segs = S.doc.segments;
  if (!x) return;
  if (act === 'edit') {
    const r = await openShotEdit(x.t, x);
    if (r) {
      snapshot();
      setShotProp(x, 'crop', r.crop);
      setShotProp(x, 'marks', r.marks);
      placeSubShots();
      markDirty();
      bridge?.refollowActiveCue();
    }
    return;
  }
  let focusCue = -1;
  if (act === 'del') {
    if (!(await showConfirm('删掉这张截图？', { okText: '删除', danger: true }))) return;
    snapshot();
    S.doc.sub_shots.splice(k, 1);
  } else {
    const i = findIndex(x.at);
    const j = act === 'up' ? i - 1 : i + 1;
    if (j < -1 || j >= segs.length) { toast(act === 'up' ? '已经在最前面了' : '已经在最后面了'); return; }
    snapshot();
    x.at = j < 0 ? -1 : segs[j].start;
    focusCue = Math.max(0, j);
  }
  placeSubShots();
  markDirty();
  if (act !== 'del') ensureCueRendered(focusCue);
  const el = $(`.sub-shot[data-sk="${k}"]`);
  if (el && $<HTMLVideoElement>('#video')?.paused) el.scrollIntoView({ block: 'nearest' });
  else bridge?.refollowActiveCue();
}

export function doubtIndexes(): number[] {
  if (!S.doc || !(S.doc.doubts || []).length) return [];
  return S.doc.segments.map((seg: any, i: number) => doubtOf(seg) ? i : -1).filter((i: number) => i >= 0);
}

export function updateDoubtBtn(): void {
  const n = doubtIndexes().length;
  const btn = $('#btnDoubts')!;
  btn.hidden = !n;
  btn.textContent = `存疑 ${n}`;
}

export function playLoop(i: number): void {
  const seg = S.doc.segments[i];
  if (!seg) return;
  $<HTMLInputElement>('#optLoop')!.checked = true;
  S.loopIdx = i;
  bridge?.seek(seg.start, true);
  const el = ensureCueRendered(i);
  if (el) { el.scrollIntoView({ block: 'center' }); S.userScrollAt = Date.now(); }
}

export function nextDoubt(): void {
  const list = doubtIndexes();
  if (!list.length) return;
  const i = list.find(x => x > S.active) ?? list[0];
  playLoop(i);
}

export function resolveDoubt(i: number): void {
  const seg = S.doc.segments[i];
  const d = doubtOf(seg);
  if (!d) return;
  snapshot();
  S.doc.doubts = S.doc.doubts.filter((x: any) => x !== d);
  const el = cueEl(i);
  if (el) {
    el.classList.remove('doubt');
    const tag = $('.doubt-tag', el);
    if (tag) tag.remove();
  }
  updateDoubtBtn();
  markDirty();
}

export function recordFix(doc: any, seg: any, before: string, after: string, by: string): void {
  if (!doc || !seg || !before || before === after) return;
  const list = doc.fixes || (doc.fixes = []);
  const old = list.find((f: any) => Math.abs(f.t - seg.start) < 0.05 && f.after === before);
  if (old) {
    old.after = after;
    if (by === 'manual') old.by = 'manual';
  } else {
    list.push({ t: seg.start, before, after, by });
  }
  if (list.length > 1500) list.splice(0, list.length - 1500);
}

export function snapshot(): void {
  pushCueUndo();
}

export function undo(): boolean {
  if (!S.undo.length) return false;
  const box = $('#cues')!;
  const top = box.getBoundingClientRect().top;
  const first = [...$$('.cue', box)].find(el => el.getBoundingClientRect().bottom > top);
  S.redo.push(makeSnapshot());
  if (S.redo.length > MAX_UNDO) S.redo.shift();
  applyCueSnapshot(S.undo.pop());
  S.undoTarget = 'cues';
  syncUndoButtons();
  keepCueInPlace(first ? +(first.dataset.i || -1) : -1, renderCues);
  markDirty();
  toast('已撤销');
  return true;
}

export function redo(): boolean {
  if (!S.redo.length) return false;
  const box = $('#cues')!;
  const top = box.getBoundingClientRect().top;
  const first = [...$$('.cue', box)].find(el => el.getBoundingClientRect().bottom > top);
  S.undo.push(makeSnapshot());
  if (S.undo.length > MAX_UNDO) S.undo.shift();
  applyCueSnapshot(S.redo.pop());
  S.undoTarget = 'cues';
  syncUndoButtons();
  keepCueInPlace(first ? +(first.dataset.i || -1) : -1, renderCues);
  markDirty();
  toast('已重做');
  return true;
}

function caretOffset(el: HTMLElement): number | null {
  const sel = getSelection();
  if (!sel || !sel.rangeCount || !el.contains(sel.anchorNode)) return null;
  const r = sel.getRangeAt(0).cloneRange();
  r.selectNodeContents(el);
  r.setEnd(sel.anchorNode, sel.anchorOffset);
  return r.toString().length;
}

async function translateSegRefs(targets: any[], anchorIdx?: number): Promise<void> {
  const doc = S.doc;
  if (!doc || !Array.isArray(doc.segments)) return;
  const segs = doc.segments;
  const rows = targets
    .map(seg => ({ seg, idx: segs.indexOf(seg) }))
    .filter(r => r.idx >= 0 && String(r.seg.text || '').trim());
  if (!rows.length) {
    toast('没有可翻译的句子');
    return;
  }
  const minIdx = Math.min(...rows.map(r => r.idx));
  const maxIdx = Math.max(...rows.map(r => r.idx));
  const before = segs.slice(Math.max(0, minIdx - 2), minIdx).map((s: any) => String(s.text || '').trim()).filter(Boolean).join(' ');
  const after = segs.slice(maxIdx + 1, maxIdx + 2).map((s: any) => String(s.text || '').trim()).filter(Boolean).join(' ');
  const btns: HTMLButtonElement[] = [];
  for (const r of rows) {
    const btn = $<HTMLButtonElement>(`.cue[data-i="${r.idx}"] .cue-tools [data-act="translate"]`);
    if (btn) { btn.classList.add('busy'); btns.push(btn); }
  }
  try {
    const res = await api('translate_cues', {
      items: rows.map(r => ({ i: r.idx, text: String(r.seg.text || '').trim() })),
      before,
      after,
      title: doc.title || '',
      teacher: doc.teacher || '',
    });
    if (S.doc !== doc) return;
    const map = res?.translations || {};
    const valid = rows.filter(r => doc.segments.includes(r.seg) && map[String(r.idx)]);
    if (!valid.length) {
      toast('没有拿到新的译文', { error: true });
      return;
    }
    snapshot();
    for (const r of valid) {
      r.seg.tr = String(map[String(r.idx)]).trim();
    }
    const anchor = anchorIdx != null ? anchorIdx : valid[0].idx;
    keepCueInPlace(anchor, renderCues);
    markDirty();
    const label = res?.label || res?.engine || '';
    const sec = typeof res?.elapsed === 'number' ? `${res.elapsed.toFixed(2)}s` : '';
    const meta = [label, sec].filter(Boolean).join('，');
    const suffix = meta ? `（${meta}）` : '';
    toast(valid.length > 1 ? `已重译这 ${valid.length} 句${suffix}` : `已更新这一句译文${suffix}`);
  } catch (e) {
    fail(e);
  } finally {
    btns.forEach(b => b.classList.remove('busy'));
  }
}

export function cueAction(act: string, i: number): void {
  const segs = S.doc.segments;
  const seg = segs[i];
  if (!seg) return;
  let split: any = null;
  let hintAction: { msg: string; label: string; run: () => void } | null = null;
  if (act === 'translate') {
    translateSegRefs([seg], i);
    return;
  }
  if (act === 'split') {
    const pos = lastCaret.i === i && lastCaret.field === 'src' && lastCaret.pos != null ? lastCaret.pos : null;
    const text = seg.text;
    const at = pos != null && pos > 0 && pos < text.length ? pos : Math.round(text.length / 2);
    const hadTr = !!(seg.tr || '').trim();
    snapshot();
    const mid = +(seg.start + (seg.end - seg.start) * at / Math.max(1, text.length)).toFixed(2);
    const part2 = { start: mid, end: seg.end, text: text.slice(at).trim(), tr: '' };
    split = { part1: seg, part2, mid, req: { start: seg.start, end: seg.end, before: text.slice(0, at), after: text.slice(at), guess: mid } };
    segs.splice(i + 1, 0, part2);
    seg.text = text.slice(0, at).trim();
    seg.end = mid;
    if (hadTr || S.doc.lang === 'en') {
      hintAction = { msg: '已拆成两句，可一键更新这两句的译文', label: '重译这两句', run: () => translateSegRefs([seg, part2], i) };
    }
  } else if (act === 'merge') {
    const next = segs[i + 1];
    if (!next) { toast('这已经是最后一句了'); return; }
    const hadTr = !!((seg.tr || '').trim() || (next.tr || '').trim());
    snapshot();
    const sep = /[A-Za-z0-9,.!?]$/.test(seg.text) && /^[A-Za-z0-9]/.test(next.text) ? ' ' : '';
    seg.text = seg.text + sep + next.text;
    seg.tr = [seg.tr, next.tr].filter(Boolean).join('');
    seg.end = next.end;
    segs.splice(i + 1, 1);
    if (hadTr || S.doc.lang === 'en') {
      hintAction = { msg: '已合并成一句', label: '重译这一句', run: () => translateSegRefs([seg], i) };
    }
  } else if (act === 'del') {
    snapshot();
    segs.splice(i, 1);
  }
  keepCueInPlace(i, renderCues);
  markDirty();
  if (split) snapSplit(i, split);
  if (hintAction) toast(hintAction.msg, { ms: 8000, action: { label: hintAction.label, run: hintAction.run } });
}

async function snapSplit(i: number, sp: any): Promise<void> {
  const v = $<HTMLVideoElement>('#video')!;
  const doc = S.doc;
  const path = S.path;
  v.pause();
  let t: number | null = null;
  try {
    const r = await Promise.race([
      api('split_time', { path, lang: doc.lang || 'zh', ...sp.req }),
      new Promise<any>(res => setTimeout(() => res({}), 15000)),
    ]);
    t = r && typeof r.t === 'number' ? r.t : null;
  } catch (_) {}
  const segs = S.doc === doc ? doc.segments : [];
  const still = segs[i] === sp.part1 && segs[i + 1] === sp.part2 && sp.part2.start === sp.mid && sp.part1.end === sp.mid;
  if (!still) return;
  if (t != null && Math.abs(t - sp.mid) >= 0.05) {
    sp.part1.end = sp.part2.start = t;
    keepCueInPlace(i, renderCues);
    markDirty();
  }
  S.userScrollAt = Date.now();
  bridge?.seek(sp.part2.start, true);
}

export function markDirty(): void {
  if (!S.doc) return;
  S.dirty = true;
  updateSaveLabel();
  clearTimeout(S.saveTimer);
  S.saveTimer = setTimeout(() => save(), 1200);
}

export function updateSaveLabel(): void {
  const b = $('#btnSave');
  if (!b) return;
  b.classList.toggle('dirty', S.dirty);
  b.title = S.dirty ? '有修改还没保存（会自动保存）' : (S.lastSaved ? `已保存 ${S.lastSaved}` : '保存（Ctrl+S）');
  const lbl = $('#saveLabel');
  if (lbl) lbl.textContent = S.saving ? '保存中…' : (S.dirty ? '保存' : (S.lastSaved ? '已保存' : '保存'));
}

export async function save(quiet = true): Promise<void> {
  if (!S.doc || !S.path) return;
  clearTimeout(S.saveTimer);
  if (S.saving) {
    await S.saving;
    if (!S.dirty) return;
  }
  const deferClean = !!(S.doc.summary_stale_dismissed && !Array.isArray(S.doc.summary_stale_dismissed_src));
  if (!deferClean) S.dirty = false;
  let conflict = false;
  const run = (async () => {
    try {
      const r = await api('save', { path: S.path, doc: S.doc, base_rev: S.rev || 0, force: !!S.forceSave });
      if (r.conflict) { S.dirty = true; conflict = true; return; }
      S.rev = r.rev;
      S.lastSaved = r.updated;
      S.docStale = !!r.stale;
      if (Array.isArray(r.summary_stale_dismissed_src)) S.doc.summary_stale_dismissed_src = r.summary_stale_dismissed_src;
      else delete S.doc.summary_stale_dismissed_src;
      if (deferClean) S.dirty = false;
      const staleChanged = 'summary_outdated' in r && !!r.summary_outdated !== S.summaryOutdated;
      if ('summary_outdated' in r) S.summaryOutdated = !!r.summary_outdated;
      const changesChanged = 'summary_changes' in r && r.summary_changes !== S.summaryChanges;
      if ('summary_changes' in r) S.summaryChanges = r.summary_changes;
      if (staleChanged || changesChanged) bridge?.renderSummaryStale();
      bridge?.syncLibFromDoc();
      if (!quiet) toast('已保存');
    } catch (e: any) {
      S.dirty = true;
      fail(new Error('保存失败：' + e.message));
    }
  })();
  S.saving = run;
  updateSaveLabel();
  await run;
  S.saving = null;
  updateSaveLabel();
  if (conflict) await onSaveConflict();
}

async function onSaveConflict(): Promise<void> {
  if (S.closing) { S.dirty = false; return; }
  if (S.conflictAsking) return;
  S.conflictAsking = true;
  try {
    const reload = await showConfirm(
      '这节课刚刚被后台的自动整理更新了（字幕、课程重点等）。\n\n确定：重新打开，看自动整理的结果（你刚才没保存的修改会丢掉）\n取消：保留你现在的版本，覆盖自动整理的结果',
      { title: '文件已被后台更新', okText: '重新打开', cancelText: '保留我的版本' }
    );
    if (reload) {
      S.dirty = false;
      clearTimeout(S.saveTimer);
      await bridge?.openPath(S.path!);
    } else {
      S.forceSave = true;
      try { await save(); } finally { S.forceSave = false; }
    }
  } finally {
    S.conflictAsking = false;
  }
}

export async function flushSave(): Promise<boolean> {
  await bridge?.savePosition(true);
  if (S.dirty) await save();
  else if (S.saving) await S.saving;
  return true;
}

export async function useVersion(which: string): Promise<void> {
  if (!S.doc) return;
  if (which === 'clear') {
    if (!S.doc.segments.length) return;
    if (!(await showConfirm('清空这节课的字幕？清空前会自动留一个历史版本，随时能恢复。', { okText: '清空', danger: true }))) return;
    S.doc.versions = S.doc.versions || [];
    S.doc.versions.unshift({ at: new Date().toLocaleString('zh-CN', { hour12: false }), count: S.doc.segments.length, segments: S.doc.segments });
    S.doc.versions = S.doc.versions.slice(0, 5);
    S.doc.segments = [];
    S.doc.doubts = [];
    S.undo = [];
    S.redo = [];
    renderCues();
    markDirty();
    bridge?.updateButtons();
    return;
  }
  const idx = +which;
  const ver = S.doc.versions?.[idx];
  if (!ver) return;
  if (!(await showConfirm(`恢复到 ${ver.at} 的版本（${ver.count} 句）？现在的字幕会放进历史版本里。`, { okText: '恢复' }))) return;
  const cur = S.doc.segments;
  S.doc.versions.splice(idx, 1);
  if (cur.length) S.doc.versions.unshift({ at: new Date().toLocaleString('zh-CN', { hour12: false }), count: cur.length, segments: cur });
  S.doc.versions = S.doc.versions.slice(0, 5);
  S.doc.segments = ver.segments;
  S.undo = [];
  S.redo = [];
  renderCues();
  markDirty();
  bridge?.updateButtons();
}

export function bindSubtitles(b: SubtitlesBridge): void {
  bridge = b;
  const cues = $('#cues');
  if (!cues) return;

  cues.addEventListener('wheel', () => { S.userScrollAt = Date.now(); }, { passive: true });
  cues.addEventListener('pointerdown', () => { S.userScrollAt = Date.now(); });

  cues.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    const ss = target.closest<HTMLElement>('[data-ss]');
    if (ss) {
      const k = +(ss.closest<HTMLElement>('.sub-shot')?.dataset.sk ?? -1);
      const x = S.doc?.sub_shots?.[k];
      if (!x) return;
      if (ss.dataset.ss === 'copy' || ss.dataset.ss === 'save') {
        api(ss.dataset.ss === 'copy' ? 'shot_copy' : 'shot_save', {
          path: S.path, t: x.t, crop: x.crop || null, marks: x.marks || null,
          name: `${S.doc.title}_${fmt(x.t).replace(/:/g, '-')}`,
        }).then(r => toast(ss.dataset.ss === 'copy' ? '已复制到剪贴板' : (r.path ? '已保存：' + r.path : ''))).catch(fail);
        return;
      }
      if (ss.dataset.ss === 'size') {
        e.stopPropagation();
        const shotEl = ss.closest<HTMLElement>('.sub-shot');
        const imgEl = shotEl?.querySelector('img') as HTMLImageElement | null;
        bridge?.openSizeMenu(ss, {
          w: x.w || null,
          cur: imgEl ? imgEl.clientWidth : 480,
          set: v => {
            setShotProp(x, 'w', v);
            if (shotEl) {
              shotEl.style.maxWidth = v ? `${v + 2}px` : '';
              shotEl.classList.toggle('sized', !!v);
            }
          },
          all: w => bridge?.sizeAllShots(w),
        });
        return;
      }
      moveSubShot(k, ss.dataset.ss!);
      return;
    }

    const simg = target.closest<HTMLImageElement>('.sub-shot img');
    if (simg?.src) { bridge?.showLightbox(simg.src); return; }
    const ts = target.closest<HTMLElement>('.ts, .tslink');
    if (ts) {
      const t = ts.dataset.t != null ? +ts.dataset.t : S.doc.segments[+(ts.closest<HTMLElement>('.cue')?.dataset.i ?? -1)]?.start;
      if (t != null) bridge?.seek(t, true);
      return;
    }
    const db = target.closest<HTMLElement>('[data-doubt]');
    if (db) {
      const i = +(db.closest<HTMLElement>('.cue')?.dataset.i ?? -1);
      if (db.dataset.doubt === 'play') playLoop(i);
      else resolveDoubt(i);
      return;
    }
    const act = target.closest<HTMLElement>('[data-act]');
    if (act) {
      const i = +(act.closest<HTMLElement>('.cue')?.dataset.i ?? -1);
      cueAction(act.dataset.act!, i);
      return;
    }
    const cue = target.closest<HTMLElement>('.cue');
    if (cue && !target.closest('.cue-tools, [data-act], [data-doubt], [data-ss]') && !(getSelection()?.toString() || '')) {
      const i = +(cue.dataset.i ?? -1);
      const seg = S.doc?.segments?.[i];
      if (seg) bridge?.seek(seg.start, true);
    }
  });

  cues.addEventListener('focusin', e => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.src, .tr');
    if (!el) return;
    S.editing = el;
    const i = +(el.closest<HTMLElement>('.cue')?.dataset.i ?? -1);
    const seg = S.doc?.segments?.[i];
    if (seg) {
      const raw = el.classList.contains('src') ? seg.text : (seg.tr || '');
      if (el.querySelector('mark')) el.textContent = raw;
      el.dataset.before = raw;
    }
    el.dataset.snap = '0';
  });

  cues.addEventListener('focusout', e => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.src, .tr');
    if (el) {
      if (el.classList.contains('src') && el.dataset.before !== undefined) {
        const i = +(el.closest<HTMLElement>('.cue')?.dataset.i ?? -1);
        recordFix(S.doc, S.doc?.segments?.[i], el.dataset.before, el.textContent || '', 'manual');
        delete el.dataset.before;
      }
      if (S.searchQuery) {
        const i = +(el.closest<HTMLElement>('.cue')?.dataset.i ?? -1);
        const seg = S.doc?.segments?.[i];
        if (seg) highlightPlainText(el, el.classList.contains('src') ? seg.text : (seg.tr || ''), S.searchQuery);
      }
    }
    if (S.editing === el) S.editing = null;
  });

  cues.addEventListener('input', e => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.src, .tr');
    if (!el) return;
    if (el.dataset.snap !== '1') {
      snapshot();
      el.dataset.snap = '1';
    }
    const i = +(el.closest<HTMLElement>('.cue')?.dataset.i ?? -1);
    const seg = S.doc?.segments?.[i];
    if (!seg) return;
    if (el.classList.contains('src')) seg.text = el.textContent || '';
    else seg.tr = el.textContent || '';
    markDirty();
  });

  cues.addEventListener('keyup', e => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.src, .tr');
    if (el) lastCaret = { i: +(el.closest<HTMLElement>('.cue')?.dataset.i ?? -1), field: el.classList.contains('src') ? 'src' : 'tr', pos: caretOffset(el) };
  });
  cues.addEventListener('mouseup', e => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.src, .tr');
    if (el) lastCaret = { i: +(el.closest<HTMLElement>('.cue')?.dataset.i ?? -1), field: el.classList.contains('src') ? 'src' : 'tr', pos: caretOffset(el) };
  });

  $('#btnUndo')!.onclick = () => undo();
  const btnRedo = $('#btnRedo');
  if (btnRedo) btnRedo.onclick = () => redo();
  $('#btnDoubts')!.onclick = nextDoubt;
  $('#btnSubShot')!.onclick = () => { if (!S.job) insertSubShot(); };
  $('#optReviewed')!.onchange = e => { if (S.doc) { S.doc.reviewed = (e.target as HTMLInputElement).checked; markDirty(); } };
}
