import { S } from '../core/state';
import { $, $$, esc, safeSetHtml } from '../core/dom';
import { api } from '../core/api';
import { hasRecentPush, onEvent } from '../core/events';
import { md, StreamMdRenderer } from '../core/markdown';
import { showConfirm } from '../components/modal';
import { fail, toast } from '../components/toast';
import { applyLayout, savePrefs } from './theme';
import { asrDefault } from './library';
import { bgAdd, runSteps, stageOf } from './jobs';
import { renderCues, recordFix, flushSave, markDirty, save } from './subtitles';
import { renderSummary, summaryEditing, toggleSummaryEdit, doClip } from './summary';

export interface ChatBridge {
  teacherById: (id: string) => any;
  teacherOptions: (cur: string, none?: string) => string;
  renderTeacherSelect: () => void;
  fillDbPickers: (modelSel: HTMLSelectElement, acctSel: HTMLSelectElement) => void;
  updateButtons: () => void;
  renderDoc: () => void;
  loadLibrary: () => Promise<any>;
  refreshSettingsOnly: () => Promise<any>;
  openSettings: (sec?: string) => void;
}

let bridge: ChatBridge | null = null;

export function renderChat(): void {
  const box = $('#chatBox');
  if (!box) return;
  const msgs = (S.doc && S.doc.chat) || [];
  if (!msgs.length) {
    box.innerHTML = `<div class="ai-empty">AI 读过这节课的全部字幕和术语表，可以问它任何内容。<br>回答里的时间点可以点击跳转。</div>`;
    return;
  }
  safeSetHtml(
    box,
    msgs.map((m: any) => `<div class="msg ${m.role}"><div class="bubble ${m.role === 'assistant' ? 'md' : ''}">${m.role === 'assistant' ? md(m.content) : esc(m.content)}</div></div>`).join('')
  );
  box.scrollTop = box.scrollHeight;
}

export async function streamAI(body: Record<string, any>, onText: (fullText: string) => void): Promise<string> {
  const { job: id } = await api(body.api || 'chat', body);
  let stopped = false;
  const abort: any = { isChat: true, abort() { stopped = true; api('cancel', { id }).catch(() => {}); } };
  S.chatAbort = abort;
  let text = '';
  let since = 0;
  let wake: (() => void) | null = null;
  const offItems = onEvent('job.items', d => { if (d?.id === id && wake) { const w = wake; wake = null; w(); } });
  const offStat = onEvent('job.status', d => { if (d?.id === id && wake) { const w = wake; wake = null; w(); } });

  try {
    for (;;) {
      const { job } = await api('job', { id, since });
      since = job.total;
      if (job.items.length) {
        text += job.items.join('');
        onText(text);
      }
      if (stopped) {
        const e: any = new Error('已停止');
        e.name = 'AbortError';
        throw e;
      }
      if (job.status === 'error') throw new Error(job.error);
      if (job.status !== 'running') break;
      const waitMs = hasRecentPush(3000) ? 1500 : 150;
      await new Promise<void>(r => { wake = r; setTimeout(() => { if (wake === r) { wake = null; r(); } }, waitMs); });
    }
  } finally {
    offItems();
    offStat();
    if (S.chatAbort === abort) S.chatAbort = null;
  }
  return text;
}

export async function sendChat(q?: string): Promise<void> {
  q = (q || '').trim();
  if (!q || !S.doc) return;
  if (S.chatAbort) return;
  const chatPath = S.path;
  const chatDoc = S.doc;
  chatDoc.chat = chatDoc.chat || [];
  chatDoc.chat.push({ role: 'user', content: q });
  $<HTMLTextAreaElement>('#chatInput')!.value = '';
  renderChat();

  const box = $('#chatBox')!;
  box.insertAdjacentHTML('beforeend', `<div class="msg assistant"><div class="bubble md typing"></div></div>`);
  const bubble = box.lastElementChild!.firstElementChild as HTMLElement;
  const renderer = new StreamMdRenderer(bubble, { scrollBox: box });
  $('#btnSend')!.textContent = '停止';
  const sameLesson = () => S.path === chatPath && S.doc === chatDoc;
  try {
    const text = await streamAI({ mode: 'chat', doc: chatDoc, messages: chatDoc.chat }, t => {
      if (!sameLesson()) return;
      bubble.classList.remove('typing');
      renderer.update(t);
    });
    renderer.flush();
    if (!sameLesson()) return;
    chatDoc.chat.push({ role: 'assistant', content: text.trim() });
  } catch (e: any) {
    if (!sameLesson()) return;
    if (e.name === 'AbortError') {
      const t = bubble.innerText.trim();
      if (t) chatDoc.chat.push({ role: 'assistant', content: t + '（已停止）' });
    } else {
      fail(e);
      chatDoc.chat.pop();
      $<HTMLTextAreaElement>('#chatInput')!.value = q;
    }
  } finally {
    renderer.destroy();
    if (!S.chatAbort) $('#btnSend')!.textContent = '发送';
  }
  if (sameLesson()) {
    renderChat();
    markDirty();
  }
}

