import { $, $$, esc, safeSetHtml } from '../core/dom';
import { api } from '../core/api';
import { hasRecentPush, onEvent } from '../core/events';
import { StreamMdRenderer } from '../core/markdown';
import { showConfirm, showPrompt } from '../components/modal';
import { showCtx } from '../components/contextMenu';
import { fail, toast } from '../components/toast';
import { M, answerHTML, markLabels, renderMentorHead, renderMentorList, renderMentorMsgs } from './mentor';

export const R: any = {
  mode: null,
  round: null,
  topic: null,
  rounds: [],
  topics: [],
  folders: [],
  job: null,
  tjobs: {},
  tpolling: false,
};

export async function loadRounds(): Promise<void> {
  try {
    const r = await api('round_list');
    R.rounds = r.rounds;
    R.topics = r.topics;
    R.folders = r.folders;
  } catch (_) {}
  for (const t of R.topics) {
    if (t.running && !R.tjobs[t.id]) R.tjobs[t.id] = { job: t.running, progress: 0, message: '正在蒸馏…' };
  }
  if (Object.keys(R.tjobs).length) pollTopics();
}

export async function refreshRounds(): Promise<void> {
  await loadRounds();
  renderMentorList();
}

export function roundListHTML(q: string): string {
  const hit = (s: string) => !q || String(s).toLowerCase().includes(q.toLowerCase());
  const names = (ps: any[]) => ps.map(p => p.name).join('、');
  const rs = R.rounds.filter((r: any) => hit(r.title + r.names.join('')));
  const ts = R.topics.filter((t: any) => hit(t.topic + names(t.people)));
  return '<div class="mt-sep"></div>'
    + '<div class="mt-section" data-new="round"><span>圆桌讨论</span><span class="grow"></span><span class="muted">＋ 新建</span></div>'
    + rs.map((r: any) => `<div class="mt-chat rt-item ${R.mode === 'round' && R.round && R.round.id === r.id ? 'active' : ''}" data-rid="${r.id}">${esc(r.title)}<small>${esc(r.names.join('、'))}</small></div>`).join('')
    + '<div class="mt-section" data-new="topic"><span>主题蒸馏</span><span class="grow"></span><span class="muted">＋ 新建</span></div>'
    + ts.map((t: any) => {
      const d = R.tjobs[t.id];
      return `<div class="mt-chat tp-item ${R.mode === 'topic' && R.topic && R.topic.topic.id === t.id ? 'active' : ''}" data-tid="${t.id}">${esc(t.topic)}`
        + `<small class="tp-tag">${d ? `蒸馏中 ${Math.round((d.progress || 0) * 100)}%` : t.done ? esc(names(t.people)) : '没做完'}</small></div>`;
    }).join('');
}

async function ensureOv(mids: string[]): Promise<void> {
  for (const mid of mids) {
    if (!M.ov[mid]) {
      try { M.ov[mid] = await api('mentor_open', { id: mid }); } catch (_) {}
    }
  }
}

export function roundNames(): Record<string, string> {
  const o: Record<string, string> = {};
  (R.mode === 'round' && R.round ? R.round.people : R.topic ? R.topic.topic.people : []).forEach((p: any) => { o[p.name] = p.mid; });
  return o;
}

function leaveRound(): void {
  R.mode = null;
  R.round = null;
  R.topic = null;
  renderMentorHead();
  renderMentorMsgs();
}

const readyMentors = () => M.list.filter((m: any) => !(m.distilled && !m.distill_done));

