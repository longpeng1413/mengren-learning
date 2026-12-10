import { S } from '../core/state';
import { $, $$, clamp, esc, safeSetHtml } from '../core/dom';
import { api } from '../core/api';
import { bookMd, StreamMdRenderer } from '../core/markdown';
import { showConfirm } from '../components/modal';
import { fail, toast } from '../components/toast';
import { syncUndoButtons } from '../core/undo';
import { runSteps } from './jobs';
import { streamAI, stepResult } from './chat';
import { showLightbox, saveClipRecord } from './summary';
import { flushSave, markDirty } from './subtitles';

export interface BookBridge {
  revealInLibrary: (p: string) => void;
  renderTeacherSelect: () => void;
  updateButtons: () => void;
  updateSaveLabel: () => void;
  renderLibrary: () => void;
  syncLibFromDoc: () => void;
  busyNotice: (d: any) => void;
  renderDoc: () => void;
  runJob: (id: string, label: string, opts?: any) => Promise<boolean>;
  stopTts: () => void;
}

let bridge: BookBridge | null = null;
const BOOK_LAYOUT_KEY = 'book-layout';
export let bookLayout: any = { src: 0, toc: 300, hide: {}, prev: null };
try { Object.assign(bookLayout, JSON.parse(localStorage.getItem(BOOK_LAYOUT_KEY) || '{}')); } catch (_) {}

let bookEditing = false;
let bkChatMode = false;
let bkChatScope = 'chapter';
let srcSeq = 0;
let figWatch: IntersectionObserver | null = null;

export function saveBookLayout(): void {
  try { localStorage.setItem(BOOK_LAYOUT_KEY, JSON.stringify(bookLayout)); } catch (_) {}
}

export function setMode(mode: 'media' | 'book'): void {
  S.mode = mode;
  document.body.classList.toggle('mode-book', mode === 'book');
  $('#bookMain')!.hidden = mode !== 'book';
  if (mode === 'book') {
    $('#stageMain')!.hidden = true;
    S.srcSeq = (S.srcSeq || 0) + 1;
    const v = $<HTMLVideoElement>('#video')!;
    v.pause();
    v.removeAttribute('src');
    v.load();
  }
}

export function bookShift(): number | null {
  const s = S.doc?.shift;
  return s === null || s === undefined || s === '' ? null : +s;
}

export function pageRef(n: number): string {
  const s = bookShift();
  return s !== null && n - s >= 1 ? `P${n - s}` : `PDF 第 ${n} 页`;
}

export function updateShiftHint(): void {
  const s = bookShift();
  const el = $('#bkShiftHint');
  if (el) el.textContent = s === null ? '不填就写成「PDF 第 X 页」' : `锚点：PDF 第 ${s + 1} 页 = P1`;
}

export function bookJump(n: number): void {
  if (!S.doc || S.mode !== 'book') return;
  n = clamp(Math.round(n), 1, (S.book && S.book.pages) || 1);
  if (S.viewer) $<HTMLIFrameElement>('#bookPdf')!.src = S.viewer + '#page=' + n;
  else $('#bp-' + n)?.scrollIntoView({ block: 'start' });
}

function chapterState(c: any): string {
  return (c.md || '').trim() ? '<span class="ch-state ok">✓ 已整理</span>' : '<span class="ch-state">未整理</span>';
}

export function applyBookLayout(): void {
  const h = bookLayout.hide || {};
  const main = $('#bookMain')!;
  for (const k of ['src', 'toc', 'note']) $(`#bookMain [data-col="${k}"]`)?.classList.toggle('collapsed', !!h[k]);
  main.classList.toggle('note-hidden', !!h.note);
  main.classList.toggle('src-hidden', !!h.src);
  $('#bookLeft')!.style.width = bookLayout.src ? bookLayout.src + 'px' : '';
  $('#bookToc')!.style.width = (bookLayout.toc || 300) + 'px';
  $('#bookSplit')!.hidden = !!h.src || (!!h.toc && !!h.note);
  $('#bookSplit2')!.hidden = !!h.toc || !!h.note;
  $('#bkZoom')!.textContent = h.src && h.toc && !h.note ? '还原' : '放大';
}

function setBookCol(k: string, hidden: boolean): void {
  bookLayout.hide = { ...(bookLayout.hide || {}), [k]: hidden };
  bookLayout.prev = null;
  applyBookLayout();
  saveBookLayout();
}

function bookZoom(): void {
  const h = bookLayout.hide || {};
  if (h.src && h.toc && !h.note) bookLayout.hide = bookLayout.prev || {};
  else { bookLayout.prev = { ...h }; bookLayout.hide = { src: true, toc: true, note: false }; }
  applyBookLayout();
  saveBookLayout();
}