export function stepResult(res: any, name: string): any {
  const st = stageOf(res.task, name);
  if (st.status === 'failed' || res.task?.status === 'failed') {
    const err = st.error || res.task?.error;
    if (err && typeof err === 'object') {
      if (err.error_code === 'busy') {
        toast((err.message || '这节课正在被另一个任务整理') + '，请等那边整理完再试', { error: true, ms: 7000 });
        return null;
      }
      fail(new Error(err.message || res.task?.message || '出错了'));
      return null;
    }
    fail(new Error(err || res.task?.message || '出错了'));
    return null;
  }
  if (st.status === 'skipped') return { skipped: st.reason || '已跳过' };
  if (st.status === 'completed') return st.result || {};
  return null;
}

export function reviewToast(out: any): void {
  const n = out.added || 0;
  toast(n ? `查漏补缺：新添了 ${n} 条课程重点（已标上出处时间，可以直接修改）` : '查漏补缺：没有发现明显漏掉的要点');
}

export function liveView(): { onItems: (items: any[]) => void } {
  const box = $('#summaryBox')!;
  const sumR = new StreamMdRenderer(box, { scrollBox: box });
  let sumText = '';
  return {
    onItems(items: any[]) {
      let cuesDirty = false;
      for (const x of items) {
        if (typeof x === 'string') {
          if (!sumText) box.textContent = '';
          sumText += x;
          sumR.update(sumText);
        } else if (x && x.kind === 'reset') {
          S.doc.segments = [];
          cuesDirty = true;
        } else if (x && x.kind === 'cue') {
          S.doc.segments.push({ start: x.start, end: x.end, text: x.text, tr: '' });
          cuesDirty = true;
        }
      }
      if (cuesDirty) renderCues();
    },
  };
}

export async function startTranscribe(lang: string, provider: string, dbModel?: string, dbAcct?: string): Promise<boolean> {
  const had = S.doc.segments.length > 0;
  if (had) {
    S.doc.versions = S.doc.versions || [];
    S.doc.versions.unshift({ at: new Date().toLocaleString('zh-CN', { hour12: false }), count: S.doc.segments.length, segments: S.doc.segments });
    S.doc.versions = S.doc.versions.slice(0, 5);
    S.doc.segments = [];
    S.doc.doubts = [];
    S.doc.reviewed = false;
    S.undo = [];
    S.redo = [];
    renderCues();
    await flushSave();
  }
  const live = liveView();
  let res: any;
  try {
    res = await runSteps(['transcribe'], '正在识别语音…', {
      redo: ['transcribe'],
      opts: { lang, provider, allow_no_teacher: true, doubao_model: dbModel || '', doubao_account: dbAcct || '' },
      onItems: live.onItems,
    });
  } catch (e) { fail(e); return false; }
  if (res.status === 'detached') return false;
  bridge?.renderDoc();
  const out = stepResult(res, 'transcribe');
  if (!out) return false;
  toast(`生成了 ${S.doc.segments.length} 句字幕`);
  return true;
}