export function openMulti(kind: string, preset: any = {}): void {
  const ms = readyMentors();
  const topic = kind === 'topic';
  if (ms.length < 2) { toast(`至少要有两位蒸馏好的老师，才能${topic ? '做主题蒸馏' : '开圆桌讨论'}`, { error: true }); return; }
  const dlg = $<HTMLDialogElement>('#dlgMulti')!;
  $('#mlTitle')!.textContent = topic ? (preset.id ? `重新蒸馏「${preset.topic}」` : '新建主题蒸馏') : '新建圆桌讨论';
  $('#mlInfo')!.textContent = topic
    ? 'AI 从每位老师的观点库里找出和这个主题相关的内容，比较他们分别怎么说，写进 Obsidian。'
    : '就一个问题请几位老师一起讨论：每位老师只用自己的课程各自回答，然后 AI 总结共识和分歧。';
  $$('.topic-only', dlg).forEach(el => { (el as HTMLElement).hidden = !topic; });
  $<HTMLInputElement>('#mlTopic')!.value = preset.topic || '';
  $<HTMLTextAreaElement>('#mlNote')!.value = preset.note || '';
  const mlFolder = $<HTMLSelectElement>('#mlFolder')!;
  mlFolder.innerHTML = R.folders.map((f: string) => `<option>${esc(f)}</option>`).join('');
  if (preset.folder) mlFolder.value = preset.folder;
  const sel = new Set(preset.mids || []);
  $('#mlList')!.innerHTML = ms.map((m: any) => `<label class="ds-item"><input type="checkbox" data-mid="${m.id}" ${sel.has(m.id) || (!preset.mids && ms.length <= 4) ? 'checked' : ''}><span class="ds-name">${esc(m.name)}</span><small class="muted">${(m.sources || []).length} 节课</small></label>`).join('');
  const picked = () => $$('#mlList input:checked').map(b => b.dataset.mid!);
  const count = () => {
    const n = picked().length;
    $('#mlCount')!.textContent = `已选 ${n} 位`;
    $('#mlCost')!.textContent = topic ? `会调用 AI ${n + 1} 次，在后台做。` : `每提一个问题调用 AI ${n + 1} 次。`;
  };
  $('#mlList')!.onchange = count;
  count();
  $('#mlOk')!.textContent = topic ? '开始蒸馏' : '开始讨论';
  $('#mlOk')!.onclick = e => {
    if (picked().length < 2) { e.preventDefault(); toast('请至少选两位老师', { error: true }); return; }
    if (topic && !$<HTMLInputElement>('#mlTopic')!.value.trim()) { e.preventDefault(); toast('请填主题', { error: true }); }
  };
  dlg.returnValue = '';
  dlg.showModal();
  dlg.onclose = async () => {
    if (dlg.returnValue !== 'ok') return;
    try {
      if (topic) {
        const r = await api('topic_start', { id: preset.id, topic: $<HTMLInputElement>('#mlTopic')!.value.trim(), note: $<HTMLTextAreaElement>('#mlNote')!.value.trim(), folder: mlFolder.value, mentors: picked() });
        R.tjobs[r.topic.id] = { job: r.job, progress: 0, message: '准备…' };
        await refreshRounds();
        await openTopic(r.topic.id);
        pollTopics();
        toast('开始主题蒸馏：在后台做，可以照常看课', { ms: 6000 });
      } else {
        const r = await api('round_new', { mentors: picked() });
        await refreshRounds();
        await openRound(r.chat.id);
        $('#mentorInput')!.focus();
      }
    } catch (err) { fail(err); }
  };
}

export async function openRound(cid: string): Promise<void> {
  const seq = ++M.seq;
  try {
    const r = await api('round_load', { cid });
    if (seq !== M.seq) return;
    await ensureOv(r.chat.people.map((p: any) => p.mid));
    if (seq !== M.seq) return;
    R.mode = 'round';
    R.round = r.chat;
    R.topic = null;
    renderMentorHead();
    renderMentorMsgs();
    renderMentorList();
    if (r.running && !R.job) followRound(r.running);
  } catch (e) { if (seq === M.seq) fail(e); }
}