export function openBook(d: any): void {
  S.path = d.path;
  S.doc = d.doc;
  S.info = { has_video: false, book: d.book };
  S.book = d.book;
  S.viewer = d.viewer;
  S.pending = d.pending || [];
  bridge?.revealInLibrary(d.path);
  S.undo = [];
  S.redo = [];
  S.sumUndo = [];
  S.sumRedo = [];
  S.searchQuery = '';
  S.hits = [];
  S.hitPos = -1;
  const searchEl = $<HTMLInputElement>('#search');
  if (searchEl) searchEl.value = '';
  const searchCnt = $('#searchCount');
  if (searchCnt) searchCnt.textContent = '';
  syncUndoButtons();
  S.dirty = false;
  S.lastSaved = d.doc.updated || null;
  S.rev = d.doc.rev || 0;
  S.bookSel = S.bookSel && S.bookSel.path === d.path ? S.bookSel : { path: d.path, i: -1 };
  S.bookChecked = new Set();
  setMode('book');
  $('#empty')!.hidden = true;
  $('#fileTitle')!.textContent = d.doc.title;
  $('#fileTitle')!.title = d.path;
  document.title = `${d.doc.title} - 猛人学习`;
  $<HTMLInputElement>('#bkTitle')!.value = d.doc.title || '';
  $<HTMLInputElement>('#bkAuthor')!.value = d.doc.author || '';
  const s = bookShift();
  $<HTMLInputElement>('#bkFirst')!.value = s === null ? '' : String(s + 1);
  $<HTMLElement>('#bkFirst')!.closest<HTMLElement>('.field')!.hidden = d.book.kind !== 'pdf';
  $('#bkInfo')!.textContent = `${d.book.kind_name}，${d.book.pages} ${d.book.unit}，约 ${Math.round(d.book.chars / 1000)} 千字，${d.book.figures} 页有图表`
    + (d.book.kind === 'pdf' && d.book.detected_shift === null ? '。没认出书上的页码，请填上面的「书上第 1 页是 PDF 第几页」' : '')
    + (d.book.scan && d.book.chars < d.book.pages * 50 ? '。⚠ 这个 PDF 几乎没有文字，请先点下面的「识别文字（OCR）」' : '')
    + (d.book.companion ? `。同时参考同名 Word「${d.book.companion}」的正文` : '')
    + (!d.book.toc && (d.doc.chapters || []).every((c: any) => /^第 \d+–\d+ 页$|^全文$/.test(c.title)) ? '。⚠ 没认出章节，建议点「AI 读目录分章」' : '');
  updateShiftHint();
  if (d.viewer) {
    $('#bookPdf')!.hidden = false;
    $('#bookText')!.hidden = true;
    $<HTMLIFrameElement>('#bookPdf')!.src = d.viewer;
  } else {
    $('#bookPdf')!.hidden = true;
    $('#bookText')!.hidden = false;
    $('#bookText')!.innerHTML = '<div class="muted">正在读取…</div>';
    const bPath = d.path;
    api('book_pages', { path: bPath }).then(r => {
      if (S.mode !== 'book' || S.path !== bPath) return;
      safeSetHtml(
        $('#bookText'),
        r.pages.map((p: any) => `<div class="bpage" id="bp-${p.n}"><span class="bref">第 ${p.n} ${S.book.unit || '段'}</span>${esc(p.text)}${p.images.map((u: string) => `<img src="${esc(u)}" alt="">`).join('')}</div>`).join('')
      );
    }).catch(e => { if (S.path === bPath) fail(e); });
  }
  $<HTMLDetailsElement>('#bkMetaBox')!.open = $('#bkInfo')!.textContent!.includes('⚠') || !(d.doc.chapters || []).some((c: any) => (c.md || '').trim());
  $('#bkSrcMode [data-m=orig]')!.textContent = d.viewer ? 'PDF' : '原样';
  const bkOcrBtn = $<HTMLButtonElement>('#bkOcr')!;
  bkOcrBtn.hidden = !(d.book.kind === 'pdf' && d.book.scan);
  bkOcrBtn.textContent = d.book.chars < d.book.pages * 50 ? '识别文字（OCR）' : '重新识别文字';
  bkOcrBtn.classList.toggle('primary', d.book.chars < d.book.pages * 50);
  $('#bkSrcText')!.innerHTML = '';
  delete $('#bkSrcText')!.dataset.key;
  applyBookLayout();
  setSrcMode(false);
  bridge?.renderTeacherSelect();
  renderBook();
  bridge?.updateButtons();
  bridge?.updateSaveLabel();
  bridge?.renderLibrary();
  bridge?.busyNotice(d);
}