export async function startCorrect(silent = false): Promise<boolean> {
  if (!S.doc.segments.length) return false;
  (window as any).pushCueUndo?.();
  const before = S.doc.segments.map((s: any) => s.text);
  let res: any;
  try {
    res = await runSteps(['correct'], 'AI 正在按术语表校对…', {
      redo: ['correct'],
      opts: { allow_no_teacher: true },
    });
  } catch (e) { fail(e); return false; }
  if (res.status === 'detached') return false;
  bridge?.renderDoc();
  const out = stepResult(res, 'correct');
  if (!out) return false;
  if (out.skipped !== undefined) {
    if (!silent) toast(out.skipped);
    return true;
  }
  let n = 0;
  S.doc.segments.forEach((s: any, i: number) => {
    if (before[i] !== undefined && s.text !== before[i]) {
      recordFix(S.doc, s, before[i], s.text, 'ai');
      n++;
    }
  });
  const doubts = out.doubts || 0;
  if (!silent || doubts) {
    toast((n ? `AI 校对修改了 ${n} 句` : 'AI 校对没有发现要改的') + (doubts ? `；标出 ${doubts} 句存疑，建议点字幕栏上方的「存疑」回听确认` : ''), { ms: doubts ? 8000 : 4000 });
  }
  return true;
}

export async function startTranslate(mode: 'missing' | 'all' | boolean = 'missing'): Promise<boolean> {
  if (!S.doc.segments.length) return false;
  const all = mode === 'all' || mode === true;
  let res: any;
  try {
    res = await runSteps(['translate'], '正在翻译成中文…', {
      redo: all ? ['translate'] : undefined,
      opts: all ? { any_lang: true, translate_all: true } : { any_lang: true },
    });
  } catch (e) { fail(e); return false; }
  if (res.status === 'detached') return false;
  bridge?.renderDoc();
  const out = stepResult(res, 'translate');
  if (!out) return false;
  toast(out.skipped !== undefined ? out.skipped : '翻译完成');
  return true;
}

export async function doSummary(): Promise<boolean> {
  if (S.chatAbort) { S.chatAbort.abort(); return false; }
  if (summaryEditing) toggleSummaryEdit(false);
  if (S.settings.ai_hidden) { S.settings.ai_hidden = false; applyLayout(); savePrefs(); }
  $$('.ai-tabs .tab')[0].click();
  $('#btnSummary')!.textContent = '停止';
  $('#summaryBox')!.innerHTML = '<div class="typing muted">AI 正在阅读字幕…</div>';
  const steps = S.settings.auto_review ? ['summary', 'review'] : ['summary'];
  const live = liveView();
  let res: any;
  let abort: any = null;
  try {
    res = await runSteps(steps, 'AI 正在整理课程重点…', {
      onItems: live.onItems,
      onStart: (id: string) => { abort = { abort() { api('cancel', { id }).catch(() => {}); } }; S.chatAbort = abort; },
    });
  } catch (e) { fail(e); return false; } finally {
    if (abort && S.chatAbort === abort) S.chatAbort = null;
  }
  if (res.status === 'detached') return false;
  bridge?.renderDoc();
  const out = stepResult(res, 'summary');
  if (!out) return false;
  if (steps.includes('review')) {
    const rv = stageOf(res.task, 'review');
    if (rv.status === 'completed') reviewToast(rv.result || {});
    else if (rv.status === 'failed') toast('查漏补缺没有完成：' + (rv.error || ''), { error: true, ms: 8000 });
  }
  return true;
}

export async function runReview(): Promise<boolean> {
  if (!S.doc || !(S.doc.summary || '').trim()) return false;
  try {
    const res = await runSteps(['review'], 'AI 正在对照字幕查漏…');
    if (res.status === 'detached') return false;
    bridge?.renderDoc();
    const out = stepResult(res, 'review');
    if (!out) return false;
    if (out.skipped !== undefined) { toast(out.skipped); return true; }
    reviewToast(out);
    return true;
  } catch (e) { fail(e); return false; }
}

export async function findNewTerms(silent = false): Promise<void> {
  if (!S.doc || !S.doc.segments.length) return;
  const pend = S.doc.terms_pending;
  if (!silent && pend && (pend.terms.length || pend.errors.length)) {
    await openTerms();
    return;
  }
  let res: any;
  try {
    res = await runSteps(['terms'], '正在找新术语…', { redo: ['terms'] });
  } catch (e) { fail(e); return; }
  if (res.status === 'detached') return;
  bridge?.renderDoc();
  const out = stepResult(res, 'terms');
  if (!out) return;
  const np = S.doc.terms_pending;
  if (!np || (!np.terms.length && !np.errors.length)) {
    if (!silent) toast('没有找到术语表以外的新术语');
    return;
  }
  await openTerms();
}