export function renderRoundHead(): void {
  const round = R.mode === 'round';
  $('#roundTools')!.hidden = !round;
  $('#topicTools')!.hidden = round;
  $('#mentorDistill')!.hidden = true;
  $('#mentorModel')!.textContent = $('#aiModel')?.textContent || '';
  if (round) {
    const c = R.round;
    const names = c.people.map((p: any) => p.name).join('、');
    const answered = c.messages.some((x: any) => x.role === 'teacher');
    $('#mentorName')!.textContent = '圆桌讨论';
    $('#mentorChatTitle')!.textContent = names + (c.title && c.title !== '新的圆桌讨论' ? '　' + c.title : '');
    $<HTMLButtonElement>('#rtReply')!.disabled = !!R.job || !answered;
    $<HTMLButtonElement>('#rtSummary')!.disabled = !!R.job || !answered;
    $<HTMLButtonElement>('#rtSave')!.disabled = !answered;
    $('#rtSave')!.textContent = c.saved ? '★ 更新 Obsidian 里的' : '★ 收藏到 Obsidian';
    $<HTMLTextAreaElement>('#mentorInput')!.disabled = false;
    $<HTMLButtonElement>('#mentorSend')!.disabled = false;
    $<HTMLTextAreaElement>('#mentorInput')!.placeholder = `向${names}提问，几位老师各自回答…（Enter 发送，Shift+Enter 换行）`;
  } else {
    const t = R.topic.topic;
    $('#mentorName')!.textContent = '主题蒸馏';
    $('#mentorChatTitle')!.textContent = `${t.topic}　${t.people.map((p: any) => p.name).join('、')}`;
    $<HTMLButtonElement>('#tpOpen')!.disabled = !R.topic.text;
    $<HTMLButtonElement>('#tpRedo')!.disabled = !!R.tjobs[t.id];
    $<HTMLTextAreaElement>('#mentorInput')!.disabled = true;
    $<HTMLButtonElement>('#mentorSend')!.disabled = true;
    $<HTMLTextAreaElement>('#mentorInput')!.placeholder = '主题蒸馏是一份文档，不能在这里对话';
  }
}

function roundMsgHTML(x: any, i: number): string {
  if (x.role === 'user') return `<div class="msg user"><div class="bubble">${esc(x.content)}</div></div>`;
  const sum = x.role === 'summary';
  const who = sum ? 'AI 总结<small>不是任何一位老师的原话，是 AI 归纳的</small>' : esc(x.name) + (x.round === 2 ? '<small>回应其他老师</small>' : '');
  return `<div class="msg assistant ${sum ? 'rt-summary' : 'rt-teacher'}" data-i="${i}"><div class="rt-who">${who}</div>`
    + `<div class="bubble md">${answerHTML(x.content, sum ? { names: roundNames() } : { mid: x.mid })}</div>`
    + `<div class="msg-actions"><span class="msg-meta">${esc((x.model || '') + (x.time ? '　' + x.time.slice(5, 16) : ''))}</span>`
    + (i >= 0 ? `<button class="btn small" data-rcopy="${i}">复制</button>` : '') + '</div></div>';
}

export function renderRoundMsgs(): void {
  const box = $('#mentorMsgs')!;
  const c = R.round;
  if (R.mode === 'topic') { renderTopic(); return; }
  if (!c.messages.length) {
    const names = c.people.map((p: any) => p.name).join('、');
    const egs = ['交易系统应该包括哪些部分？', '单笔风险应该怎么定？', '连续亏损的时候该怎么办？'];
    safeSetHtml(
      box,
      `<div class="mentor-intro"><h3>圆桌讨论：${esc(names)}</h3>
      <p>提一个问题，几位老师各自<b>只用自己的课程</b>回答，然后 AI 总结共识、分歧和各自的条件。</p>
      <p>可以这样问：</p>${egs.map(q => `<button class="btn small ask-eg" data-reg="${esc(q)}">${esc(q)}</button>`).join('')}</div>`
    );
    return;
  }
  safeSetHtml(box, c.messages.map(roundMsgHTML).join(''));
  markLabels(box);
  box.scrollTop = box.scrollHeight;
}

export async function roundAsk(q?: string): Promise<void> {
  if (R.mode !== 'round') return;
  if (R.job) { api('cancel', { id: R.job }).catch(() => {}); return; }
  q = String(q == null ? $<HTMLTextAreaElement>('#mentorInput')!.value : q).trim();
  if (!q) return;
  try {
    const r = await api('round_ask', { cid: R.round.id, question: q });
    $<HTMLTextAreaElement>('#mentorInput')!.value = '';
    R.round = r.chat;
    renderRoundMsgs();
    await followRound(r.job);
  } catch (e) { fail(e); }
}

export async function roundAction(name: string): Promise<void> {
  if (!R.round || R.job) return;
  try { const r = await api(name, { cid: R.round.id }); await followRound(r.job); } catch (e) { fail(e); }
}