export function renderBook(): void {
  const d = S.doc;
  const list = $('#bkChapters')!;
  const chs = d.chapters || [];
  list.innerHTML = `<div class="ch-row overview ${S.bookSel.i === -2 ? 'active' : ''}" data-ch="-2"><span>📘</span><span>00、全书总览</span>${(d.overview || '').trim() ? '<span class="ch-state ok">✓ 已生成</span>' : '<span class="ch-state">未生成</span>'}</div>`
    + chs.map((c: any, i: number) => (c.part && c.part !== (chs[i - 1] || {}).part ? `<div class="ch-part">${esc(c.part)}</div>` : '')
      + `<div class="ch-row ${S.bookSel.i === i ? 'active' : ''} ${c.part ? 'in-part' : ''}" data-ch="${i}">
      <input type="checkbox" data-chk ${S.bookChecked.has(i) ? 'checked' : ''} title="勾选后点「整理选中的章节」">
      <input type="text" data-f="title" value="${esc(c.title)}" title="章名（可以直接改）">
      ${chapterState(c)}
      <span class="ch-pages">PDF 第<input type="number" data-f="start" value="${c.start}" min="1">–<input type="number" data-f="end" value="${c.end}" min="1">页
        <span class="grow"></span><button data-delch title="删除这一章（不影响原文）">✕ 删除</button></span></div>`).join('');
  renderTocCount();
  renderChapterView();
  bridge?.updateButtons();
}

function renderTocCount(): void {
  const chs = (S.doc && S.doc.chapters) || [];
  $('#bkTocCount')!.textContent = chs.length ? `共 ${chs.length} 章 · 已整理 ${chs.filter((c: any) => (c.md || '').trim()).length}` : '';
  $('#bkMetaSum')!.textContent = S.doc ? ` · 《${S.doc.title || ''}》${bookShift() === null ? '' : ` · 书上第 1 页 = PDF 第 ${bookShift()! + 1} 页`}` : '';
}

function hydrateBookFigs(root: HTMLElement): void {
  const path = S.path;
  $$('.book-fig', root).forEach(fig => {
    api('book_fig', { path, n: +(fig.dataset.pn || 0), region: fig.dataset.reg || '' })
      .then(r => { const img = fig.querySelector('img'); if (img && S.path === path) img.src = r.src; })
      .catch(() => { fig.querySelector('figcaption')?.insertAdjacentText('beforeend', '（图裁不出来）'); });
  });
}

function renderChapterView(): void {
  const d = S.doc;
  const i = S.bookSel.i;
  const c = i >= 0 ? (d.chapters || [])[i] : null;
  const text = i === -2 ? d.overview : (c ? c.md : '');
  bridge?.stopTts();
  $<HTMLButtonElement>('#bkTts')!.disabled = !(text || '').trim();
  $('#bkViewTitle')!.textContent = i === -2 ? '00、全书总览' : (c ? `${String(i + 1).padStart(2, '0')}、${c.title}（${pageRef(c.start)}–${pageRef(c.end)}）` : '');
  const view = $('#bkView')!;
  if ((text || '').trim()) {
    safeSetHtml(view, bookMd(text));
  } else {
    view.innerHTML = `<div class="ai-empty">${i === -2 ? '章节整理好以后，点「全书总览」生成。' : c ? '这一章还没整理。点「整理选中的章节」开始。' : '先核对上面的书名、作者和页码，再看看章节分得对不对，然后整理。'}</div>`;
  }
  hydrateBookFigs(view);
  $<HTMLButtonElement>('#bkEdit')!.disabled = !(i === -2 || c);
  $<HTMLButtonElement>('#bkCopy')!.disabled = !(text || '').trim();
  $('#bkViewHint')!.textContent = c && c.note ? c.note : '';
  if (bookEditing) toggleBookEdit(false);
  if (S.srcRead) loadSrcText();
  if (bkChatMode) renderBookChat();
}

function setSrcMode(read: boolean, auto = false): Promise<boolean> {
  S.srcRead = read;
  S.srcAuto = read && !!auto;
  $$('#bkSrcMode button').forEach(b => b.classList.toggle('on', (b.dataset.m === 'read') === read));
  $('#bkSrcText')!.hidden = !read;
  $(S.viewer ? '#bookPdf' : '#bookText')!.hidden = read;
  if (!read) return Promise.resolve(true);
  return loadSrcText();
}

