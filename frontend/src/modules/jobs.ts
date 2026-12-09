import { S } from '../core/state';
import { $, $$, esc, sleep } from '../core/dom';
import { api } from '../core/api';
import { hasRecentPush, onEvent } from '../core/events';
import { fail, toast } from '../components/toast';
import { showCtx } from '../components/contextMenu';
import { renderTaskCenter } from '../components/taskCenter';

export const BG_ACTIVE = new Set(['waiting', 'running']);

export interface JobsBridge {
  updateButtons: () => void;
  loadLibrary: () => Promise<any>;
  reloadDoc: () => Promise<any>;
  renderDoc: () => void;
  openPath: (p: string) => Promise<any>;
  doClip: () => Promise<boolean>;
  openTerms: () => void;
  renderSummary?: () => void;
  renderSummaryStale?: () => void;
  renderCues?: () => void;
}

let bridge: JobsBridge | null = null;
let bgTimer: any = null;
const jobPushHooks = new Map<string, {
  onProgress?: (d: any) => void;
  onItems?: (d: any) => void;
  onStatus?: (d: any) => void;
}>();

export function initJobs(b: JobsBridge): void {
  bridge = b;

  onEvent('job.progress', data => {
    if (!data || !data.id) return;
    const rec = S.activeJobs.get(data.id);
    if (rec) {
      rec.progress = data.progress ?? rec.progress;
      rec.message = data.message ?? rec.message;
      renderTaskCenter();
    }
    const h = jobPushHooks.get(data.id);
    h?.onProgress?.(data);
  });

  onEvent('job.items', data => {
    if (!data || !data.id) return;
    const h = jobPushHooks.get(data.id);
    h?.onItems?.(data);
  });

  onEvent('job.status', data => {
    if (!data || !data.id) return;
    const h = jobPushHooks.get(data.id);
    h?.onStatus?.(data);
  });

  onEvent('bgqueue.changed', data => {
    if (!data) return;
    applyBg(data.items || [], data.paused);
  });

  const jobCancel = $('#jobCancel');
  if (jobCancel) {
    jobCancel.onclick = () => {
      const id = S.job || [...S.detached.keys()][0];
      if (id) api('cancel', { id }).catch(() => {});
      S.cancelPipeline = true;
    };
  }

  const bgbar = $('#bgbar');
  if (bgbar) bgbar.onclick = e => { e.stopPropagation(); bgMenu((e as MouseEvent).clientX, (e as MouseEvent).clientY); };
  const bgResume = $('#bgResume');
  if (bgResume) {
    bgResume.onclick = async e => {
      e.stopPropagation();
      try {
        const r = await api('bg_resume', {});
        applyBg(r.items, r.paused);
        pollBg();
      } catch (err) {
        fail(err);
      }
    };
  }
}