async function followRound(jobId: string): Promise<void> {
  const cid = R.round.id;
  const live: Record<string, { el: HTMLElement | null; text: string; meta: any; renderer: StreamMdRenderer | null }> = {};
  R.job = jobId;
  renderMentorHead();
  let since = 0;
  let wake: (() => void) | null = null;
  const offItems = onEvent('job.items', d => { if (d?.id === jobId && wake) { const w = wake; wake = null; w(); } });
  const offStat = onEvent('job.status', d => { if (d?.id === jobId && wake) { const w = wake; wake = null; w(); } });

  const ensureLiveEl = (box: HTMLElement, who: string, meta?: any) => {
    let l = live[who];
    if (!l) l = live[who] = { el: null, text: '', meta: meta || { role: who === 'summary' ? 'summary' : 'teacher', name: '', mid: who, round: 1 }, renderer: null };
    else if (meta) l.meta = meta;
    if (!l.el || !l.el.isConnected) {
      box.insertAdjacentHTML('beforeend', roundMsgHTML({ role: l.meta.role, name: l.meta.name, mid: l.meta.mid, round: l.meta.round, content: '' }, -1));
      l.el = box.lastElementChild as HTMLElement;
    }
    return l;
  };

  const ensureLiveRenderer = (box: HTMLElement, who: string, l: { el: HTMLElement | null; renderer: StreamMdRenderer | null }) => {
    if (!l.renderer && l.el) {
      const b = $('.bubble', l.el)!;
      l.renderer = new StreamMdRenderer(b, {
        renderFn: t => answerHTML(t, who === 'summary' ? { names: roundNames() } : { mid: who }),
        onAfterRender: markLabels,
        scrollBox: box,
      });
    }
    return l.renderer;
  };

  try {
    for (;;) {
      const { job } = await api('job', { id: jobId, since });
      since = job.total;
      const here = R.mode === 'round' && R.round && R.round.id === cid;
      const box = $('#mentorMsgs')!;
      if (here) {
        for (const [who, l] of Object.entries(live)) {
          if (!l.el || !l.el.isConnected) {
            l.renderer?.destroy();
            l.renderer = null;
            ensureLiveEl(box, who);
            const b = $('.bubble', l.el!)!;
            if (l.text) {
              b.classList.remove('typing');
              ensureLiveRenderer(box, who, l)?.update(l.text);
            } else {
              b.classList.add('typing');
              b.textContent = l.meta.role === 'summary' ? 'AI 正在总结…' : `${l.meta.name}正在翻课程资料…`;
            }
          }
        }
      }
      for (const it of job.items) {
        if (!it || typeof it !== 'object') continue;
        if (it.kind === 'start') {
          live[it.who]?.renderer?.destroy();
          const meta = { role: it.role, name: it.name, mid: it.who, round: it.round };
          live[it.who] = { el: null, text: '', meta, renderer: null };
          if (here) {
            const l = ensureLiveEl(box, it.who, meta);
            const b = $('.bubble', l.el!)!;
            b.classList.add('typing');
            b.textContent = it.role === 'summary' ? 'AI 正在总结…' : `${it.name}正在翻课程资料…`;
          }
        } else if (it.kind === 'text' || it.kind === 'reset') {
          const l = live[it.who] || ensureLiveEl(box, it.who);
          l.text = it.kind === 'reset' ? '' : l.text + (it.text || '');
          if (here) {
            ensureLiveEl(box, it.who);
            const b = $('.bubble', l.el!)!;
            if (l.text) {
              b.classList.remove('typing');
              ensureLiveRenderer(box, it.who, l)?.update(l.text);
            } else if (l.renderer) {
              l.renderer.update('');
            }
          }
        }
      }
      if (job.status === 'error') throw new Error(job.error);
      if (job.status !== 'running') break;
      const waitMs = hasRecentPush(3000) ? 1500 : 200;
      await new Promise<void>(res => { wake = res; setTimeout(() => { if (wake === res) { wake = null; res(); } }, waitMs); });
    }
    Object.values(live).forEach(l => l.renderer?.flush());
  } catch (e) { fail(e); } finally {
    offItems();
    offStat();
    Object.values(live).forEach(l => l.renderer?.destroy());
    R.job = null;
    try {
      const r = await api('round_load', { cid });
      if (R.mode === 'round' && R.round && R.round.id === cid) R.round = r.chat;
    } catch (_) {}
    renderMentorHead();
    if (R.mode === 'round' && R.round && R.round.id === cid) renderRoundMsgs();
    refreshRounds();
  }
}