async function loadSrcText(): Promise<boolean> {
  const box = $('#bkSrcText')!;
  const i = S.bookSel.i;
  const c = i >= 0 ? (S.doc.chapters || [])[i] : null;
  const a = c ? c.start : 1;
  const b = c ? c.end : ((S.book && S.book.pages) || 1);
  const path = S.path;
  const key = `${path}|${a}-${b}|${c ? c.title : ''}`;
  if (box.dataset.key === key) return true;
  const my = ++srcSeq;
  box.dataset.key = key;
  box.innerHTML = '<div class="muted">正在读取原文…</div>';
  try {
    const r = await api('book_read', { path, start: a, end: b, shift: bookShift() });
    if (my !== srcSeq || S.path !== path) return false;
    safeSetHtml(
      box,
      `<h3>${esc(c ? c.title : '全书')}<span class="muted small-text tts-skip">　原文 ${esc(pageRef(a))}–${esc(pageRef(b))}</span></h3>`
      + (r.pages.map((p: any) => `<div class="bpage"><a class="pglink bref" data-n="${p.n}" title="在 PDF 里看这一页">${esc(p.ref)}</a>`
        + p.paras.map((x: string) => `<p>${esc(x)}</p>`).join('')
        + p.images.map((u: string) => `<img class="bfig-img" src="${esc(u)}" alt="" title="点开放大">`).join('')
        + (r.pdf && p.figure ? `<div class="bfig tts-skip" data-n="${p.n}"><div class="muted small-text">这一页有图表（朗读时跳过，点图放大）</div></div>` : '') + '</div>').join('')
        || '<div class="muted">这几页没有文字</div>')
    );
    box.scrollTop = 0;
    watchFigs(box);
    return true;
  } catch (e: any) {
    if (my === srcSeq) {
      delete box.dataset.key;
      box.innerHTML = `<div class="muted">读不出原文：${esc(e.message)}</div>`;
    }
    return false;
  }
}

function watchFigs(box: HTMLElement): void {
  if (figWatch) figWatch.disconnect();
  figWatch = new IntersectionObserver(ents => ents.forEach(en => {
    if (!en.isIntersecting) return;
    const el = en.target as HTMLElement;
    figWatch?.unobserve(el);
    api('book_page_img', { path: S.path, n: +(el.dataset.n || 0) }).then(r => {
      if (el.isConnected) el.insertAdjacentHTML('beforeend', `<img class="bfig-img" src="${esc(r.src)}" alt="第 ${el.dataset.n} 页" title="点开放大">`);
    }).catch(() => {});
  }), { root: box, rootMargin: '800px 0px' });
  $$('.bfig', box).forEach(el => figWatch!.observe(el));
}

function toggleBookEdit(on?: boolean): void {
  bookEditing = on ?? !bookEditing;
  if (bookEditing) bridge?.stopTts();
  $('#bkEditor')!.hidden = !bookEditing;
  $('#bkView')!.hidden = bookEditing || bkChatMode;
  $('#bkEdit')!.textContent = bookEditing ? '完成编辑' : '编辑';
  const i = S.bookSel.i;
  if (bookEditing) $<HTMLTextAreaElement>('#bkEditor')!.value = i === -2 ? (S.doc.overview || '') : ((S.doc.chapters[i] || {}).md || '');
  else {
    const keep = bookEditing;
    bookEditing = false;
    renderChapterView();
    bookEditing = keep;
  }
}

function bookChatWhere(): { scope: string; key: string; i: number; c: any } {
  const i = S.bookSel ? S.bookSel.i : -1;
  const c = i >= 0 ? (S.doc.chapters || [])[i] : null;
  return bkChatScope === 'book' || !c ? { scope: 'book', key: 'book', i: -1, c: null } : { scope: 'chapter', key: `ch:${c.start}-${c.end}`, i, c };
}

export function setNoteMode(chat: boolean): void {
  bkChatMode = !!chat;
  if (bkChatMode && bookEditing) toggleBookEdit(false);
  if (bkChatMode) bridge?.stopTts();
  $$('#bkNoteMode button').forEach(b => b.classList.toggle('on', (b.dataset.m === 'chat') === bkChatMode));
  $('#bookNote')!.classList.toggle('chat-mode', bkChatMode);
  $('#bkChat')!.hidden = !bkChatMode;
  $('#bkView')!.hidden = bkChatMode || bookEditing;
  if (bkChatMode) {
    renderBookChat();
    $('#bkChatInput')!.focus();
  }
}

function renderBookChat(): void {
  if (!bkChatMode || !S.doc) return;
  const w = bookChatWhere();
  $$('#bkChatScope button').forEach(b => b.classList.toggle('on', b.dataset.s === w.scope));
  $('#bkChatHint')!.textContent = w.scope === 'book' ? 'AI 读全部章节的笔记，再从原文里挑出和问题相关的页' : `AI 读「${w.c.title}」的原文全文和笔记`;
  $<HTMLTextAreaElement>('#bkChatInput')!.placeholder = (w.scope === 'book' ? '问整本书…' : '问这一章…') + '（Enter 发送，Shift+Enter 换行）';
  const msgs = ((S.doc.book_chat || {})[w.key]) || [];
  const box = $('#bkChatBox')!;
  if (msgs.length) {
    safeSetHtml(box, msgs.map((m: any) => `<div class="msg ${m.role}"><div class="bubble ${m.role === 'assistant' ? 'md' : ''}">${m.role === 'assistant' ? bookMd(m.content) : esc(m.content)}</div></div>`).join(''));
  } else {
    box.innerHTML = `<div class="ai-empty">${w.scope === 'book' ? 'AI 读过全部章节的提炼笔记，回答时再从原文里挑出和问题相关的页。' : `AI 读过「${esc(w.c.title)}」的原文全文和提炼笔记。`}<br>回答里的页码可以点，原书那一列会跳到那一页。</div>`;
  }
  box.scrollTop = box.scrollHeight;
}