export async function runJob(
  id: string,
  label: string,
  { onItems, onDone, onError, onExtra, detachable = false, quiet = false }: {
    onItems?: (items: any[]) => void;
    onDone?: (job: any) => void;
    onError?: (job: any) => void;
    onExtra?: (extra: any) => void;
    detachable?: boolean;
    quiet?: boolean;
  } = {}
): Promise<boolean> {
  const path = S.path;
  const title = (S.doc && S.doc.title) || '';
  S.job = id;
  S.jobInfo = { id, path, title, label, detachable };
  S.activeJobs.set(id, { id, path, title, label, progress: 0, message: label, status: 'running' });
  bridge?.updateButtons();
  renderTaskCenter();

  const bar = $('#jobbar')!;
  bar.hidden = false;
  $('#jobText')!.textContent = label;
  $('#jobFill')!.style.width = '0%';

  const away = () => S.path !== path;
  let since = 0;
  let ok = false;
  let last: any = null;
  let wakeup: (() => void) | null = null;
  const triggerWake = () => { if (wakeup) { const fn = wakeup; wakeup = null; fn(); } };

  jobPushHooks.set(id, {
    onProgress: d => {
      if (S.job === id || (!S.job && [...S.detached.keys()][0] === id)) {
        const pct = Math.round((d.progress || 0) * 100);
        $('#jobFill')!.style.width = pct + '%';
        $('#jobText')!.textContent = (away() ? `《${title}》` : '') + (d.message || label) + (d.progress > 0 && d.progress < 1 ? `　${pct}%` : '');
      }
    },
    onItems: () => triggerWake(),
    onStatus: () => triggerWake(),
  });

  try {
    for (;;) {
      const { job } = await api('job', { id, since });
      since = job.total;
      last = job;
      const rec = S.activeJobs.get(id);
      if (rec) {
        rec.progress = job.progress;
        rec.message = job.message;
        rec.status = job.status;
      }
      if (!away() && !S.job && S.detached.has(id)) {
        S.detached.delete(id);
        S.job = id;
        S.jobInfo = { id, path, title, label, detachable };
        bridge?.updateButtons();
      }
      if (job.items.length && onItems && !away()) onItems(job.items);
      if (job.extra && onExtra && !away()) onExtra(job.extra);
      if (S.job === id || (!S.job && [...S.detached.keys()][0] === id)) {
        $('#jobFill')!.style.width = Math.round(job.progress * 100) + '%';
        $('#jobText')!.textContent = (away() ? `《${title}》` : '') + (job.message || label)
          + (job.progress > 0 && job.progress < 1 ? `　${Math.round(job.progress * 100)}%` : '');
      }
      renderTaskCenter();
      if (job.status === 'done') {
        ok = true;
        if (onDone && !away()) onDone(job);
        break;
      }
      if (job.status === 'error') {
        if (!away()) onError ? onError(job) : fail(new Error(job.error));
        break;
      }
      if (job.status === 'cancelled') {
        if (!away()) {
          toast('已取消');
          if (onError) onError(job);
        }
        break;
      }
      // 有实时推送时拉长兜底轮询，无推送或测试 mock 时保持快速响应
      const waitMs = hasRecentPush(3000) ? 2500 : 500;
      await new Promise<void>(r => {
        wakeup = r;
        setTimeout(() => { if (wakeup === r) { wakeup = null; r(); } }, waitMs);
      });
    }
  } catch (e) {
    fail(e);
  } finally {
    jobPushHooks.delete(id);
    S.activeJobs.delete(id);
    if (S.job === id) S.job = null;
    S.detached.delete(id);
    if (!S.job && !S.detached.size) bar.hidden = true;
    bridge?.updateButtons();
    renderTaskCenter();
  }

  if (detachable && away()) {
    if (!quiet && last) {
      const name = label.replace(/[…\s]+$/, '').replace(/中$/, '');
      const t = last.result && last.result.task;
      if (last.status === 'cancelled') toast(`《${title}》：「${name}」已停止。已经做完的部分保存好了`);
      else if (last.status !== 'done' || (t && !t.success)) toast(`《${title}》：「${name}」没有完成：${(t && t.message) || last.error || ''}`, { error: true, ms: 12000 });
      else toast(`《${title}》：「${name}」在后台做完了，打开这节课就能看到`, { ms: 8000 });
      bridge?.loadLibrary();
    }
    return false;
  }
  return ok;
}

export const SOFT_STEPS = new Set(['review']);
export const stageOf = (task: any, name: string) => ((task && task.stages) || []).find((s: any) => s.name === name) || {};

export async function runSteps(
  steps: string[],
  label: string,
  { opts = {}, redo, onItems, onStart }: { opts?: Record<string, any>; redo?: string[]; onItems?: (items: any[]) => void; onStart?: (jobId: string) => void } = {}
): Promise<{ task: any; status: string; error: string }> {
  await (window as any).flushSave();
  const path = S.path;
  const r = await api('steps', { path, steps, ...(redo ? { redo } : {}), ...opts });
  if (onStart) onStart(r.job);
  const res = { task: null as any, status: 'error', error: '' };
  await runJob(r.job, label, {
    onItems,
    detachable: true,
    onDone: job => { res.task = job.result.task; res.status = 'done'; },
    onError: job => { res.status = job.status; res.error = job.error || ''; },
  });
  if (S.path !== path) {
    res.status = 'detached';
    return res;
  }
  await bridge?.reloadDoc();
  return res;
}

export const bgOf = (path: string) => S.bg.find(x => BG_ACTIVE.has(x.status) && (x.path || '').toLowerCase() === (path || '').toLowerCase());
export const bgPct = (x: any) => Math.round((x.progress || 0) * 100);

export function bgTag(it: any): string {
  const b = bgOf(it.path);
  if (!b) return '';
  return b.status === 'running'
    ? `<span class="tag bg" data-bg-pct title="${esc(b.message || '')}">整理中 ${bgPct(b)}%</span>`
    : '<span class="tag bg" title="排队中，前面的整理完就轮到它">排队中</span>';
}