async function openTopic(id: string): Promise<void> {
  const seq = ++M.seq;
  try {
    const r = await api('topic_get', { id });
    if (seq !== M.seq) return;
    await ensureOv(r.topic.people.map((p: any) => p.mid));
    if (seq !== M.seq) return;
    R.mode = 'topic';
    R.topic = r;
    R.round = null;
    renderMentorHead();
    renderMentorMsgs();
    renderMentorList();
  } catch (e) { if (seq === M.seq) fail(e); }
}

function renderTopic(): void {
  const box = $('#mentorMsgs')!;
  const t = R.topic.topic;
  const d = R.tjobs[t.id];
  if (!R.topic.text) {
    box.innerHTML = `<div class="mentor-intro"><h3>主题蒸馏：${esc(t.topic)}</h3>
      <p>${d ? `正在蒸馏（${Math.round((d.progress || 0) * 100)}%）：${esc(d.message || '')}` : '这份主题蒸馏还没完成。点上方「重新蒸馏」接着做。'}</p></div>`;
    return;
  }
  safeSetHtml(box, `<div class="mentor-doc md">${answerHTML(R.topic.text, { names: roundNames() })}</div>`);
  markLabels(box);
  box.scrollTop = 0;
}

function redoTopic(tp: any): void {
  openMulti('topic', { id: tp.id, topic: tp.topic, note: tp.note, folder: tp.folder, mids: tp.people.map((p: any) => p.mid) });
}

async function pollTopics(): Promise<void> {
  if (R.tpolling) return;
  R.tpolling = true;
  try {
    while (Object.keys(R.tjobs).length) {
      for (const [tid, d] of Object.entries<any>(R.tjobs)) {
        let job: any;
        try { job = (await api('job', { id: d.job, since: 1e9 })).job; } catch (e: any) { job = { status: 'error', error: e.message || String(e) }; }
        if (!job) job = { status: 'error', error: '后台任务不见了' };
        d.progress = job.progress;
        d.message = job.message;
        $$(`.tp-item[data-tid="${tid}"] .tp-tag`).forEach(el => { el.textContent = `蒸馏中 ${Math.round((d.progress || 0) * 100)}%`; });
        if (R.mode === 'topic' && R.topic && R.topic.topic.id === tid && !R.topic.text) renderTopic();
        if (job.status === 'running') continue;
        delete R.tjobs[tid];
        if (job.status === 'done') {
          const tName = job.result?.topic?.topic || job.result?.topic || '';
          toast(`主题蒸馏「${tName}」写好了`, { ms: 15000, action: { label: '打开文件', run: () => api('reveal', { target: job.result.file }) } });
        } else {
          toast(`主题蒸馏没做完：${job.error || '已停止'}`, { error: true, ms: 12000 });
        }
        await refreshRounds();
        if (R.mode === 'topic' && R.topic && R.topic.topic.id === tid) await openTopic(tid);
      }
      await new Promise(r => setTimeout(r, hasRecentPush(3000) ? 2500 : 1000));
    }
  } finally {
    R.tpolling = false;
  }
}