async function sendBookChat(q: string): Promise<void> {
  q = (q || '').trim();
  if (!q || !S.doc || S.chatAbort) return;
  const w = bookChatWhere();
  const path = S.path;
  const doc = S.doc;
  doc.book_chat = doc.book_chat || {};
  const list = (doc.book_chat[w.key] = doc.book_chat[w.key] || []);
  list.push({ role: 'user', content: q });
  $<HTMLTextAreaElement>('#bkChatInput')!.value = '';
  renderBookChat();

  const box = $('#bkChatBox')!;
  box.insertAdjacentHTML('beforeend', '<div class="msg assistant"><div class="bubble md typing"></div></div>');
  const bubble = box.lastElementChild!.firstElementChild as HTMLElement;
  const renderer = new StreamMdRenderer(bubble, { renderFn: bookMd, scrollBox: box });
  $('#bkChatSend')!.textContent = '停止';
  const sameBook = () => S.path === path && S.doc === doc;
  let lastText = '';
  try {
    const text = await streamAI({ api: 'book_chat', path, scope: w.scope, i: w.i, key: w.key, messages: list }, t => {
      lastText = t;
      if (sameBook() && bubble.isConnected) {
        bubble.classList.remove('typing');
        renderer.update(t);
      }
    });
    renderer.flush();
    if (!sameBook()) return;
    list.push({ role: 'assistant', content: text.trim() });
  } catch (e: any) {
    if (!sameBook()) return;
    if (e.name === 'AbortError') {
      renderer.flush();
      const t = lastText.trim() || bubble.innerText.trim();
      if (t) list.push({ role: 'assistant', content: t + '（已停止）' });
    } else {
      fail(e);
      list.pop();
      $<HTMLTextAreaElement>('#bkChatInput')!.value = q;
    }
  } finally {
    renderer.destroy();
    if (!S.chatAbort) $('#bkChatSend')!.textContent = '发送';
  }
  if (sameBook()) {
    renderBookChat();
    syncBookFromDisk();
  }
}

export function bookSrcSource() {
  const i = S.bookSel ? S.bookSel.i : -1;
  return { root: $('#bkSrcText'), pane: 'booksrc:' + i, name: '原文', anchor: $('#bookLeft .bk-col-head'), onClose: () => { if (S.srcAuto) setSrcMode(false); } };
}

function bookGo(n: number): void {
  if ((bookLayout.hide || {}).src) setBookCol('src', false);
  if (S.srcRead) setSrcMode(false);
  bookJump(n);
}

export async function syncBookFromDisk(): Promise<void> {
  const idle = () => S.mode === 'book' && S.doc && !S.job && !S.dirty && !bookEditing && !S.chatAbort && !$('#bkChapters')?.contains(document.activeElement);
  if (!idle()) return;
  const path = S.path;
  try {
    const r = await api('doc', { path });
    if (S.path !== path || !idle() || (r.doc.rev || 0) === S.rev) return;
    S.doc = r.doc;
    S.rev = r.doc.rev || 0;
    S.lastSaved = r.doc.updated || S.lastSaved;
    S.pending = r.pending || [];
    bridge?.syncLibFromDoc();
    renderBook();
  } catch (_) {}
}

export function keepNotes(old: any[], chs: any[]): { chapters: any[]; kept: number } {
  let kept = 0;
  const chapters = chs.map(c => {
    const o = old.find(x => +x.start === +c.start && +x.end === +c.end && (x.md || '').trim());
    if (!o) return { ...c, md: '' };
    kept++;
    return { ...c, md: o.md, ...(o.updated ? { updated: o.updated } : {}), ...(o.note ? { note: o.note } : {}) };
  });
  return { chapters, kept };
}

export function bookLive(items: any[]): void {
  for (const x of items) {
    const c = x.kind === 'chapter' && S.doc && (S.doc.chapters || [])[x.i];
    if (!c || c.title !== x.title || +c.start !== +x.start || +c.end !== +x.end) continue;
    Object.assign(c, { md: x.md, updated: x.updated, note: x.note });
    const st = $(`#bkChapters .ch-row[data-ch="${x.i}"] .ch-state`);
    if (st) st.outerHTML = chapterState(c);
    renderTocCount();
    if (S.bookSel.i === x.i && !bookEditing) renderChapterView();
  }
}