export async function bgAdd(body: Record<string, any>, want?: { clip?: boolean; terms?: boolean }): Promise<any> {
  const r = await api('bg_add', body);
  if (want) S.bgWant[r.item.id] = want;
  applyBg(r.items, r.paused);
  if (r.paused) {
    toast('已加入后台整理队列（当前队列已暂停，点上方「继续整理」开始）', { ms: 5000 });
  } else {
    pollBg();
  }
  return r.item;
}

export function pollBg(): void {
  clearTimeout(bgTimer);
  if (S.bgPaused && !S.bg.some(x => x.status === 'running')) return;
  const delay = hasRecentPush(3500) ? 4000 : 1500;
  bgTimer = setTimeout(async () => {
    try {
      const r = await api('bg_list');
      applyBg(r.items, r.paused);
    } catch (_) {
      /* 下次再看 */
    }
    if (S.bg.some(x => BG_ACTIVE.has(x.status)) && (!S.bgPaused || S.bg.some(x => x.status === 'running'))) {
      pollBg();
    }
  }, delay);
}

export function applyBg(items: any[], paused?: boolean): void {
  if (typeof paused === 'boolean') S.bgPaused = paused;
  const was = new Map(S.bg.map(x => [x.id, x.status]));
  const shape = (list: any[]) => list.filter(x => BG_ACTIVE.has(x.status)).map(x => x.id + x.status).join();
  const before = shape(S.bg);
  S.bg = items || [];
  if (shape(S.bg) !== before) {
    bridge?.loadLibrary ? void 0 : void 0;
    (window as any).renderLibrary?.();
  } else {
    S.bg.filter(x => x.status === 'running').forEach(x => {
      const el = $$('#libBody .lib-item').find(e => (e.dataset.open || '').toLowerCase() === (x.path || '').toLowerCase());
      const tag = el && $('[data-bg-pct]', el);
      if (tag) tag.textContent = `整理中 ${bgPct(x)}%`;
    });
  }
  renderBgBar();
  renderTaskCenter();

  const ended = S.bg.filter(x => BG_ACTIVE.has(was.get(x.id)) && !BG_ACTIVE.has(x.status));
  const stopped = ended.filter(x => x.status === 'cancelled');
  if (stopped.length > 1) {
    stopped.forEach(b => delete S.bgWant[b.id]);
    if (!ended.some(x => x.batch_stopped)) toast(`后台整理停下了 ${stopped.length} 节。已经做完的步骤都保存好了`);
    bridge?.loadLibrary();
    ended.filter(x => x.status !== 'cancelled').forEach(bgFinished);
  } else {
    ended.forEach(bgFinished);
  }
}

export function renderBgBar(): void {
  const act = S.bg.filter(x => BG_ACTIVE.has(x.status));
  const bar = $('#bgbar')!;
  bar.hidden = !act.length;
  if (!act.length) return;
  const run = act.find(x => x.status === 'running');
  const wait = act.filter(x => x.status === 'waiting').length;
  $('#bgFill')!.style.width = (run ? bgPct(run) : 0) + '%';
  const resumeBtn = $<HTMLButtonElement>('#bgResume');
  if (S.bgPaused && !run) {
    $('#bgText')!.textContent = `已暂停后台整理（待整理 ${act.length} 节）`;
    if (resumeBtn) resumeBtn.hidden = false;
  } else if (S.bgPaused && run) {
    $('#bgText')!.textContent = `暂停中（等待《${run.title}》完成当前步 ${bgPct(run)}%` + (wait ? `，还排着 ${wait} 节` : '') + '）';
    if (resumeBtn) resumeBtn.hidden = false;
  } else {
    $('#bgText')!.textContent = (run ? `后台整理《${run.title}》${bgPct(run)}%　${run.message || ''}` : '后台整理：马上开始…')
      + (wait ? `　（还排着 ${wait} 节）` : '');
    if (resumeBtn) resumeBtn.hidden = true;
  }
}

