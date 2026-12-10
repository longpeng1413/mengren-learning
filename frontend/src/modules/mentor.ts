import { S } from '../core/state';
import { $, $$, cssEsc, esc, fmt, parseTs, safeSetHtml } from '../core/dom';
import { api } from '../core/api';
import { hasRecentPush, onEvent } from '../core/events';
import { md, StreamMdRenderer } from '../core/markdown';
import { showConfirm, showPrompt } from '../components/modal';
import { showCtx } from '../components/contextMenu';
import { fail, toast } from '../components/toast';
import { applyAreaText } from './theme';

export const M: any = {
  list: [],
  cur: null,
  chat: null,
  job: null,
  searchHits: null,
  quotes: {},
  seq: 0,
  distill: {},
  polling: false,
  ov: {},
};

export interface MentorBridge {
  renderLibrary: () => void;
  openPath: (p: string) => Promise<any>;
  seek: (t: number, play?: boolean) => void;
  closeMenus: () => void;
  stopTts: () => void;
  roundOn: () => boolean;
  loadRounds: () => Promise<any>;
  roundListHTML: (q: string) => string;
  renderRoundHead: () => void;
  renderRoundMsgs: () => void;
  roundAsk: (q?: string) => Promise<any>;
  openMulti: (kind: string, preset?: any) => void;
}

let bridge: MentorBridge | null = null;
const roundOn = () => !!bridge?.roundOn();

export function switchView(v: string): void {
  if (S.view === v) return;
  const was = S.view;
  S.view = v as any;
  bridge?.closeMenus();
  applyAreaText();
  $$('#libTabs .lib-tab').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  $$('.course-only').forEach(el => { (el as HTMLElement).hidden = v === 'mentor'; });
  $$('.mentor-only').forEach(el => { (el as HTMLElement).hidden = v !== 'mentor'; });
  if (v !== 'mentor') {
    $<HTMLInputElement>('#libSearch')!.placeholder = v === 'book' ? '筛选书名' : '筛选文件名';
    bridge?.renderLibrary();
  }
  if (was !== 'mentor' && v !== 'mentor') return;
  bridge?.stopTts();
  const mentor = v === 'mentor';
  $('#mentorMain')!.hidden = !mentor;
  if (mentor) {
    $('#empty')!.hidden = true;
    $('#stageMain')!.hidden = true;
    $('#bookMain')!.hidden = true;
    const vid = $<HTMLVideoElement>('#video');
    if (vid && !vid.paused) vid.pause();
    loadMentors();
  } else {
    const has = !!S.doc;
    $('#empty')!.hidden = has;
    $('#stageMain')!.hidden = !has || S.mode === 'book';
    $('#bookMain')!.hidden = !has || S.mode !== 'book';
  }
}

export async function loadMentors(): Promise<void> {
  try { M.list = (await api('mentor_list')).mentors; } catch (e) { fail(e); M.list = []; }
  if (M.cur && !M.list.some((m: any) => m.id === M.cur.mentor.id)) { M.cur = null; M.chat = null; }
  for (const m of M.list) {
    if (m.distilled && !m.distill_done && !M.distill[m.id]) {
      try {
        const st = await api('distill_status', { id: m.id });
        if (st.running) M.distill[m.id] = { job: st.running, progress: 0, message: '正在蒸馏…' };
      } catch (_) {}
    }
  }
  if (Object.keys(M.distill).length) pollDistill();
  if (bridge?.loadRounds) await bridge.loadRounds();
  renderMentorList();
  if (roundOn()) {
    bridge?.renderRoundHead();
    bridge?.renderRoundMsgs();
  } else if (!M.cur && M.list.length) {
    await openMentor(M.list[0].id, (M.list[0].chats[0] || {}).id);
  } else {
    renderMentorHead();
    renderMentorMsgs();
  }
}

function distillTag(m: any): string {
  const d = M.distill[m.id];
  if (d) return `蒸馏中 ${Math.round((d.progress || 0) * 100)}%`;
  if (m.distilled && !m.distill_done) return '还没蒸馏完';
  return '';
}

export function renderMentorList(): void {
  const box = $('#mentorList')!;
  const q = $<HTMLInputElement>('#mentorSearch')!.value.trim();
  const extra = bridge?.roundListHTML(q) || '';
  if (!M.list.length) {
    box.innerHTML = '<div class="mt-empty">还没有老师。<br>点上方的人像加号按钮：从媒体库的课蒸馏一位新老师，或导入 Obsidian 里已经蒸馏好的老师文件夹。</div>' + extra;
    return;
  }
  box.innerHTML = '<div class="mt-section-label">老师</div>' + M.list.map((m: any) => {
    const chats = (M.searchHits && M.searchHits[m.id]) || m.chats || [];
    const miss = (m.sources || []).filter((s: any) => !s.found).length;
    return `<div class="mt-teacher" data-mid="${m.id}"><span>${esc(m.name)}</span><span class="grow"></span>`
      + `<span class="mt-tag">${distillTag(m)}</span>`
      + `<span class="muted">${(m.sources || []).length ? `${m.sources.length} 节课` : ''}${miss ? `，${miss} 节找不到视频` : ''}</span></div>`
      + chats.map((c: any) => `<div class="mt-chat ${!roundOn() && M.chat && M.chat.id === c.id ? 'active' : ''}" data-mid="${m.id}" data-cid="${c.id}">${esc(c.title)}<small>${esc((c.updated || '').slice(5, 10))}</small></div>`).join('')
      + (q && !chats.length ? '<div class="mt-empty">没有找到</div>' : '');
  }).join('') + extra;
}

