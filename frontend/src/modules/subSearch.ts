import { S } from '../core/state';
import { $, $$ } from '../core/dom';
import { toast } from '../components/toast';

export interface SubSearchBridge {
  ensureCueRendered: (i: number) => HTMLElement | null;
  cueEl: (i: number) => HTMLElement | null;
  updateCueHighlights: () => void;
  snapshot: () => void;
  recordFix: (doc: any, seg: any, before: string, after: string, by: string) => void;
  markDirty: () => void;
  renderCues: () => void;
}

let bridge: SubSearchBridge | null = null;

/**
 * 安全地将纯文本中的匹配关键词包装为 <mark> 元素，绝不使用 raw innerHTML。
 */
export function highlightPlainText(el: HTMLElement, text: string, query: string): void {
  const q = (query || '').trim();
  if (!q || !text) {
    el.textContent = text || '';
    return;
  }
  const lowText = text.toLowerCase();
  const lowQ = q.toLowerCase();
  if (!lowText.includes(lowQ)) {
    el.textContent = text;
    return;
  }
  el.textContent = '';
  let pos = 0;
  let idx = lowText.indexOf(lowQ, pos);
  while (idx !== -1) {
    if (idx > pos) el.appendChild(document.createTextNode(text.slice(pos, idx)));
    const mark = document.createElement('mark');
    mark.textContent = text.slice(idx, idx + q.length);
    el.appendChild(mark);
    pos = idx + q.length;
    idx = lowText.indexOf(lowQ, pos);
  }
  if (pos < text.length) el.appendChild(document.createTextNode(text.slice(pos)));
}

export function runSearch(jump: boolean): void {
  const input = $<HTMLInputElement>('#search');
  if (!input) return;
  const q = input.value.trim().toLowerCase();
  S.searchQuery = input.value.trim();

  $$('.cue.hit', $('#cues')!).forEach(el => el.classList.remove('hit', 'current'));
  S.hits = [];

  if (!q || !S.doc) {
    $('#searchCount')!.textContent = '';
    bridge?.updateCueHighlights();
    return;
  }

  S.doc.segments.forEach((s: any, i: number) => {
    if ((String(s.text || '') + ' ' + String(s.tr || '')).toLowerCase().includes(q)) S.hits.push(i);
  });

  bridge?.updateCueHighlights();
  S.hits.forEach(i => {
    const el = bridge?.cueEl(i);
    if (el) el.classList.add('hit');
  });

  if (S.hitPos >= S.hits.length) S.hitPos = S.hits.length ? 0 : -1;
  $('#searchCount')!.textContent = S.hits.length ? `${S.hitPos >= 0 ? S.hitPos + 1 : 0}/${S.hits.length}` : '无结果';

  if (jump && S.hits.length) {
    stepHit(1);
  }
}

export function stepHit(delta: number): void {
  if (!S.hits.length) return;
  if (S.hitPos < 0) S.hitPos = delta < 0 ? S.hits.length - 1 : 0;
  else S.hitPos = (S.hitPos + delta + S.hits.length) % S.hits.length;
  $$('.cue.current', $('#cues')!).forEach(el => el.classList.remove('current'));
  const targetIdx = S.hits[S.hitPos];
  const el = bridge?.ensureCueRendered(targetIdx);
  if (el) {
    el.classList.add('hit', 'current');
    el.scrollIntoView({ block: 'center' });
    S.userScrollAt = Date.now();
  }
  $('#searchCount')!.textContent = `${S.hitPos + 1}/${S.hits.length}`;
}

function canReplaceInSegment(seg: any, findText: string, replaceText: string): boolean {
  const re = new RegExp(findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  const before = seg.text || '';
  if (!re.test(before)) return false;
  re.lastIndex = 0;
  return before.replace(re, () => replaceText) !== before;
}

function replaceInSegment(seg: any, findText: string, replaceText: string): boolean {
  const re = new RegExp(findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  const before = seg.text || '';
  if (!re.test(before)) return false;
  re.lastIndex = 0;
  const after = before.replace(re, () => replaceText);
  if (after === before) return false;
  seg.text = after;
  bridge?.recordFix(S.doc, seg, before, after, 'manual');
  return true;
}

export function replaceOne(): void {
  if (!S.doc || !S.hits.length) return;
  const findText = ($<HTMLInputElement>('#search')?.value || '').trim();
  const replaceText = $<HTMLInputElement>('#replaceInput')?.value ?? '';
  if (!findText) return;
  const idx = S.hitPos >= 0 ? S.hits[S.hitPos] : S.hits[0];
  const seg = S.doc.segments?.[idx];
  if (!seg || !canReplaceInSegment(seg, findText, replaceText)) {
    toast('当前这一句原文里没有可替换的匹配词');
    return;
  }
  bridge?.snapshot();
  replaceInSegment(seg, findText, replaceText);
  bridge?.markDirty();
  bridge?.renderCues();
  toast('已替换 1 处并记入校对记录');
}

export function replaceAll(): void {
  if (!S.doc || !S.hits.length) return;
  const findText = ($<HTMLInputElement>('#search')?.value || '').trim();
  const replaceText = $<HTMLInputElement>('#replaceInput')?.value ?? '';
  if (!findText) return;
  const hasChange = S.hits.some(idx => {
    const seg = S.doc.segments?.[idx];
    return seg && canReplaceInSegment(seg, findText, replaceText);
  });
  if (!hasChange) {
    toast('没有可替换的原文内容');
    return;
  }
  bridge?.snapshot();
  let count = 0;
  for (const idx of S.hits) {
    const seg = S.doc.segments?.[idx];
    if (seg && replaceInSegment(seg, findText, replaceText)) count++;
  }
  bridge?.markDirty();
  bridge?.renderCues();
  toast(`已替换 ${count} 句并记入校对记录`);
}

export function bindSubSearch(b: SubSearchBridge): void {
  bridge = b;
  const searchInput = $<HTMLInputElement>('#search');
  if (searchInput) {
    searchInput.oninput = () => { S.hitPos = -1; runSearch(false); };
    searchInput.onkeydown = e => {
      if (e.key === 'Enter') { e.preventDefault(); stepHit(e.shiftKey ? -1 : 1); }
    };
  }
  const btnPrev = $('#btnSearchPrev');
  const btnNext = $('#btnSearchNext');
  if (btnPrev) btnPrev.onclick = () => stepHit(-1);
  if (btnNext) btnNext.onclick = () => stepHit(1);

  const btnToggle = $('#btnToggleReplace');
  const bar = $('#subReplaceBar');
  if (btnToggle && bar) {
    btnToggle.onclick = () => {
      bar.hidden = !bar.hidden;
      btnToggle.classList.toggle('active', !bar.hidden);
      if (!bar.hidden) $<HTMLInputElement>('#replaceInput')?.focus();
    };
  }
  const btnOne = $('#btnReplaceOne');
  const btnAll = $('#btnReplaceAll');
  if (btnOne) btnOne.onclick = replaceOne;
  if (btnAll) btnAll.onclick = replaceAll;
}