export function bgMenu(x: number, y: number): void {
  const st: Record<string, string> = { waiting: '排队中', running: '正在整理', done: '整理完了', failed: '没有完成', cancelled: '已停止' };
  const act = S.bg.filter(b => BG_ACTIVE.has(b.status));
  const SHOW = 10;
  const rows = [...act.slice(0, SHOW), ...S.bg.filter(b => !BG_ACTIVE.has(b.status)).reverse().slice(0, 5)];
  const ctrl = act.length ? (S.bgPaused
    ? '<button class="menu-item" data-bg-resume>继续整理（恢复后台队列）</button>'
    : '<button class="menu-item" data-bg-pause>暂停后台整理</button>') : '';

  showCtx(
    x,
    y,
    ctrl + (act.length > SHOW ? `<div class="menu-label">还排着 ${act.length} 节，下面是最前面的 ${SHOW} 节</div>
      <button class="menu-item danger" data-bg-all>全部停下（正在整理的做完手上这一步就停，已经做完的保留）</button>` : '')
    + rows.map(b => `<div class="menu-label">《${esc(b.title)}》${st[b.status] || b.status}${b.status === 'running' ? ` ${bgPct(b)}%` : ''}${b.error ? '：' + esc(b.error) : ''}</div>
      <button class="menu-item" data-bg-open="${esc(b.path)}">打开这节课</button>
      ${BG_ACTIVE.has(b.status) ? `<button class="menu-item danger" data-bg-stop="${esc(b.id)}">${b.status === 'running' ? '停下（做完手上这一步就停，已经做完的保留）' : '不整理了（从队列里去掉）'}</button>` : ''}`).join('')
    + (rows.some(b => !BG_ACTIVE.has(b.status)) ? '<button class="menu-item" data-bg-clear>清掉已经结束的记录</button>' : ''),
    m => {
      const rsm = $('[data-bg-resume]', m);
      if (rsm) rsm.onclick = async () => { m.hidden = true; try { const r = await api('bg_resume', {}); applyBg(r.items, r.paused); pollBg(); } catch (e) { fail(e); } };
      const pse = $('[data-bg-pause]', m);
      if (pse) pse.onclick = async () => { m.hidden = true; try { const r = await api('bg_pause', {}); applyBg(r.items, r.paused); } catch (e) { fail(e); } };
      $$('[data-bg-open]', m).forEach(el => (el as HTMLElement).onclick = () => { m.hidden = true; bridge?.openPath(el.dataset.bgOpen!); });
      $$('[data-bg-stop]', m).forEach(el => (el as HTMLElement).onclick = async () => { m.hidden = true; try { const r = await api('bg_cancel', { id: el.dataset.bgStop }); applyBg(r.items, r.paused); } catch (e) { fail(e); } });
      const all = $('[data-bg-all]', m);
      if (all) all.onclick = async () => { m.hidden = true; try { const r = await api('bg_cancel', {}); applyBg(r.items, r.paused); } catch (e) { fail(e); } };
      const c = $('[data-bg-clear]', m);
      if (c) c.onclick = async () => { m.hidden = true; try { const r = await api('bg_clear'); applyBg(r.items, r.paused); } catch (e) { fail(e); } };
    }
  );
}

async function bgFinished(b: any): Promise<void> {
  const want = S.bgWant[b.id] || {};
  delete S.bgWant[b.id];
  const open = S.path && S.path.toLowerCase() === (b.path || '').toLowerCase();
  if (open && !S.job) {
    try {
      await bridge?.reloadDoc();
      bridge?.renderDoc();
    } catch (e) {
      fail(e);
    }
  }
  bridge?.loadLibrary();
  const t = b.task || {};
  if (b.status === 'done') {
    if (want.clip) {
      if (open && !S.job) {
        await bridge?.doClip();
      } else {
        toast(`《${b.title}》后台整理完了，打开再点「剪藏」就行`, {
          ms: 8000,
          action: { label: '打开', run: () => bridge?.openPath(b.path) },
        });
      }
    }
    if (want.terms && open && !S.job && S.doc?.terms_pending && (S.doc.terms_pending.terms.length || S.doc.terms_pending.errors.length)) {
      bridge?.openTerms();
    }
    if (!want.clip) {
      toast(`《${b.title}》后台整理完了`, {
        ms: 6000,
        action: open ? undefined : { label: '打开', run: () => bridge?.openPath(b.path) },
      });
    }
  } else if (b.status === 'failed') {
    toast(`《${b.title}》后台整理没做完：${b.error || (t && t.message) || ''}。已经做完的步骤保存好了`, { error: true, ms: 12000 });
  } else if (b.status === 'cancelled' && !b.batch_stopped) {
    toast(`《${b.title}》后台整理停下了。已经做完的步骤都保存好了`);
  }
}