export async function openMentor(mid: string, cid?: string): Promise<void> {
  const my = ++M.seq;
  try {
    const cur = !M.cur || M.cur.mentor.id !== mid ? await api('mentor_open', { id: mid }) : M.cur;
    if (cur.mentor.distilled && cur !== M.cur) cur.distill = await api('distill_status', { id: mid });
    const chat = cid ? (await api('mentor_chat', { id: mid, cid })).chat : null;
    if (my !== M.seq) return;
    if (cur !== M.cur) { M.cur = cur; M.quotes = {}; }
    M.ov[mid] = cur;
    M.chat = chat;
    if (bridge) (window as any).R && ((window as any).R.mode = null);
  } catch (e) { if (my === M.seq) fail(e); }
  if (my !== M.seq) return;
  renderMentorHead();
  renderMentorMsgs();
  renderMentorList();
}

export function renderMentorHead(): void {
  $$('.teacher-tools').forEach(el => { (el as HTMLElement).hidden = roundOn(); });
  $('#mentorSend')!.textContent = (roundOn() ? (window as any).R?.job : M.job) ? '停止' : '发送';
  if (roundOn()) { bridge?.renderRoundHead(); return; }
  $('#roundTools')!.hidden = true;
  $('#topicTools')!.hidden = true;
  const name = M.cur ? M.cur.mentor.name : '老师工作台';
  $('#mentorName')!.textContent = name;
  $('#mentorChatTitle')!.textContent = M.cur ? (M.chat ? M.chat.title : '新对话') : '';
  $('#mentorModel')!.textContent = $('#aiModel')?.textContent || '';
  const ready = !!M.cur && !!M.cur.files.atoms && !!M.cur.files.persona;
  const inp = $<HTMLTextAreaElement>('#mentorInput')!;
  inp.placeholder = !M.cur ? '先在左边加一位老师' : ready ? `向${name}提问…（Enter 发送，Shift+Enter 换行）` : `${name}还没蒸馏完，蒸馏好以后就能对话`;
  inp.disabled = !ready;
  $<HTMLButtonElement>('#mentorSend')!.disabled = !ready;
  $<HTMLButtonElement>('#mentorNew')!.disabled = !ready;
  $<HTMLButtonElement>('#mentorFav')!.disabled = !ready;
  $<HTMLButtonElement>('#mentorSaveAll')!.disabled = !M.chat || !M.chat.messages.some((x: any) => x.role === 'assistant' && !x.saved);
  renderDistillBar();
}

export async function refreshMentorList(): Promise<void> {
  try { M.list = (await api('mentor_list')).mentors; } catch (_) {}
  renderMentorList();
}

export function citeHTML(inner: string, ctx: any = {}): string {
  let mid = ctx.mid || (M.cur && M.cur.mentor.id);
  return inner.split(/[、,，;；]\s*/).map(part => {
    let p = part.trim();
    let who = '';
    const nm = p.match(/^([^\sS][^\s]{0,19})\s+(S\d{2,3}.*)$/);
    if (nm && ctx.names) { who = nm[1]; p = nm[2]; mid = ctx.names[who] || ''; }
    const ov = M.ov[mid];
    let m: RegExpMatchArray | null;
    let sid = '';
    let t: number | null = null;
    let ok = false;
    let aid = '';
    if ((m = p.match(/^(S\d{2,3})\s+(\d{1,2}:\d{2}(?::\d{2})?)/))) {
      sid = m[1];
      t = parseTs(m[2]);
      ok = !!ov && ov.mentor.sources.some((s: any) => s.sid === sid);
    } else if ((m = p.match(/^(S\d{2,3}-[A-Za-z0-9]+)/))) {
      aid = m[1];
      sid = aid.split('-')[0];
      const a = ov && ov.atoms[aid];
      ok = !!a;
      t = a ? a.t : null;
    } else {
      return esc((who ? who + ' ' : '') + p);
    }
    const label = (who ? who + ' ' : '') + p;
    return `<a class="cite${ok ? '' : ' bad'}" data-mid="${esc(mid || '')}" data-sid="${sid}" data-t="${t == null ? '' : t}" data-aid="${aid}"${ok ? '' : ' title="观点库和课程里找不到这个出处，可能是 AI 编的"'}>${esc(label)}</a>`;
  }).join(' ');
}

export function answerHTML(text: string, ctx: any = {}): string {
  const marks: string[] = [];
  const pre = String(text || '').replace(/[［\[]\s*((?:[^\s［\]］\[]{1,20}\s+)?S\d{2,3}[^］\]\n]{0,80})\s*[］\]]/g, (_all, inner) => `\u0001${marks.push(citeHTML(inner, ctx)) - 1}\u0002`);
  return md(pre).replace(/\u0001(\d+)\u0002/g, (_, k) => marks[+k]);
}