function termRow(kind: string, x: any, i: number): string {
  if (kind === 'term') {
    return `<div class="tm-row" data-kind="term" data-i="${i}"><input type="checkbox" checked>
      <input class="tm-val tm-in" data-f="term" value="${esc(x.term)}">
      <span class="tm-meta">${x.time ? `<span class="tslink">[${esc(x.time)}]</span> ` : ''}${esc(x.quote || x.note || '')}</span></div>`;
  }
  return `<div class="tm-row" data-kind="error" data-i="${i}"><input type="checkbox" checked>
    <input class="tm-val tm-in" data-f="wrong" value="${esc(x.wrong)}"><span class="muted">→</span>
    <input class="tm-val tm-in" data-f="right" value="${esc(x.right)}">
    <span class="tm-meta">${x.time ? `<span class="tslink">[${esc(x.time)}]</span> ` : ''}${esc(x.quote || '')}</span></div>`;
}

export function openTerms(): Promise<void> {
  const pend = S.doc && S.doc.terms_pending;
  if (!pend || (!pend.terms.length && !pend.errors.length)) {
    toast('没有待确认的新术语');
    return Promise.resolve();
  }
  const dlg = $<HTMLDialogElement>('#dlgTerms')!;
  const t = bridge?.teacherById(S.doc.teacher);
  $('#tmTitle')!.textContent = t ? '这节课的新术语' : '建立这位老师的术语表';
  $('#tmAdd')!.textContent = t ? '加入术语表' : '建立术语表';
  $('#tmNew')!.hidden = !!t;
  $('#tmInfo')!.textContent = t
    ? `下面是从这节课找出的新术语和识别错误，勾选后加进「${t.name}」的术语表（写了关联文件的话会直接写进 Obsidian）：`
    : '这节课还没有选老师。下面找出了这节课的专用术语：填上老师或课程体系的名字，会新建术语表（有 Obsidian 库时自动写在里面）：';
  const known = new Set(String(t?.terms || '').split(/[\n,，、;；]+/).map(x => x.trim()).filter(Boolean));
  const termEntries = (pend.terms || []).map((x: any, i: number) => ({ x, i })).filter(({ x }: any) => !known.has(String(x.term || '').trim()));
  if (!t) {
    $('#tmNames')!.innerHTML = S.teachers.map((x: any) => `<option value="${esc(x.name)}">`).join('');
    $<HTMLInputElement>('#tmName')!.value = '';
    const dirs: Array<[string, string]> = [];
    const walk = (ns: any[], dep: number) => {
      for (const n of ns || []) {
        if (n.type !== 'folder') continue;
        if ((window as any).insideDir?.(S.path, n.path)) dirs.push([n.path, '　'.repeat(dep) + n.name]);
        walk(n.children, dep + 1);
      }
    };
    walk(S.lib, 0);
    $('#tmBind')!.innerHTML = '<option value="">只给这节课用</option>' + dirs.map(([p, n]) => `<option value="${esc(p)}" ${dirs.length === 1 || p === dirs[dirs.length - 1][0] ? 'selected' : ''}>${esc(n)}</option>`).join('');
  }
  $('#tmList')!.innerHTML = (termEntries.length ? `<div class="tm-head">新术语</div>` + termEntries.map(({ x, i }: any) => termRow('term', x, i)).join('') : '')
    + (pend.errors.length ? `<div class="tm-head">识别错误（以后校对时参考）</div>` + pend.errors.map((x: any, i: number) => termRow('error', x, i)).join('') : '');
  $('#tmAdd')!.onclick = e => {
    if (!t && !$<HTMLInputElement>('#tmName')!.value.trim()) {
      e.preventDefault();
      toast('请填老师的名字', { error: true });
      $<HTMLInputElement>('#tmName')!.focus();
    }
  };
  dlg.returnValue = '';
  dlg.showModal();
  return new Promise(resolve => {
    dlg.onclose = async () => {
      const v = dlg.returnValue;
      if (v === 'add') await addTerms(t ? null : { name: $<HTMLInputElement>('#tmName')!.value.trim(), bind: $<HTMLSelectElement>('#tmBind')!.value });
      else if (v === 'drop') { S.doc.terms_pending = null; markDirty(); save(); }
      bridge?.updateButtons();
      resolve();
    };
  });
}

