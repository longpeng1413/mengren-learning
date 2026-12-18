import { S } from '../core/state';
import { $, $$, esc, safeSetHtml } from '../core/dom';
import { api } from '../core/api';
import { hasRecentPush, onEvent } from '../core/events';
import { md, StreamMdRenderer } from '../core/markdown';
import { showConfirm } from '../components/modal';
import { fail, toast } from '../components/toast';
import { applyLayout, savePrefs, taskAi } from './theme';
import { asrDefault } from './library';
import { bgAdd, runSteps, stageOf } from './jobs';
import { renderCues, recordFix, flushSave, markDirty, save, snapshot } from './subtitles';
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
  let lastText = '';
  try {
    const text = await streamAI({ mode: 'chat', doc: chatDoc, messages: chatDoc.chat }, t => {
      lastText = t;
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
      renderer.flush();
      const t = lastText.trim() || bubble.innerText.trim();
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

export function liveView(opts: { mode?: 'transcribe' | 'summary' } = {}): { onItems: (items: any[]) => void; reset: () => void; finish: () => void; destroy: () => void } {
  const box = $('#summaryBox');
  let sumR: StreamMdRenderer | null = null;
  let sumText = '';
  return {
    onItems(items: any[]) {
      let cuesDirty = false;
      for (const x of items) {
        const chunk = typeof x === 'string' ? x : (x && x.kind === 'text' && typeof x.text === 'string' ? x.text : null);
        if (chunk !== null) {
          if (!sumR && box) {
            sumR = new StreamMdRenderer(box, { scrollBox: box });
          }
          sumText += chunk;
          sumR?.update(sumText);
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
    reset() {
      sumR?.destroy();
      sumR = null;
      sumText = '';
      if (opts.mode === 'transcribe' && S.doc) {
        S.doc.segments = [];
        renderCues();
      } else if (opts.mode === 'summary' && box) {
        box.innerHTML = '<div class="typing muted">AI 正在阅读字幕…</div>';
      }
    },
    finish() {
      sumR?.flush();
    },
    destroy() {
      sumR?.destroy();
      sumR = null;
    },
  };
}

export async function startTranscribe(lang: string, provider: string, dbModel?: string, dbAcct?: string, asrModel?: string): Promise<boolean> {
  await flushSave();
  if (S.doc) {
    S.doc.segments = [];
    S.doc.doubts = [];
    S.undo = [];
    S.redo = [];
    renderCues();
  }
  const live = liveView({ mode: 'transcribe' });
  let res: any;
  try {
    res = await runSteps(['transcribe'], '正在识别语音…', {
      redo: ['transcribe'],
      opts: { lang, provider, allow_no_teacher: true, doubao_model: dbModel || '', doubao_account: dbAcct || '', asr_model: asrModel || '' },
      onItems: live.onItems,
      onReattach: live.reset,
    });
    live.finish();
  } catch (e) { fail(e); return false; } finally {
    live.destroy();
  }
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
  const live = liveView({ mode: 'summary' });
  let res: any;
  let abort: any = null;
  try {
    res = await runSteps(steps, 'AI 正在整理课程重点…', {
      onItems: live.onItems,
      onReattach: live.reset,
      onStart: (id: string) => { abort = { abort() { api('cancel', { id }).catch(() => {}); } }; S.chatAbort = abort; },
    });
    live.finish();
  } catch (e) { fail(e); return false; } finally {
    live.destroy();
    if (abort && S.chatAbort === abort) S.chatAbort = null;
    const btnSum = $('#btnSummary');
    if (btnSum) btnSum.textContent = S.doc && (S.doc.summary || '').trim() ? '重新生成' : '生成课程重点';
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

function asrModelComboboxProvider(p: string): string {
  return ({ gemini: 'gemini_asr', openai: 'openai_asr', siliconflow: 'siliconflow_asr' } as Record<string, string>)[p] || '';
}

function defaultAsrModelFor(p: string, lang: string): string {
  if (p === 'local') {
    const def = lang === 'en' ? S.settings?.asr_en_model : S.settings?.asr_zh_model;
    const defProv = lang === 'en' ? S.settings?.asr_en : (S.folderAsr || S.settings?.asr_zh);
    if (lang !== 'en' && S.folderAsr === 'local' && S.folderAsrModel) return S.folderAsrModel;
    return defProv === 'local' && def ? def : 'auto';
  }
  if (lang !== 'en' && S.folderAsr === p && S.folderAsrModel) return S.folderAsrModel;
  const defProv = lang === 'en' ? S.settings?.asr_en : S.settings?.asr_zh;
  const defModel = lang === 'en' ? S.settings?.asr_en_model : S.settings?.asr_zh_model;
  if (p === defProv && defModel) return defModel;
  const s = (S.settings?.providers || {})[p] || {};
  return s.asr_model || (p === 'gemini' ? 'gemini-4-hydrogen' : (p === 'openai' ? 'whisper-1' : ''));
}

function syncAsrModelField(
  p: string,
  lang: string,
  fieldEl: HTMLElement | null,
  localSel: HTMLSelectElement | null,
  modelInput: HTMLInputElement | null,
  hintEl: HTMLElement | null,
  resetValue: boolean,
): void {
  if (!fieldEl || !localSel || !modelInput) return;
  const isLocal = p === 'local';
  const cbProv = asrModelComboboxProvider(p);
  const show = isLocal || !!cbProv;
  fieldEl.hidden = !show;
  localSel.hidden = !isLocal;
  modelInput.hidden = !cbProv;
  const cbWrap = modelInput.closest('.cb-wrap') as HTMLElement | null;
  if (cbWrap) cbWrap.hidden = !cbProv;
  if (resetValue) {
    const def = defaultAsrModelFor(p, lang);
    if (isLocal) localSel.value = ['auto', 'qwen3_asr', 'sensevoice', 'parakeet_en'].includes(def) ? def : 'auto';
    else if (cbProv) modelInput.value = def;
  }
  if (hintEl) {
    if (isLocal) {
      hintEl.textContent = lang === 'en'
        ? '自动模式下英文课默认使用 Parakeet TDT 0.6B v2（约 650 MB，英文精度高）。'
        : '自动模式下中文课默认使用 Qwen3-ASR 0.6B（支持把老师术语表当热词传进去；也可切换轻量的 SenseVoice）。';
    } else if (p === 'gemini') {
      hintEl.textContent = '通用模型（如 gemini-4-hydrogen）会参考术语表并输出带时间字幕；gemini-3.5-transcribe 为专用转写模型。';
    } else if (p === 'openai') {
      const m = modelInput.value.trim() || 'whisper-1';
      hintEl.textContent = m === 'whisper-1'
        ? 'whisper-1 自带逐句时间戳。'
        : '非 whisper-1 模型会自动按静音切成短段来保证时间准确。';
    } else if (p === 'siliconflow') {
      hintEl.textContent = '支持填入或选择硅基流动语音识别模型 ID。';
    } else {
      hintEl.textContent = '';
    }
  }
}

function providerHint(p: string, model?: string, lang?: string): string {
  if (p === 'local') {
    const eff = model && model !== 'auto' ? model : (lang === 'en' ? 'parakeet_en' : 'qwen3_asr');
    if (eff === 'parakeet_en') {
      return '在这台电脑上用 Parakeet TDT 0.6B v2 识别英文，不联网、不花钱（首次使用自动下载约 650 MB）。不认识专用术语时建议识别后 AI 校对。';
    }
    if (eff === 'sensevoice') {
      return '在这台电脑上用 SenseVoice 识别，不联网、不花钱（约 230 MB，有猛人快传或猛人输入法下好的直接共用）。不支持热词，识别完建议让 AI 按术语表校对。';
    }
    return '在这台电脑上用 Qwen3-ASR 0.6B 识别，不联网、不花钱（有猛人输入法下好的直接共用，否则首次自动下载约 838 MB）。支持把老师的术语表作为热词传给模型，识别完再让 AI 校对更稳。';
  }
  const s = (S.settings?.providers || {})[p] || {};
  const m = p === 'doubao'
    ? ((S.doubaoOrder || []).map((k: string) => S.doubaoModels?.[k]?.short || k).join(' → ') + '（自动，用完换下一个）')
    : (model || s.asr_model || '');
  const terms: Record<string, string> = {
    doubao: '术语会作为热词传给豆包。',
    gemini: '术语会作为参考词表传给 Gemini（通用模型效果最好）。',
    openai: '术语会作为提示词传给 OpenAI。',
    siliconflow: '硅基流动读不了术语表，建议识别后用 AI 校对。',
  };
  return `模型：${m}${s.has_key ? '' : '　⚠ 还没有填写 API Key'}　${terms[p] || ''}`;
}

function teacherHint(id: string): string {
  const t = bridge?.teacherById(id);
  if (!t) return '不用术语表。可以在「设置 → 老师与术语表」里添加。';
  const n = (t.terms || '').split(/[\r\n,，、;；]+/).filter((x: string) => x.trim()).length;
  return `${t.terms_file ? '关联了术语表文件（自动读最新内容）　' : ''}${n ? `手写术语约 ${n} 个词条` : ''}${t.about ? '　背景：' + t.about.slice(0, 40) : ''}`;
}

export async function openTerms(): Promise<void> {
  const pend = S.doc && S.doc.terms_pending;
  if (!pend || (!pend.terms.length && !pend.errors.length)) {
    toast('没有待确认的新术语');
    return;
  }
  const dlg = $<HTMLDialogElement>('#dlgTerms')!;
  const t = bridge?.teacherById(S.doc.teacher);
  if (t) {
    try {
      const f = await api('terms_pending_filter', { teacher: t.id, terms: pend.terms, errors: pend.errors });
      if (f.removed) {
        pend.terms = f.terms;
        pend.errors = f.errors;
        markDirty();
        save();
      }
      if (!pend.terms.length && !pend.errors.length) {
        S.doc.terms_pending = null;
        markDirty();
        save();
        bridge?.updateButtons();
        toast(`这节课找到的 ${f.removed} 条都已经在术语表里了（前面的课已经加过），不用再勾选`, { ms: 6000 });
        return;
      }
      if (f.removed) toast(`去掉了 ${f.removed} 条术语表里已经有的（前面的课已经加过）`, { ms: 6000 });
    } catch (_) {
      /* 筛不了就照原样显示 */
    }
  }
  $('#tmNew')!.hidden = !!t;
  if (t) {
    const file = t.terms_file ? t.terms_file.split(/[\\/]/).pop() : '';
    $('#tmTitle')!.textContent = '这节课的新术语';
    $('#tmAdd')!.textContent = '加入术语表';
    safeSetHtml(
      $('#tmInfo'),
      `加进 <b>${esc(t.name || '')}</b> 的术语表`
      + (file ? `：写在「${esc(file)}」末尾的「逐课补充（猛人学习）」一节，写之前自动备份。` : '（老师档案里的术语）。')
      + '只记录名称，不写定义。不对的去掉勾，写错的可以直接改；点时间可以回听。'
    );
  } else {
    let plan: any = { folder: '', teachers: [], binds: [] };
    try {
      plan = await api('glossary_plan', { path: S.path });
    } catch (_) {
      const dirs: Array<{ path: string; name: string; top?: boolean }> = [];
      const walk = (ns: any[], dep: number) => {
        for (const n of ns || []) {
          if (n.type !== 'folder') continue;
          if ((window as any).insideDir?.(S.path, n.path)) dirs.push({ path: n.path, name: '　'.repeat(dep) + n.name, top: dep === 0 });
          walk(n.children, dep + 1);
        }
      };
      walk(S.lib, 0);
      plan = { folder: '', teachers: S.teachers.map((x: any) => x.name), binds: dirs };
    }
    $('#tmTitle')!.textContent = '建立这位老师的术语表';
    $('#tmAdd')!.textContent = '建立术语表';
    safeSetHtml(
      $('#tmInfo'),
      '这节课还没有老师的术语表。勾选这节课的专用术语（不对的去掉勾，写错的直接改，点时间可以回听），填上老师名字：'
      + (plan.folder ? '软件会在 Obsidian「02、规则体系/02、课程专用规则」里建一份「老师名课程术语表」（结构和峰级那份一样），关联到这位老师；'
        : '还没有设置 Obsidian 库，术语先记在软件的老师档案里；')
      + '再把下面选的文件夹绑定这位老师。以后这个文件夹里的课，识别时把这些术语当热词、校对时参考，每节课整理完继续找新术语让你勾选。只记录名称，不写定义。'
    );
    $('#tmNames')!.innerHTML = (plan.teachers || []).map((n: string) => `<option value="${esc(n)}">`).join('');
    $<HTMLInputElement>('#tmName')!.value = '';
    $('#tmBind')!.innerHTML = (plan.binds || []).map((b: any) => `<option value="${esc(b.path)}" ${b.top ? 'selected' : ''}>${esc(b.name)}${b.top ? '（加进媒体库的文件夹）' : ''}</option>`).join('')
      + '<option value="">不绑定（以后每节课自己在顶栏选老师）</option>';
  }
  const known = new Set(String(t?.terms || '').split(/[\n,，、;；]+/).map(x => x.trim()).filter(Boolean));
  const termEntries = (pend.terms || []).map((x: any, i: number) => ({ x, i })).filter(({ x }: any) => !known.has(String(x.term || '').trim()));
  $('#tmList')!.innerHTML = (termEntries.length ? `<div class="tm-head">新术语（以后识别时当热词）</div>` + termEntries.map(({ x, i }: any) => termRow('term', x, i)).join('') : '')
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
  const tid = S.doc.teacher || '';
  const lang = S.doc.lang || (bridge?.teacherById(tid)?.lang) || S.settings.last_lang || 'zh';
  $$<HTMLInputElement>('input[name=lang]', dlg).forEach(r => { r.checked = r.value === lang; });
  $('#trTeacher')!.innerHTML = bridge?.teacherOptions(tid) || '';
  const trDbModel = $<HTMLSelectElement>('#trDbModel')!;
  const trDbAcct = $<HTMLSelectElement>('#trDbAcct')!;
  bridge?.fillDbPickers(trDbModel, trDbAcct);
  const trProv = $<HTMLSelectElement>('#trProvider')!;
  const trModelField = $('#trModelField');
  const trLocalModel = $<HTMLSelectElement>('#trLocalModel')!;
  const trAsrModel = $<HTMLInputElement>('#trAsrModel')!;
  const trModelHint = $('#trModelHint');
  const curLang = () => $<HTMLInputElement>('input[name=lang]:checked', dlg)!.value;
  const curModelVal = () => (trProv.value === 'local' ? trLocalModel.value : trAsrModel.value.trim());
  const refreshHint = () => {
    const hint = $('#trProviderHint');
    if (hint) hint.textContent = providerHint(trProv.value, curModelVal(), curLang());
  };
  const syncDb = (resetModel = true) => {
    const p = trProv.value;
    $('#trDbField')!.hidden = p !== 'doubao';
    syncAsrModelField(p, curLang(), trModelField, trLocalModel, trAsrModel, trModelHint, resetModel);
    refreshHint();
  };
  const syncProv = () => {
    trProv.value = asrDefault(curLang());
    syncDb(true);
  };
  const syncTeacher = () => {
    const tId = $<HTMLSelectElement>('#trTeacher')!.value;
    const th = $('#trTeacherHint');
    if (th) th.textContent = teacherHint(tId);
    const ac = $<HTMLInputElement>('#trCorrect');
    if (ac) ac.checked = !!tId && !!S.settings.auto_correct;
  };
  import('../components/combobox').then(({ attachCombobox }) => {
    attachCombobox(trAsrModel, {
      provider: () => asrModelComboboxProvider(trProv.value),
      onChange: () => { syncAsrModelField(trProv.value, curLang(), trModelField, trLocalModel, trAsrModel, trModelHint, false); refreshHint(); },
    });
    syncProv();
  });
  syncProv();
  syncTeacher();
  const trWarn = $('#trWarn');
  if (trWarn) trWarn.hidden = !S.doc.segments.length;
  $$<HTMLInputElement>('input[name=lang]', dlg).forEach(r => { r.onchange = syncProv; });
  trProv.onchange = () => syncDb(true);
  trLocalModel.onchange = refreshHint;
  trAsrModel.oninput = () => { syncAsrModelField(trProv.value, curLang(), trModelField, trLocalModel, trAsrModel, trModelHint, false); refreshHint(); };
  $<HTMLSelectElement>('#trTeacher')!.onchange = () => {
    const t = bridge?.teacherById($<HTMLSelectElement>('#trTeacher')!.value);
    if (t && !S.doc.lang && t.lang) {
      $$<HTMLInputElement>('input[name=lang]', dlg).forEach(r => { r.checked = r.value === t.lang; });
      syncProv();
    }
    syncTeacher();
  };
  dlg.returnValue = '';
  dlg.showModal();
  dlg.onclose = async () => {
    if (dlg.returnValue !== 'ok') return;
    S.doc.teacher = $<HTMLSelectElement>('#trTeacher')!.value;
    bridge?.renderTeacherSelect();
    markDirty();
    const l = curLang();
    const p = trProv.value;
    const m = p === 'doubao' ? '' : curModelVal();
    const ok = await startTranscribe(l, p, p === 'doubao' ? trDbModel.value : '', p === 'doubao' ? trDbAcct.value : '', m);
    if (ok && $<HTMLInputElement>('#trCorrect')?.checked && S.doc.teacher) await startCorrect(true);
  };
}

export function openPipeline(): void {
  if (!S.doc) return;
  const dlg = $<HTMLDialogElement>('#dlgPipeline')!;
  const has = S.doc.segments.length > 0;
  const lang = S.doc.lang || (bridge?.teacherById(S.doc.teacher)?.lang) || S.settings.last_lang || 'zh';
  $$<HTMLInputElement>('input[name=plLang]', dlg).forEach(r => { r.checked = r.value === lang; });
  $('#plTeacher')!.innerHTML = bridge?.teacherOptions(S.doc.teacher || '') || '';
  const plDbModel = $<HTMLSelectElement>('#plDbModel')!;
  const plDbAcct = $<HTMLSelectElement>('#plDbAcct')!;
  bridge?.fillDbPickers(plDbModel, plDbAcct);
  const plProv = $<HTMLSelectElement>('#plProvider')!;
  const plModelField = $('#plModelField');
  const plLocalModel = $<HTMLSelectElement>('#plLocalModel')!;
  const plAsrModel = $<HTMLInputElement>('#plAsrModel')!;
  const plModelHint = $('#plModelHint');
  const curLang = () => $<HTMLInputElement>('input[name=plLang]:checked', dlg)!.value;
  const curModelVal = () => (plProv.value === 'local' ? plLocalModel.value : plAsrModel.value.trim());
  plProv.value = asrDefault(lang);
  const plAsrLabel = $('#plAsrLabel');
  if (plAsrLabel) plAsrLabel.textContent = has ? '重新生成字幕（会替换现有字幕）' : '生成字幕';
  const termsLabel = () => {
    const lb = $('#plTermsText');
    if (lb) {
      lb.textContent = $<HTMLSelectElement>('#plTeacher')!.value
        ? '找出新术语，最后弹出来让你勾选，确认的加进术语表'
        : '找出这节课的专用术语，最后弹出来让你勾选、填老师名字，建立这位老师的术语表（以后的课接着积累）';
    }
  };
  const syncDb = (resetModel = true) => {
    const asrOn = $<HTMLInputElement>('#plAsr')!.checked;
    const plProvField = $('#plProvField');
    if (plProvField) plProvField.hidden = !asrOn;
    if (asrOn) {
      syncAsrModelField(plProv.value, curLang(), plModelField, plLocalModel, plAsrModel, plModelHint, resetModel);
    } else if (plModelField) {
      plModelField.hidden = true;
    }
    const plHint = $('#plProviderHint');
    if (plHint) plHint.textContent = providerHint(plProv.value, curModelVal(), curLang());
    const plDbField = $('#plDbField');
    if (plDbField) plDbField.hidden = !asrOn || plProv.value !== 'doubao';
  };
  const sync = (resetModel = true) => {
    const l = curLang();
    const tl = $<HTMLInputElement>('#plTranslate')!;
    tl.disabled = l !== 'en';
    tl.checked = l === 'en';
    $<HTMLInputElement>('#plCorrect')!.checked = !!$<HTMLSelectElement>('#plTeacher')!.value && !S.doc.corrected;
    syncDb(resetModel);
  };
  $<HTMLInputElement>('#plAsr')!.checked = !has;
  $<HTMLInputElement>('#plSummary')!.checked = !S.noSummary;
  const sumTextEl = $('#plSummaryText');
  if (sumTextEl) sumTextEl.textContent = S.noSummary ? '生成课程重点（这个文件夹设了不写，需要再勾）' : '生成课程重点';
  $<HTMLInputElement>('#plTerms')!.checked = true;
  $<HTMLInputElement>('#plClip')!.checked = !!(S.settings.obsidian && S.settings.obsidian.vault);
  import('../components/combobox').then(({ attachCombobox }) => {
    attachCombobox(plAsrModel, {
      provider: () => asrModelComboboxProvider(plProv.value),
      onChange: () => syncDb(false),
    });
    sync(true);
  });
  sync(true);
  termsLabel();
  $$<HTMLInputElement>('input[name=plLang]', dlg).forEach(r => {
    r.onchange = () => {
      plProv.value = asrDefault(curLang());
      sync(true);
    };
  });
  $<HTMLInputElement>('#plAsr')!.onchange = () => syncDb(false);
  plProv.onchange = () => syncDb(true);
  plLocalModel.onchange = () => syncDb(false);
  plAsrModel.oninput = () => syncDb(false);
  $<HTMLSelectElement>('#plTeacher')!.onchange = () => {
    const t = bridge?.teacherById($<HTMLSelectElement>('#plTeacher')!.value);
    if (t && !S.doc.lang && t.lang) {
      $$<HTMLInputElement>('input[name=plLang]', dlg).forEach(r => { r.checked = r.value === t.lang; });
      plProv.value = asrDefault(t.lang);
    }
    termsLabel();
    sync(true);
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
    const asrModel = steps.includes('transcribe') && provider && provider !== 'doubao'
      ? (provider === 'local' ? $<HTMLSelectElement>('#plLocalModel')!.value : $<HTMLInputElement>('#plAsrModel')!.value.trim())
      : '';
    try {
      await flushSave();
      await bgAdd({
        path: S.path,
        steps,
        lang,
        provider,
        asr_model: asrModel,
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
    const segs = S.doc.segments;
    const miss = segs.filter((s: any) => String(s.text || '').trim() && !(s.tr || '').trim()).length;
    if (!miss) {
      showConfirm('所有字幕都已经有译文了，全部重新翻译？', { okText: '重新翻译' }).then(ok => { if (ok) { snapshot(); startTranslate('all'); } });
      return;
    }
    const dlg = $<HTMLDialogElement>('#dlgTranslate')!;
    const trAi = taskAi('translate');
    const trLabel = trAi.provider === 'youdao'
      ? '有道翻译'
      : `${S.providerNames[trAi.provider] || trAi.provider}${trAi.model ? ' · ' + trAi.model : ''}`;
    safeSetHtml(
      $('#tlInfo'),
      (S.doc.lang === 'zh' ? '这是中文字幕，一般不需要翻译。<br>' : '')
      + `共 ${segs.length} 句，其中 ${miss} 句还没有译文。将使用 <b>${esc(trLabel)}</b> 翻译。`
    );
    const tlMissBtn = $<HTMLButtonElement>('#tlMissing')!;
    tlMissBtn.textContent = miss ? `翻译缺少的 ${miss} 句` : '没有缺少的';
    tlMissBtn.disabled = !miss;
    $('#tlAll')!.hidden = miss === segs.length;
    dlg.returnValue = '';
    dlg.showModal();
    dlg.onclose = () => {
      if (dlg.returnValue === 'missing' || dlg.returnValue === 'all') {
        if (dlg.returnValue === 'all') snapshot();
        startTranslate(dlg.returnValue);
      }
    };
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