export function markLabels(root: HTMLElement): void {
  $$('blockquote, p, li', root).forEach(n => {
    const t = (n.textContent || '').trim();
    if (/^【\s*AI\s*推测/.test(t)) n.classList.add('ai-guess');
    else if (/^【\s*AI\s*自己/.test(t)) n.classList.add('ai-own');
  });
}

export function renderMentorMsgs(): void {
  const box = $('#mentorMsgs')!;
  bridge?.stopTts();
  if (roundOn()) { bridge?.renderRoundMsgs(); return; }
  if (!M.cur) {
    box.innerHTML = '<div class="mentor-intro"><h3>老师工作台</h3><p>先点左上方的人像加号按钮：从媒体库的课蒸馏一位新老师，或导入已经蒸馏好的老师文件夹。</p></div>';
    return;
  }
  const msgs = (M.chat && M.chat.messages) || [];
  if (!msgs.length && M.cur.distill && !(M.cur.files.atoms && M.cur.files.persona)) {
    const st = M.cur.distill;
    const run = M.distill[M.cur.mentor.id];
    const label: Record<string, (x: any) => string> = {
      done: x => `已提取 ${x.points} 条`,
      todo: () => '待提取',
      changed: () => '字幕改过，要重新提取',
      missing: () => '<b style="color:var(--danger)">找不到字幕</b>',
    };
    safeSetHtml(
      box,
      `<div class="mentor-intro"><h3>蒸馏「${esc(M.cur.mentor.name)}」</h3>
      <p>${run ? '正在后台蒸馏，进度在上方。可以切到「课程」照常看课，做完会提示你。' : '还没蒸馏完。做完的课都存着，点「继续蒸馏」接着做，不会重复花钱。'}蒸馏好以后，就能在这里和他对话。</p>
      <ul class="ds-status">${st.lessons.map((x: any) => `<li><span>${x.sid}　${esc(x.title)}</span><span class="muted">${label[x.state](x)}</span>`
        + (run ? '' : `<button class="btn small" data-rm-sid="${x.sid}" title="去掉这节课">去掉</button>`) + '</li>').join('')}</ul>
      ${run ? '' : '<button class="btn primary" data-distill-go>继续蒸馏</button> <button class="btn" data-distill-edit>加课…</button>'}</div>`
    );
    return;
  }
  if (!msgs.length) {
    const src = M.cur.mentor.sources.map((s: any) => `<li>${s.sid}　${esc(s.title)}${s.found ? '' : '　<b style="color:var(--danger)">（找不到视频）</b>'}</li>`).join('');
    const egs = ['交易系统包括哪些方面？', '我的单笔风险应该怎么定？', '连续亏了好几笔，要不要改系统？', '你的课里有没有讲止盈怎么做？'];
    safeSetHtml(
      box,
      `<div class="mentor-intro"><h3>和${esc(M.cur.mentor.name)}对话</h3>
      <p>回答按「老师画像」和他的课程资料来写：课程里讲过的都带出处（如 <a class="cite">S02 19:54</a>），超出课程的会标<span class="ai-guess" style="display:inline;padding:1px 6px;margin:0">【AI 推测】</span>。</p>
      <p>他的课程：</p><ul>${src}</ul><p>可以这样问：</p>${egs.map(q => `<button class="btn small ask-eg" data-eg="${esc(q)}">${esc(q)}</button>`).join('')}</div>`
    );
    return;
  }
  safeSetHtml(
    box,
    msgs.map((m: any, i: number) => m.role === 'user'
      ? `<div class="msg user"><div class="bubble">${esc(m.content)}</div></div>`
      : `<div class="msg assistant" data-i="${i}"><div class="bubble md">${answerHTML(m.content)}</div><div class="msg-actions">
        <span class="msg-meta">${esc((m.model || '') + (m.time ? '　' + m.time.slice(5, 16) : ''))}</span>
        <button class="btn small fav-btn${m.saved ? ' saved' : ''}" data-save="${i}" ${m.saved ? 'disabled' : ''}>${m.saved ? '★ 已收藏' : '☆ 收藏'}</button>
        <button class="btn small" data-copy="${i}">复制</button></div></div>`).join('')
  );
  markLabels(box);
  box.scrollTop = box.scrollHeight;
}