async function addTerms(fresh: { name: string; bind: string } | null): Promise<void> {
  const terms: any[] = [];
  const errors: any[] = [];
  $$('#tmList .tm-row').forEach(row => {
    if (!$<HTMLInputElement>('input[type=checkbox]', row)!.checked) return;
    const pend = S.doc.terms_pending;
    const i = +(row.dataset.i || 0);
    const val = (f: string) => ($<HTMLInputElement>(`[data-f="${f}"]`, row)?.value || '').trim();
    if (row.dataset.kind === 'term') {
      const x = pend.terms[i];
      if (val('term')) terms.push({ ...x, term: val('term') });
    } else {
      const x = pend.errors[i];
      if (val('wrong') && val('right')) errors.push({ ...x, wrong: val('wrong'), right: val('right') });
    }
  });
  if (!terms.length && !errors.length) { toast('一条都没勾，术语表没有改动'); return; }
  if (fresh) {
    try {
      const r = await api('glossary_create', { name: fresh.name, bind: fresh.bind, terms, errors, title: S.doc.title });
      S.teachers = r.teachers;
      S.doc.teacher = r.teacher;
      S.doc.terms_pending = null;
      markDirty();
      await save();
      if (r.groups) { S.lib = r.groups; (window as any).renderLibrary?.(); }
      else { await (window as any).loadLibrary?.(); }
      bridge?.renderTeacherSelect();
      toast(`${r.created ? '已建立' : '已加进'}「${r.name}」的术语表：新术语 ${r.terms} 条`, { ms: 8000 });
    } catch (e) { fail(e); }
    return;
  }
  try {
    const r = await api('terms_add', { teacher: S.doc.teacher, terms, errors, title: S.doc.title });
    S.doc.terms_pending = null;
    markDirty();
    save();
    if (!r.file) await bridge?.refreshSettingsOnly();
    toast(r.terms || r.errors ? `已加进术语表：新术语 ${r.terms} 条，识别错误 ${r.errors} 条` : '这些都已经在术语表里了', { ms: 7000 });
  } catch (e) { fail(e); }
}

export function openTranscribe(): void {
  if (!S.doc) return;
  const dlg = $<HTMLDialogElement>('#dlgTranscribe')!;
  const lang = S.doc.lang || (bridge?.teacherById(S.doc.teacher)?.lang) || S.settings.last_lang || 'zh';
  $$<HTMLInputElement>('input[name=lang]', dlg).forEach(r => { r.checked = r.value === lang; });
  $('#trTeacher')!.innerHTML = bridge?.teacherOptions(S.doc.teacher || '') || '';
  const trDbModel = $<HTMLSelectElement>('#trDbModel')!;
  const trDbAcct = $<HTMLSelectElement>('#trDbAcct')!;
  bridge?.fillDbPickers(trDbModel, trDbAcct);
  const trProv = $<HTMLSelectElement>('#trProvider')!;
  const syncProv = () => {
    const l = $<HTMLInputElement>('input[name=lang]:checked', dlg)!.value;
    trProv.value = asrDefault(l);
  };
  const syncDb = () => {
    const p = trProv.value;
    $('#trDbField')!.hidden = p !== 'doubao';
    const hint = $('#trProviderHint');
    if (hint) {
      hint.textContent = p === 'local'
        ? '用这台电脑的显卡/CPU 识别，不花钱；识别完建议点「AI 按术语表校对」'
        : '';
    }
  };
  const syncAuto = () => {
    const ac = $<HTMLInputElement>('#trAutoCorrect');
    if (!ac) return;
    const hasT = !!$<HTMLSelectElement>('#trTeacher')!.value;
    ac.disabled = !hasT;
    ac.checked = hasT && S.settings.auto_correct;
  };
  syncProv();
  syncDb();
  syncAuto();
  $$<HTMLInputElement>('input[name=lang]', dlg).forEach(r => { r.onchange = () => { syncProv(); syncDb(); }; });
  trProv.onchange = syncDb;
  $<HTMLSelectElement>('#trTeacher')!.onchange = syncAuto;
  dlg.returnValue = '';
  dlg.showModal();
  dlg.onclose = async () => {
    if (dlg.returnValue !== 'ok') return;
    S.doc.teacher = $<HTMLSelectElement>('#trTeacher')!.value;
    bridge?.renderTeacherSelect();
    markDirty();
    const l = $<HTMLInputElement>('input[name=lang]:checked', dlg)!.value;
    const p = trProv.value;
    const ok = await startTranscribe(l, p, p === 'doubao' ? trDbModel.value : '', p === 'doubao' ? trDbAcct.value : '');
    if (ok && $<HTMLInputElement>('#trAutoCorrect')!.checked && S.doc.teacher) await startCorrect(true);
  };
}