export async function bookOrganize(indexes: number[]): Promise<boolean> {
  if (!indexes.length) { toast('没有要整理的章节', { error: true }); return false; }
  try {
    const res = await runSteps(['organize'], '正在整理…', { opts: { chapters: indexes }, onItems: bookLive });
    if (res.status === 'detached') return false;
    const out = stepResult(res, 'organize');
    if (out && out.chapters) S.bookSel.i = indexes[indexes.length - 1];
    bridge?.renderDoc();
    if (!out) return false;
    if (out.skipped !== undefined) { toast(out.skipped); return true; }
    toast(`整理好了 ${out.chapters} 章${out.added ? `，查漏补了 ${out.added} 条` : ''}。核对后可以点「全书总览」和「剪藏」`, { ms: 8000 });
    return true;
  } catch (e) { fail(e); return false; }
}

export async function bookOverview(): Promise<void> {
  if (!(S.doc.chapters || []).some((c: any) => (c.md || '').trim())) { toast('还没有整理好的章节', { error: true }); return; }
  try {
    const res = await runSteps(['overview'], 'AI 正在写全书总览…', { opts: { allow_partial: true } });
    if (res.status === 'detached') return;
    const out = stepResult(res, 'overview');
    if (out && out.skipped === undefined) S.bookSel.i = -2;
    bridge?.renderDoc();
    if (out) toast(out.skipped !== undefined ? out.skipped : '全书总览写好了');
  } catch (e) { fail(e); }
}

async function bookOcr(): Promise<void> {
  const ok = await showConfirm(
    '用 Windows 自带的文字识别，把这本扫描书的每一页认成文字（在这台电脑上识别，不联网、不花钱，300 页大约 2 分钟）。\n\n识别完会另外生成一份带文字层的 PDF，原来的文件不动；这本新文件会加进媒体库。继续吗？',
    { title: '扫描版 PDF 文字识别' }
  );
  if (!ok) return;
  try {
    const r = await api('book_ocr', { path: S.path });
    let out: any = null;
    await bridge?.runJob(r.job, '正在识别文字…', { onDone: (job: any) => { out = job.result; } });
    if (out && out.path) {
      await api('library_add_files', { paths: [out.path] }).catch(() => {});
      await (window as any).loadLibrary?.();
      toast(`识别好了（${out.pages} 页），已经打开可搜索的这一份`, { ms: 8000 });
      await (window as any).openPath?.(out.path);
    }
  } catch (e) { fail(e); }
}

async function bookAiToc(): Promise<void> {
  if ((S.doc.chapters || []).some((c: any) => (c.md || '').trim())) {
    const ok = await showConfirm('重新分章：起止页没变的章保留已经整理的内容，其他的要重新整理。继续吗？', { title: 'AI 读目录分章' });
    if (!ok) return;
  }
  try {
    const r = await api('book_chapters', { path: S.path, ai: true, shift: bookShift() });
    await bridge?.runJob(r.job, 'AI 正在读目录…', {
      onDone: (job: any) => {
        const chs = job.result.chapters || [];
        S.doc.chapters = chs;
        S.bookChecked.clear();
        S.bookSel.i = chs.length ? 0 : -1;
        renderBook();
        markDirty();
        toast(`分好了 ${chs.length} 章`);
      },
    });
  } catch (e) { fail(e); }
}

export async function bookClip(): Promise<void> {
  try {
    await flushSave();
    const path = S.path!;
    const doc = S.doc;
    const title = doc.title || '';
    let r = await api('book_clip', { path, doc });
    if (r.conflict) {
      const ok = await showConfirm(
        `下面这些笔记上次剪藏后在 Obsidian 里改过：\n${r.changed.join('\n')}\n\n继续剪藏会用软件里的内容更新软件写的那些小节。改过的笔记会先备份到：\n%APPDATA%\\猛人学习\\backups\\笔记\n\n要继续剪藏吗？`,
        { title: '笔记在 Obsidian 里被修改过', okText: '继续剪藏' }
      );
      if (!ok) { toast('没有剪藏'); return; }
      r = await api('book_clip', { path, doc, force: true });
    }
    const here = await saveClipRecord(path, doc, { path: r.folder, time: r.time, files: r.files });
    toast((here ? '' : `《${title}》`) + `已剪藏 ${r.count} 篇笔记到 Obsidian`, {
      action: { label: '打开文件夹', run: () => api('reveal', { target: r.folder }) },
      ms: 8000,
    });
  } catch (e) { fail(e); }
}