export async function mentorAsk(q?: string): Promise<void> {
  if (roundOn()) { await bridge?.roundAsk(q); return; }
  if (M.job) { api('cancel', { id: M.job }).catch(() => {}); return; }
  q = String(q == null ? $<HTMLTextAreaElement>('#mentorInput')!.value : q).trim();
  if (!q || !M.cur) return;
  const mid = M.cur.mentor.id;
  M.seq++;
  let cid: string | null = null;
  const box = $('#mentorMsgs')!;
  let renderer: StreamMdRenderer | null = null;
  let offItems: (() => void) | null = null;
  let offStat: (() => void) | null = null;
  try {
    if (!M.chat) M.chat = (await api('mentor_chat', { id: mid })).chat;
    cid = M.chat.id;
    M.chat.messages.push({ role: 'user', content: q });
    $<HTMLTextAreaElement>('#mentorInput')!.value = '';
    renderMentorMsgs();
    renderMentorHead();
    box.insertAdjacentHTML('beforeend', '<div class="msg assistant"><div class="bubble md typing">老师正在翻课程资料…</div></div>');
    const bubble = box.lastElementChild!.firstElementChild as HTMLElement;
    const r = await api('mentor_ask', { id: mid, cid, question: q });
    M.job = r.job;
    $('#mentorSend')!.textContent = '停止';
    let text = '';
    let since = 0;
    let wake: (() => void) | null = null;
    offItems = onEvent('job.items', d => { if (d?.id === r.job && wake) { const w = wake; wake = null; w(); } });
    offStat = onEvent('job.status', d => { if (d?.id === r.job && wake) { const w = wake; wake = null; w(); } });
    for (;;) {
      const { job } = await api('job', { id: r.job, since });
      since = job.total;
      if (job.items.length && M.chat && M.chat.id === cid) {
        text += job.items.join('');
        if (!renderer) {
          bubble.classList.remove('typing');
          renderer = new StreamMdRenderer(bubble, {
            renderFn: t => answerHTML(t),
            onAfterRender: markLabels,
            scrollBox: box,
          });
        }
        renderer.update(text);
      }
      if (job.status === 'error') throw new Error(job.error);
      if (job.status !== 'running') break;
      const waitMs = hasRecentPush(3000) ? 1500 : 150;
      await new Promise<void>(res => { wake = res; setTimeout(() => { if (wake === res) { wake = null; res(); } }, waitMs); });
    }
    renderer?.flush();
  } catch (e) { fail(e); } finally {
    offItems?.();
    offStat?.();
    renderer?.destroy();
    M.job = null;
    $('#mentorSend')!.textContent = '发送';
  }
  if (M.chat && M.chat.id === cid) {
    try { M.chat = (await api('mentor_chat', { id: mid, cid })).chat; } catch (_) {}
    renderMentorMsgs();
    renderMentorHead();
  }
  refreshMentorList();
}

export async function mentorJump(mid: string, sid: string, t: number | string): Promise<void> {
  const ov = M.ov[mid] || (M.cur && M.cur.mentor.id === mid ? M.cur : null);
  const s = ov && ov.mentor.sources.find((x: any) => x.sid === sid);
  if (!s || !s.found) { toast(`找不到 ${sid} 的视频。可以右键老师「重新查找课程」`, { error: true }); return; }
  const sec = +t || 0;
  switchView('course');
  if (S.path && S.path.toLowerCase() === s.path.toLowerCase() && S.mode !== 'book') bridge?.seek(sec, true);
  else { S.jumpTo = { path: s.path.toLowerCase(), t: sec }; await bridge?.openPath(s.path); }
  toast(`${ov.mentor.name} ${sid}《${s.title}》${fmt(sec)}`, { ms: 7000 });
}

function favToast(msg: string, r: any): void {
  toast(msg + (r.moved ? `（有 ${r.moved} 条你自己写的标注放在了那一节最后）` : ''), {
    ms: 8000,
    action: { label: '在 Obsidian 中打开', run: () => api('reveal', { target: r.uri || r.file }) },
  });
}

async function importMentor(): Promise<void> {
  let folder: string | undefined;
  try { folder = (await api('mentor_pick', {})).folder; } catch (e) { fail(e); return; }
  if (!folder) return;
  const btn = $<HTMLButtonElement>('#mentorAdd')!;
  btn.disabled = true;
  const waitToast = toast('正在查找课程笔记…', { ms: 120000 });
  try {
    const r = await api('mentor_add', { folder });
    M.list = r.mentors;
    const miss = r.mentor.sources.filter((s: any) => !s.found).length;
    toast(`已导入「${r.mentor.name}」：${r.mentor.sources.length} 节课` + (miss ? `，其中 ${miss} 节找不到视频` : ''), { ms: 8000 });
    M.cur = null;
    await openMentor(r.mentor.id);
  } catch (e) { fail(e); } finally { waitToast.remove(); btn.disabled = false; }
}

function libFolders(): Array<{ path: string; name: string; depth: number; items: any[] }> {
  const out: any[] = [];
  const walk = (nodes: any[], depth: number) => {
    for (const n of nodes || []) {
      if (n.type !== 'folder') continue;
      out.push({ path: n.path, name: n.name, depth, items: n.children || [] });
      walk(n.children, depth + 1);
    }
  };
  walk(S.lib || [], 0);
  return out;
}

const DISTILL_BOOK_EXT = new Set(['pdf', 'docx', 'doc', 'txt', 'md', 'epub', 'mobi', 'azw3', 'azw', 'pptx', 'ppt']);