export function bindRound(): void {
  $('#mentorList')!.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    const n = target.closest<HTMLElement>('.mt-section[data-new]');
    if (n) { openMulti(n.dataset.new!); return; }
    const r = target.closest<HTMLElement>('.rt-item');
    if (r) { openRound(r.dataset.rid!); return; }
    const t = target.closest<HTMLElement>('.tp-item');
    if (t) openTopic(t.dataset.tid!);
  });

  $('#mentorList')!.addEventListener('contextmenu', e => {
    const target = e.target as HTMLElement;
    const r = target.closest<HTMLElement>('.rt-item');
    const t = target.closest<HTMLElement>('.tp-item');
    if (!r && !t) return;
    e.preventDefault();
    if (r) {
      showCtx((e as MouseEvent).clientX, (e as MouseEvent).clientY, '<button class="menu-item" data-a="rename">改名…</button><button class="menu-item danger" data-a="del">删除这个圆桌讨论</button>', m => {
        $('[data-a=rename]', m)!.onclick = async () => {
          m.hidden = true;
          const now = (R.rounds.find((x: any) => x.id === r.dataset.rid) || {}).title || '';
          const name = (await showPrompt('圆桌讨论改名：', now, { title: '圆桌讨论改名' }) || '').trim();
          if (!name) return;
          try { const x = await api('round_rename', { cid: r.dataset.rid, title: name }); if (R.round && R.round.id === x.chat.id) { R.round = x.chat; renderMentorHead(); } refreshRounds(); } catch (err) { fail(err); }
        };
        $('[data-a=del]', m)!.onclick = async () => {
          m.hidden = true;
          if (!(await showConfirm('删除这个圆桌讨论？删除后找不回来。', { okText: '删除', danger: true }))) return;
          try { await api('round_delete', { cid: r.dataset.rid }); if (R.round && R.round.id === r.dataset.rid) leaveRound(); refreshRounds(); } catch (err) { fail(err); }
        };
      });
      return;
    }
    const tp = R.topics.find((x: any) => x.id === t!.dataset.tid) || {};
    showCtx((e as MouseEvent).clientX, (e as MouseEvent).clientY, `<button class="menu-item" data-a="redo">重新蒸馏…</button>
      ${tp.file ? '<button class="menu-item" data-a="reveal">在资源管理器中显示文件</button>' : ''}
      <button class="menu-item danger" data-a="del">删除记录（不删 Obsidian 里的文件）</button>`, m => {
      $('[data-a=redo]', m)!.onclick = () => { m.hidden = true; redoTopic(tp); };
      const rv = $('[data-a=reveal]', m);
      if (rv) rv.onclick = () => { m.hidden = true; api('reveal', { target: tp.file }); };
      $('[data-a=del]', m)!.onclick = async () => {
        m.hidden = true;
        if (!(await showConfirm(`删除「${tp.topic}」这条主题蒸馏的记录？Obsidian 里写好的文件不动。`, { okText: '删除', danger: true }))) return;
        try { await api('topic_delete', { id: tp.id }); if (R.topic && R.topic.topic.id === tp.id) leaveRound(); refreshRounds(); } catch (err) { fail(err); }
      };
    });
  });

  $('#rtReply')!.onclick = () => roundAction('round_reply');
  $('#rtSummary')!.onclick = () => roundAction('round_summary');
  $('#rtSave')!.onclick = e => {
    e.stopPropagation();
    const c = R.round;
    const rc = (e.currentTarget as HTMLElement).getBoundingClientRect();
    showCtx(rc.left, rc.bottom + 4, '<div class="menu-label">存进「02、主题蒸馏资料」的哪个主题文件夹</div>'
      + R.folders.map((f: string) => `<button class="menu-item" data-f="${esc(f)}">${esc(f)}${c.saved && c.saved.folder === f ? '（更新）' : ''}</button>`).join(''), m => {
      $$('[data-f]', m).forEach(b => (b as HTMLElement).onclick = async () => {
        m.hidden = true;
        try {
          const r = await api('round_save', { cid: c.id, folder: b.dataset.f });
          R.round = r.chat;
          renderRoundHead();
          toast(r.updated ? '已更新 Obsidian 里的圆桌记录' : '已收藏到 Obsidian 的主题资料里', { ms: 9000, action: { label: '打开', run: () => api('reveal', { target: r.uri || r.file }) } });
        } catch (err) { fail(err); }
      });
    });
  };
  $('#tpOpen')!.onclick = () => { if (R.topic?.topic.file) api('reveal', { target: R.topic.topic.file }).catch(fail); };
  $('#tpRedo')!.onclick = () => { if (R.topic) redoTopic(R.topic.topic); };
  $('#mentorPrompts')!.onclick = async () => {
    try {
      const r = await api('prompts');
      $('#prList')!.innerHTML = r.prompts.map((p: any, k: number) => `<details ${k === 0 ? 'open' : ''}><summary>${k + 1}、${esc(p.title)}</summary>`
        + `<p class="muted">什么时候用、还附上什么：${esc(p.when)}</p><pre>${esc(p.text)}</pre></details>`).join('');
      $<HTMLDialogElement>('#dlgPrompts')!.showModal();
    } catch (e) { fail(e); }
  };
  $('#mentorMsgs')!.addEventListener('click', async e => {
    if (!R.mode) return;
    const target = e.target as HTMLElement;
    const eg = target.closest<HTMLElement>('[data-reg]');
    if (eg) { roundAsk(eg.dataset.reg); return; }
    const cp = target.closest<HTMLElement>('[data-rcopy]');
    if (cp && R.round) { try { await navigator.clipboard.writeText(R.round.messages[+(cp.dataset.rcopy || 0)].content); toast('已复制'); } catch (err) { fail(err); } }
  });
}