export function bindBook(b: BookBridge): void {
  bridge = b;
  setInterval(syncBookFromDisk, 20000);

  $<HTMLInputElement>('#bkTitle')!.onchange = e => { if (S.doc) { S.doc.title = (e.target as HTMLInputElement).value.trim() || S.doc.title; $('#fileTitle')!.textContent = S.doc.title; renderTocCount(); markDirty(); } };
  $<HTMLInputElement>('#bkAuthor')!.onchange = e => { if (S.doc) { S.doc.author = (e.target as HTMLInputElement).value.trim(); markDirty(); } };
  $<HTMLInputElement>('#bkFirst')!.onchange = e => {
    if (!S.doc) return;
    const v = (e.target as HTMLInputElement).value.trim();
    S.doc.shift = v ? Math.max(0, (+v || 1) - 1) : null;
    updateShiftHint();
    renderTocCount();
    renderChapterView();
    markDirty();
  };

  $('#bkChapters')!.addEventListener('click', async e => {
    const target = e.target as HTMLElement;
    const row = target.closest<HTMLElement>('.ch-row');
    if (!row) return;
    const i = +(row.dataset.ch || -1);
    if (target.matches('[data-chk]')) {
      if ((target as HTMLInputElement).checked) S.bookChecked.add(i);
      else S.bookChecked.delete(i);
      return;
    }
    if (target.matches('[data-delch]')) {
      const c = S.doc.chapters[i];
      if ((c.md || '').trim() && !(await showConfirm(`删除「${c.title}」？已整理的内容也会删掉。`, { okText: '删除', danger: true }))) return;
      S.doc.chapters.splice(i, 1);
      S.bookChecked.clear();
      if (S.bookSel.i >= S.doc.chapters.length) S.bookSel.i = S.doc.chapters.length - 1;
      renderBook();
      markDirty();
      return;
    }
    if (target.matches('input[data-f]')) return;
    S.bookSel = { path: S.path, i };
    $$('#bkChapters .ch-row').forEach(r => r.classList.toggle('active', +(r.dataset.ch || -1) === i));
    renderChapterView();
    if (i >= 0 && S.doc.chapters[i]) bookJump(S.doc.chapters[i].start);
  });

  $('#bkChapters')!.addEventListener('change', e => {
    const target = e.target as HTMLInputElement;
    if (!target.matches('input[data-f]')) return;
    const row = target.closest<HTMLElement>('.ch-row')!;
    const c = S.doc.chapters[+(row.dataset.ch || 0)];
    if (!c) return;
    if (target.dataset.f === 'title') c.title = target.value.trim() || c.title;
    else {
      c[target.dataset.f!] = clamp(+target.value || 1, 1, S.book.pages);
      if (c.end < c.start) c.end = c.start;
    }
    renderChapterView();
    markDirty();
  });

  $('#bkRun')!.onclick = () => {
    if (S.job) return;
    const idx = S.bookChecked.size ? [...S.bookChecked].sort((a, b) => a - b) : (S.bookSel.i >= 0 ? [S.bookSel.i] : []);
    bookOrganize(idx);
  };
  $('#bkRunAll')!.onclick = () => { if (!S.job) bookOrganize(S.doc.chapters.map((c: any, i: number) => (c.md || '').trim() ? -1 : i).filter((i: number) => i >= 0)); };
  $('#bkOverview')!.onclick = () => { if (!S.job) bookOverview(); };
  $('#bkAiToc')!.onclick = () => { if (!S.job) bookAiToc(); };
  $('#bkOcr')!.onclick = () => { if (!S.job) bookOcr(); };
  $('#bkAddCh')!.onclick = () => {
    const last = S.doc.chapters[S.doc.chapters.length - 1];
    const start = last ? Math.min(last.end + 1, S.book.pages) : 1;
    S.doc.chapters.push({ title: '新的一章', start, end: S.book.pages, md: '' });
    S.bookSel.i = S.doc.chapters.length - 1;
    renderBook();
    markDirty();
  };
  $('#bkEdit')!.onclick = () => toggleBookEdit();
  $<HTMLTextAreaElement>('#bkEditor')!.addEventListener('input', e => {
    const i = S.bookSel.i;
    const val = (e.target as HTMLTextAreaElement).value;
    if (i === -2) S.doc.overview = val;
    else if (S.doc.chapters[i]) S.doc.chapters[i].md = val;
    markDirty();
  });
  $('#bkCopy')!.onclick = () => {
    const i = S.bookSel.i;
    navigator.clipboard.writeText(i === -2 ? S.doc.overview : S.doc.chapters[i].md).then(() => toast('已复制'));
  };
  $('#bkView')!.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    const fimg = target.closest<HTMLImageElement>('.book-fig img');
    if (fimg?.src) { showLightbox(fimg.src); return; }
    const a = target.closest<HTMLElement>('.pglink');
    if (!a) return;
    if (a.dataset.n) bookJump(+a.dataset.n);
    else { const s = bookShift(); bookJump(+(a.dataset.p || 0) + (s === null ? 0 : s)); }
  });
  $('#bookMain')!.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    const hide = target.closest<HTMLElement>('[data-hide]');
    const show = target.closest<HTMLElement>('[data-show]');
    if (hide) setBookCol(hide.dataset.hide!, true);
    else if (show) setBookCol(show.dataset.show!, false);
  });
  $('#bkZoom')!.onclick = bookZoom;
  $('#bkNoteMode')!.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-m]'); if (b && S.doc) setNoteMode(b.dataset.m === 'chat'); });
  $('#bkChatScope')!.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-s]');
    if (!b || S.chatAbort) return;
    if (b.dataset.s === 'chapter' && !(S.bookSel.i >= 0)) { toast('先在目录里点一章'); return; }
    bkChatScope = b.dataset.s!;
    renderBookChat();
  });
  $('#bkChatSend')!.onclick = () => { if (S.chatAbort) S.chatAbort.abort(); else sendBookChat($<HTMLTextAreaElement>('#bkChatInput')!.value); };
  $<HTMLTextAreaElement>('#bkChatInput')!.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendBookChat((e.target as HTMLTextAreaElement).value); }
  });
  $('#bkChips')!.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-q]'); if (b) sendBookChat(b.dataset.q!); });
  $('#bkChatClear')!.onclick = async () => {
    const w = bookChatWhere();
    if (S.chatAbort || !((S.doc.book_chat || {})[w.key] || []).length) return;
    if (!(await showConfirm(w.scope === 'book' ? '清空整本书的 AI 对话记录？' : `清空「${w.c.title}」的 AI 对话记录？`, { okText: '清空', danger: true }))) return;
    try { await api('book_chat_clear', { path: S.path, key: w.key }); delete S.doc.book_chat[w.key]; renderBookChat(); syncBookFromDisk(); } catch (e) { fail(e); }
  };
  $('#bkChatBox')!.addEventListener('click', e => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('.pglink');
    if (!a) return;
    if (a.dataset.n) bookGo(+a.dataset.n);
    else { const s = bookShift(); bookGo(+(a.dataset.p || 0) + (s === null ? 0 : s)); }
  });
  $('#bkSrcMode')!.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-m]'); if (b && S.doc) setSrcMode(b.dataset.m === 'read'); });
  $('#bkSrcTts')!.onclick = () => { if (S.doc) { setSrcMode(true, true).then(ok => { if (ok) (window as any).TTS?.button(bookSrcSource()); }); } };
  $('#bkSrcText')!.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    const img = target.closest<HTMLImageElement>('.bfig-img');
    if (img) { showLightbox(img.src); return; }
    const a = target.closest<HTMLElement>('.pglink');
    if (a) { setSrcMode(false); bookJump(+(a.dataset.n || 1)); }
  });

  const bindBookSplit = (sel: string, fn: (ev: PointerEvent) => void) => {
    const bar = $(sel);
    if (!bar) return;
    let drag = false;
    bar.addEventListener('pointerdown', (e: PointerEvent) => {
      if (e.button !== 0) return;
      drag = true;
      bar.classList.add('dragging');
      document.body.classList.add('dragging-col');
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener('pointermove', (e: PointerEvent) => { if (drag) fn(e); });
    const end = () => {
      if (!drag) return;
      drag = false;
      bar.classList.remove('dragging');
      document.body.classList.remove('dragging-col');
      saveBookLayout();
    };
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
  };
  const W = () => $('#bookMain')!.getBoundingClientRect().width;
  bindBookSplit('#bookSplit', ev => {
    if ((bookLayout.hide || {}).note) {
      bookLayout.toc = Math.round(clamp($('#bookToc')!.getBoundingClientRect().right - ev.clientX, 210, 700));
    } else {
      const left = $('#bookLeft')!.getBoundingClientRect().left;
      bookLayout.src = Math.round(clamp(ev.clientX - left, 240, W() - 380 - ((bookLayout.hide || {}).toc ? 34 : $('#bookToc')!.getBoundingClientRect().width)));
    }
    applyBookLayout();
  });
  bindBookSplit('#bookSplit2', ev => {
    bookLayout.toc = Math.round(clamp(ev.clientX - $('#bookToc')!.getBoundingClientRect().left, 210, Math.max(210, W() - 340 - ((bookLayout.hide || {}).src ? 34 : $('#bookLeft')!.getBoundingClientRect().width))));
    applyBookLayout();
  });
}