function lessonsUnder(folderPath: string): any[] {
  const out: any[] = [];
  const walk = (nodes: any[]) => {
    for (const n of nodes || []) {
      if (n.type === 'folder') walk(n.children);
      else if (!n.book && !DISTILL_BOOK_EXT.has(String(n.ext || '').toLowerCase())) out.push(n);
    }
  };
  const find = (nodes: any[]): any => {
    for (const n of nodes || []) {
      if (n.type === 'folder' && n.path === folderPath) return n;
      if (n.type === 'folder') { const f = find(n.children); if (f) return f; }
    }
  };
  const root = find(S.lib || []);
  if (root) walk(root.children);
  return out;
}

export async function openDistill(preset: any = {}): Promise<void> {
  if (!S.settings?.obsidian?.vault) {
    try { const r = await api('settings', {}); if (r?.settings) S.settings = r.settings; } catch (_) {}
  }
  const folders = libFolders();
  if (!folders.length) {
    toast('媒体库里还没有文件夹。先切到「课程」，添加课程所在的文件夹', { error: true });
    return;
  }
  const dlg = $<HTMLDialogElement>('#dlgDistill')!;
  const add = preset.mid ? M.list.find((x: any) => x.id === preset.mid) : null;
  $('#dsTitle')!.textContent = add ? `为「${add.name}」加课` : '从媒体库蒸馏一位老师';
  $<HTMLInputElement>('#dsName')!.value = add ? add.name : (preset.name || '');
  $<HTMLInputElement>('#dsName')!.disabled = !!add;
  const dsNote = $('#dsNote');
  if (dsNote) dsNote.hidden = !!add;
  let targetTimer: any = null;
  const syncTarget = () => {
    clearTimeout(targetTimer);
    const el = $('#dsTarget');
    if (!el) return;
    const nm = ($<HTMLInputElement>('#dsName')?.value || '').trim();
    if (!nm) { el.textContent = ''; return; }
    targetTimer = setTimeout(async () => {
      try {
        const r = await api('distill_target', { name: nm });
        if (($<HTMLInputElement>('#dsName')?.value || '').trim() !== nm) return;
        el.textContent = `结果写到：${r.folder}` + (r.files?.length
          ? `（那里已经有 ${r.files.length} 份文件。蒸馏完会先备份，再覆盖观点库、课程蒸馏、老师画像这三份，别的文件不动）`
          : '');
      } catch (e: any) {
        el.textContent = e?.message || String(e);
      }
    }, 250);
  };
  $<HTMLInputElement>('#dsName')!.oninput = syncTarget;
  syncTarget();
  const dsFolder = $<HTMLSelectElement>('#dsFolder')!;
  dsFolder.innerHTML = folders.map(f => `<option value="${esc(f.path)}">${'　'.repeat(f.depth)}${esc(f.name)}</option>`).join('');
  if (preset.folder && folders.some(f => f.path === preset.folder)) {
    dsFolder.value = preset.folder;
  } else {
    const withLessons = folders.find(f => lessonsUnder(f.path).some(n => (n.subs || 0) > 0)) || folders.find(f => lessonsUnder(f.path).length);
    if (withLessons) dsFolder.value = withLessons.path;
  }
  const have = new Set(add ? add.sources.map((s: any) => s.path.toLowerCase()) : []);
  const chosen = new Set<string>();
  const drawList = () => {
    const ls = lessonsUnder(dsFolder.value).filter(n => !have.has(n.path.toLowerCase()));
    $('#dsList')!.innerHTML = ls.length
      ? ls.map(n => {
        const hasSubs = (n.subs || 0) > 0;
        const why = hasSubs ? (n.summary ? '有字幕和课程重点' : '有字幕（还没有课程重点）') : '还没有字幕，先生成字幕';
        return `<label class="ds-item${hasSubs ? '' : ' off'}"><input type="checkbox" data-p="${esc(n.path)}" data-path="${esc(n.path)}" ${hasSubs && (chosen.has(n.path) || !add) ? 'checked' : ''} ${hasSubs ? '' : 'disabled'}><span class="ds-name">${esc(n.name)}</span><small class="muted">${why}</small></label>`;
      }).join('')
      : '<div class="muted">这个文件夹里没有可用的课</div>';
    if (!add) ls.forEach(n => { if ((n.subs || 0) > 0) chosen.add(n.path); });
    count();
  };
  const count = () => {
    const n = $$('#dsList input:checked').length;
    $('#dsCount')!.textContent = `已选 ${n} 节`;
    const dsCost = $('#dsCost');
    if (dsCost) dsCost.textContent = n ? `大约会调用 AI ${n + 3} 次（每节课 1 次 + 合并 + 写画像）。` : '';
  };
  dsFolder.onchange = () => { chosen.clear(); drawList(); };
  $('#dsList')!.onchange = e => {
    const p = (e.target as HTMLElement).dataset.p;
    if (p) { if ((e.target as HTMLInputElement).checked) chosen.add(p); else chosen.delete(p); count(); }
  };
  $('#dsAll')!.onclick = () => { $$<HTMLInputElement>('#dsList input').forEach(b => { if (!b.disabled) { b.checked = true; chosen.add(b.dataset.p!); } }); count(); };
  $('#dsNone')!.onclick = () => { $$<HTMLInputElement>('#dsList input').forEach(b => { b.checked = false; chosen.delete(b.dataset.p!); }); count(); };
  drawList();
  $('#dsOk')!.textContent = add ? '加进去并继续蒸馏' : '开始蒸馏';
  $('#dsOk')!.onclick = e => {
    if (!add && !$<HTMLInputElement>('#dsName')!.value.trim()) { e.preventDefault(); toast('请填老师名字', { error: true }); return; }
    if (!$$('#dsList input:checked').length) { e.preventDefault(); toast('至少选一节课', { error: true }); }
  };
  dlg.returnValue = '';
  dlg.showModal();
  dlg.onclose = async () => {
    if (dlg.returnValue !== 'ok') return;
    const paths = $$('#dsList input:checked').map(b => b.dataset.p!);
    try {
      const r = await api(add ? 'distill_add' : 'distill_create', add ? { id: add.id, paths } : { name: $<HTMLInputElement>('#dsName')!.value.trim(), paths });
      const mid = add ? add.id : r.mentor.id;
      await refreshMentorList();
      await openMentor(mid);
      await startDistill(mid);
    } catch (err) { fail(err); }
  };
}