export function openPipeline(): void {
  if (!S.doc) return;
  const dlg = $<HTMLDialogElement>('#dlgPipeline')!;
  const lang = S.doc.lang || (bridge?.teacherById(S.doc.teacher)?.lang) || S.settings.last_lang || 'zh';
  $$<HTMLInputElement>('input[name=plLang]', dlg).forEach(r => { r.checked = r.value === lang; });
  $('#plTeacher')!.innerHTML = bridge?.teacherOptions(S.doc.teacher || '') || '';
  const plDbModel = $<HTMLSelectElement>('#plDbModel')!;
  const plDbAcct = $<HTMLSelectElement>('#plDbAcct')!;
  bridge?.fillDbPickers(plDbModel, plDbAcct);
  const plProv = $<HTMLSelectElement>('#plProvider')!;
  const sync = () => {
    const l = $<HTMLInputElement>('input[name=plLang]:checked', dlg)!.value;
    plProv.value = asrDefault(l);
    const tl = $<HTMLInputElement>('#plTranslate')!;
    tl.disabled = l === 'zh';
    if (l === 'zh') tl.checked = false;
    const plProvField = $('#plProvField');
    if (plProvField) plProvField.hidden = !$<HTMLInputElement>('#plAsr')!.checked;
    const plDbField = $('#plDbField');
    if (plDbField) plDbField.hidden = !$<HTMLInputElement>('#plAsr')!.checked || plProv.value !== 'doubao';
  };
  $<HTMLInputElement>('#plAsr')!.checked = !S.doc.segments.length;
  $<HTMLInputElement>('#plCorrect')!.checked = true;
  $<HTMLInputElement>('#plTranslate')!.checked = lang === 'en';
  $<HTMLInputElement>('#plSummary')!.checked = !S.noSummary;
  const sumTextEl = $('#plSummaryText');
  if (sumTextEl) sumTextEl.textContent = S.noSummary ? '生成课程重点（这个文件夹设了不写，需要再勾）' : '生成课程重点';
  $<HTMLInputElement>('#plTerms')!.checked = false;
  $<HTMLInputElement>('#plClip')!.checked = !!(S.settings.obsidian && S.settings.obsidian.vault);
  sync();
  $$<HTMLInputElement>('input[name=plLang]', dlg).forEach(r => { r.onchange = sync; });
  $<HTMLInputElement>('#plAsr')!.onchange = sync;
  plProv.onchange = () => {
    const plDbField = $('#plDbField');
    if (plDbField) plDbField.hidden = !$<HTMLInputElement>('#plAsr')!.checked || plProv.value !== 'doubao';
  };
  dlg.returnValue = '';
  dlg.showModal();
  dlg.onclose = () => { if (dlg.returnValue === 'ok') runPipeline(); };
}