async function startDistill(mid: string): Promise<void> {
  try {
    let r = await api('distill_start', { id: mid });
    if (r.conflict) {
      const ok = await showConfirm(
        `这几份文件在上次蒸馏之后，在 Obsidian 里改过：\n\n${r.conflict.join('\n')}\n\n继续蒸馏会覆盖它们（覆盖前备份）。继续吗？`,
        { title: 'Obsidian 文件被修改过', okText: '继续蒸馏' }
      );
      if (!ok) return;
      r = await api('distill_start', { id: mid, force: true });
    }
    M.distill[mid] = { job: r.job, progress: 0, message: '准备…' };
    renderMentorHead();
    renderMentorMsgs();
    toast('开始蒸馏：在后台做，可以切到「课程」照常看课', { ms: 6000 });
    pollDistill();
  } catch (e) { fail(e); }
}

function renderDistillBar(): void {
  const d = M.cur && M.distill[M.cur.mentor.id];
  $('#mentorDistill')!.hidden = !d;
  if (!d) return;
  $('#mdMsg')!.textContent = `蒸馏中 ${Math.round((d.progress || 0) * 100)}%：${d.message || ''}`;
  $('#mdBar')!.style.width = Math.round((d.progress || 0) * 100) + '%';
}

async function pollDistill(): Promise<void> {
  if (M.polling) return;
  M.polling = true;
  try {
    while (Object.keys(M.distill).length) {
      for (const [mid, d] of Object.entries<any>(M.distill)) {
        let job: any;
        try { job = (await api('job', { id: d.job, since: 1e9 })).job; } catch (e: any) { job = { status: 'error', error: e.message || String(e) }; }
        if (!job) job = { status: 'error', error: '后台任务不见了' };
        d.progress = job.progress;
        d.message = job.message;
        $$(`.mt-teacher[data-mid="${cssEsc(mid)}"] .mt-tag`).forEach(el => { el.textContent = `蒸馏中 ${Math.round((d.progress || 0) * 100)}%`; });
        if (job.status === 'running') continue;
        delete M.distill[mid];
        const name = (M.list.find((x: any) => x.id === mid) || {}).name || '';
        if (job.status === 'done') {
          const r = job.result;
          toast(`「${name}」蒸馏好了：${r.lessons} 节课、${r.points} 条观点`, {
            ms: 15000,
            action: { label: '打开文件夹', run: () => api('reveal', { target: r.files[0] }) },
          });
        } else if (job.status === 'cancelled') {
          toast(`「${name}」的蒸馏停下了`, { ms: 8000 });
        } else {
          toast(`「${name}」蒸馏没做完：${job.error}`, { error: true, ms: 15000 });
        }
        await refreshMentorList();
        if (M.cur && M.cur.mentor.id === mid && !roundOn()) {
          const cid = M.chat && M.chat.id;
          M.cur = null;
          await openMentor(mid, cid);
        }
      }
      renderDistillBar();
      await new Promise(r => setTimeout(r, hasRecentPush(3000) ? 2500 : 1000));
    }
  } finally {
    M.polling = false;
    renderDistillBar();
  }
}

export function bindMentor(b: MentorBridge): void {
  bridge = b;
  $('#libTabs')!.onclick = e => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('.lib-tab');
    if (btn) switchView(btn.dataset.view!);
  };
  $('#mentorSend')!.onclick = () => mentorAsk();
  $('#mentorInput')!.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); mentorAsk(); }
  });
  $('#mentorNew')!.onclick = () => {
    if (M.cur) { M.chat = null; renderMentorHead(); renderMentorMsgs(); renderMentorList(); $('#mentorInput')!.focus(); }
  };
  $('#mentorTts')!.onclick = () => $('#btnTts')?.click();
  $('#mdStop')!.onclick = () => { const d = M.cur && M.distill[M.cur.mentor.id]; if (d) api('cancel', { id: d.job }).catch(() => {}); };

  $('#mentorMsgs')!.addEventListener('click', async e => {
    const target = e.target as HTMLElement;
    const c = target.closest<HTMLElement>('a.cite');
    if (c) {
      if (!c.classList.contains('bad') && c.dataset.sid) mentorJump(c.dataset.mid || (M.cur && M.cur.mentor.id), c.dataset.sid, c.dataset.t!);
      return;
    }
    if (roundOn()) return;
    const eg = target.closest<HTMLElement>('[data-eg]');
    if (eg) { mentorAsk(eg.dataset.eg); return; }
    const sv = target.closest<HTMLElement>('[data-save]');
    if (sv && M.chat) {
      try {
        const r = await api('mentor_save', { id: M.cur.mentor.id, cid: M.chat.id, index: +(sv.dataset.save || 0) });
        M.chat = r.chat;
        renderMentorMsgs();
        renderMentorHead();
        favToast('已收藏到 Obsidian 的「对话精选」', r);
      } catch (err) { fail(err); }
      return;
    }
    if (target.closest('[data-distill-go]')) { startDistill(M.cur.mentor.id); return; }
    if (target.closest('[data-distill-edit]')) { openDistill({ mid: M.cur.mentor.id }); return; }
    const rm = target.closest<HTMLElement>('[data-rm-sid]');
    if (rm) {
      if (!(await showConfirm(`不用 ${rm.dataset.rmSid} 这节课了？它的编号空着，不给别的课用。`, { okText: '去掉', danger: true }))) return;
      try { M.cur.distill = await api('distill_remove_lesson', { id: M.cur.mentor.id, sid: rm.dataset.rmSid }); renderMentorMsgs(); refreshMentorList(); } catch (err) { fail(err); }
      return;
    }
    const cp = target.closest<HTMLElement>('[data-copy]');
    if (cp && M.chat) {
      try { await navigator.clipboard.writeText(M.chat.messages[+(cp.dataset.copy || 0)].content); toast('已复制'); } catch (err) { fail(err); }
    }
  });

  $('#mentorMsgs')!.addEventListener('mouseover', async e => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('a.cite');
    if (!c || c.title || c.classList.contains('bad') || !c.dataset.sid) return;
    const mid = c.dataset.mid || (M.cur && M.cur.mentor.id);
    const ov = M.ov[mid];
    if (!ov) return;
    const a = c.dataset.aid && ov.atoms[c.dataset.aid];
    if (a) { c.title = `${ov.mentor.name} ${c.dataset.aid}（${a.src}）\n${a.text}\n\n点一下跳到视频`; return; }
    const key = mid + '@' + c.dataset.sid + '@' + c.dataset.t;
    if (!M.quotes[key]) {
      try { M.quotes[key] = await api('mentor_quote', { id: mid, sid: c.dataset.sid, t: +(c.dataset.t || 0) }); } catch (_) { return; }
    }
    const q = M.quotes[key];
    c.title = `《${q.title}》\n${q.text || '（这一处没有字幕）'}\n\n点一下跳到视频`;
  });

  $('#mentorAdd')!.onclick = e => {
    e.stopPropagation();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    showCtx(r.left, r.bottom + 4, `<button class="menu-item" data-a="distill">从媒体库的课蒸馏一位新老师…</button>
      <button class="menu-item" data-a="import">导入已经蒸馏好的老师文件夹…</button>
      <div class="menu-sep"></div>
      <button class="menu-item" data-a="round">新建圆桌讨论（几位老师一起讨论）…</button>
      <button class="menu-item" data-a="topic">新建主题蒸馏（比较几位老师）…</button>`, m => {
      $('[data-a=distill]', m)!.onclick = () => { m.hidden = true; openDistill({}); };
      $('[data-a=import]', m)!.onclick = () => { m.hidden = true; importMentor(); };
      $('[data-a=round]', m)!.onclick = () => { m.hidden = true; bridge?.openMulti('round'); };
      $('[data-a=topic]', m)!.onclick = () => { m.hidden = true; bridge?.openMulti('topic'); };
    });
  };

  $('#mentorList')!.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    const c = target.closest<HTMLElement>('.mt-chat[data-cid]');
    if (c) { openMentor(c.dataset.mid!, c.dataset.cid); return; }
    const t = target.closest<HTMLElement>('.mt-teacher');
    if (t) openMentor(t.dataset.mid!);
  });

  $('#mentorList')!.addEventListener('contextmenu', e => {
    const target = e.target as HTMLElement;
    const c = target.closest<HTMLElement>('.mt-chat[data-cid]');
    const t = target.closest<HTMLElement>('.mt-teacher');
    if (!c && !t) return;
    e.preventDefault();
    if (c) {
      showCtx((e as MouseEvent).clientX, (e as MouseEvent).clientY, '<button class="menu-item" data-a="rename">改名…</button><button class="menu-item danger" data-a="del">删除这个对话</button>', m => {
        $('[data-a=rename]', m)!.onclick = async () => {
          m.hidden = true;
          const now = (M.list.find((x: any) => x.id === c.dataset.mid)?.chats.find((x: any) => x.id === c.dataset.cid) || {}).title || '';
          const name = (await showPrompt('对话改名：', now, { title: '对话改名' }) || '').trim();
          if (!name) return;
          try {
            await api('mentor_chat_rename', { id: c.dataset.mid, cid: c.dataset.cid, title: name });
            if (M.chat && M.chat.id === c.dataset.cid) { M.chat.title = name; renderMentorHead(); }
            refreshMentorList();
          } catch (err) { fail(err); }
        };
        $('[data-a=del]', m)!.onclick = async () => {
          m.hidden = true;
          if (!(await showConfirm('删除这个对话？删除后找不回来。', { okText: '删除', danger: true }))) return;
          try {
            await api('mentor_chat_delete', { id: c.dataset.mid, cid: c.dataset.cid });
            if (M.chat && M.chat.id === c.dataset.cid) { M.chat = null; renderMentorHead(); renderMentorMsgs(); }
            refreshMentorList();
          } catch (err) { fail(err); }
        };
      });
      return;
    }
    const me = M.list.find((x: any) => x.id === t!.dataset.mid);
    const name = me ? me.name : '';
    showCtx((e as MouseEvent).clientX, (e as MouseEvent).clientY, `${me?.distilled ? `<button class="menu-item" data-a="up">${me.distill_done ? '更新蒸馏（加课 / 重提取）…' : '继续蒸馏'}</button>` : ''}
      <button class="menu-item" data-a="rescan">重新查找课程视频</button>
      <button class="menu-item" data-a="reveal">打开老师的 Obsidian 文件夹</button>
      <button class="menu-item" data-a="clear">清空和他的全部对话</button>
      <button class="menu-item danger" data-a="remove">从老师工作台移除</button>`, m => {
      const up = $('[data-a=up]', m);
      if (up) up.onclick = () => { m.hidden = true; if (me.distill_done) openDistill({ mid: t!.dataset.mid }); else startDistill(t!.dataset.mid!); };
      $('[data-a=rescan]', m)!.onclick = async () => {
        m.hidden = true;
        try { const r = await api('mentor_refresh', { id: t!.dataset.mid }); if (M.cur && M.cur.mentor.id === t!.dataset.mid) M.cur = r; await refreshMentorList(); renderMentorMsgs(); toast(`找到 ${r.mentor.sources.filter((s: any) => s.found).length}/${r.mentor.sources.length} 节课程视频`); } catch (err) { fail(err); }
      };
      $('[data-a=reveal]', m)!.onclick = () => { m.hidden = true; if (me) api('reveal', { target: me.folder }); };
      $('[data-a=clear]', m)!.onclick = async () => {
        m.hidden = true;
        if (!(await showConfirm(`清空和「${name}」的全部对话？`, { okText: '清空', danger: true }))) return;
        try { await api('mentor_chat_delete', { id: t!.dataset.mid, all: true }); if (M.cur && M.cur.mentor.id === t!.dataset.mid) { M.chat = null; renderMentorHead(); renderMentorMsgs(); } refreshMentorList(); } catch (err) { fail(err); }
      };
      $('[data-a=remove]', m)!.onclick = async () => {
        m.hidden = true;
        if (!(await showConfirm(`从老师工作台移除「${name}」？Obsidian 里的数据不会删。`, { okText: '移除', danger: true }))) return;
        try { await api('mentor_remove', { id: t!.dataset.mid }); if (M.cur && M.cur.mentor.id === t!.dataset.mid) { M.cur = null; M.chat = null; } await loadMentors(); } catch (err) { fail(err); }
      };
    });
  });

  let searchTimer: any = null;
  let searchSeq = 0;
  $('#mentorSearch')!.addEventListener('input', e => {
    clearTimeout(searchTimer);
    const seq = ++searchSeq;
    const q = (e.target as HTMLInputElement).value.trim();
    if (!q) { M.searchHits = null; renderMentorList(); return; }
    searchTimer = setTimeout(async () => {
      const hits: Record<string, any[]> = {};
      for (const m of M.list) {
        try { hits[m.id] = (await api('mentor_chats', { id: m.id, q })).chats; } catch (_) { hits[m.id] = []; }
        if (seq !== searchSeq) return;
      }
      if (seq !== searchSeq) return;
      M.searchHits = hits;
      renderMentorList();
    }, 250);
  });

  $('#mentorFav')!.onclick = async () => {
    if (!M.cur) return;
    try {
      const info = await api('mentor_favorites', { id: M.cur.mentor.id });
      if (info.uri) api('reveal', { target: info.uri });
      else if (info.exists) api('reveal', { target: info.file });
      else toast('还没有收藏过。觉得好的回答点它下面的「☆ 收藏」');
    } catch (e) { fail(e); }
  };
  $('#mentorSaveAll')!.onclick = async () => {
    if (!M.cur || !M.chat) return;
    try {
      const r = await api('mentor_save_all', { id: M.cur.mentor.id, cid: M.chat.id });
      M.chat = r.chat; renderMentorMsgs(); renderMentorHead();
      if (r.count) favToast(`收藏了 ${r.count} 条回答到 Obsidian 的「对话精选」`, r);
      else toast('这个对话里的回答都已经收藏过了');
    } catch (e) { fail(e); }
  };
}