async function runPipeline(): Promise<void> {
  S.cancelPipeline = false;
  S.doc.teacher = $<HTMLSelectElement>('#plTeacher')!.value;
  bridge?.renderTeacherSelect();
  markDirty();
  const lang = $<HTMLInputElement>('input[name=plLang]:checked')!.value;
  const steps: string[] = [];
  if ($<HTMLInputElement>('#plAsr')!.checked) steps.push('transcribe');
  if ($<HTMLInputElement>('#plCorrect')!.checked) steps.push('correct');
  if ($<HTMLInputElement>('#plTranslate')!.checked && !$<HTMLInputElement>('#plTranslate')!.disabled) steps.push('translate');
  if ($<HTMLInputElement>('#plSummary')!.checked) { steps.push('summary'); if (S.settings.auto_review) steps.push('review'); }
  if ($<HTMLInputElement>('#plTerms')!.checked) steps.push('terms');
  const clip = $<HTMLInputElement>('#plClip')!.checked;
  if (!steps.includes('transcribe') && !S.doc.segments.length) { toast('没有字幕，一键整理已停止', { error: true }); return; }
  if (steps.length) {
    const provider = steps.includes('transcribe') ? $<HTMLSelectElement>('#plProvider')!.value : '';
    try {
      await flushSave();
      await bgAdd({
        path: S.path,
        steps,
        lang,
        provider,
        allow_no_teacher: true,
        new_glossary: !S.doc.teacher,
        doubao_model: provider === 'doubao' ? $<HTMLSelectElement>('#plDbModel')!.value : '',
        doubao_account: provider === 'doubao' ? $<HTMLSelectElement>('#plDbAcct')!.value : '',
      }, { clip, terms: steps.includes('terms') });
    } catch (e) { fail(e); return; }
    toast(`《${S.doc.title}》交给后台整理了。可以打开别的课继续看、校对`, { ms: 8000 });
    return;
  }
  if (clip && !(await doClip())) { toast('「剪藏」没有完成', { error: true }); return; }
  toast('一键整理完成');
}

export function bindChatAndActions(b: ChatBridge): void {
  bridge = b;

  $$('.ai-tabs .tab').forEach(tab => (tab as HTMLElement).onclick = () => {
    $$('.ai-tabs .tab').forEach(t => t.classList.toggle('active', t === tab));
    $$('.ai-panel .ai-body').forEach(p => (p as HTMLElement).hidden = (p as HTMLElement).dataset.pane !== (tab as HTMLElement).dataset.tab);
    applyLayout();
    bridge?.updateButtons();
  });

  $('#btnTranscribe')!.onclick = () => { if (!S.job) openTranscribe(); };
  $('#btnCorrect')!.onclick = () => { if (!S.job) startCorrect(false); };
  $('#btnTranslate')!.onclick = () => {
    if (S.job || !S.doc?.segments?.length) return;
    const miss = S.doc.segments.filter((s: any) => !(s.tr || '').trim()).length;
    if (!miss) {
      showConfirm('所有字幕都已经有译文了，全部重新翻译？', { okText: '重新翻译' }).then(ok => { if (ok) startTranslate('all'); });
      return;
    }
    const dlg = $<HTMLDialogElement>('#dlgTranslate')!;
    $('#tlInfo')!.textContent = `共 ${S.doc.segments.length} 句，有 ${miss} 句还没有中文译文。`;
    $('#tlAll')!.hidden = miss === S.doc.segments.length;
    dlg.returnValue = '';
    dlg.showModal();
    dlg.onclose = () => { if (dlg.returnValue === 'missing' || dlg.returnValue === 'all') startTranslate(dlg.returnValue); };
  };
  $('#btnPipeline')!.onclick = () => { if (!S.job) openPipeline(); };
  $('#btnSummary')!.onclick = () => { if (!S.job || S.chatAbort) doSummary(); };
  $('#btnReview')!.onclick = () => { if (!S.job) runReview(); };
  $('#btnTerms')!.onclick = () => { if (!S.job) findNewTerms(); };

  $('#btnSend')!.onclick = () => {
    if (S.chatAbort) S.chatAbort.abort();
    else sendChat($<HTMLTextAreaElement>('#chatInput')!.value);
  };
  $<HTMLTextAreaElement>('#chatInput')!.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      sendChat((e.target as HTMLTextAreaElement).value);
    }
  });
  $('#btnClearChat')!.onclick = async () => {
    if (!S.doc || !S.doc.chat?.length) return;
    if (!(await showConfirm('清空这段对话？', { okText: '清空', danger: true }))) return;
    S.doc.chat = [];
    renderChat();
    markDirty();
  };
  $('#chips')!.addEventListener('click', e => {
    const q = (e.target as HTMLElement).closest<HTMLElement>('[data-q]')?.dataset.q;
    if (q) sendChat(q);
  });
}
