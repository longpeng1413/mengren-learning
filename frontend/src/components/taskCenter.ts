import { S } from '../core/state';
import { $, esc } from '../core/dom';
import { api } from '../core/api';
import { fail, toast } from './toast';

export interface TaskCenterDeps {
  applyBg: (items: any[], paused: boolean) => void;
  openPath: (path: string) => void;
  pollBg: () => void;
}

let deps: TaskCenterDeps | null = null;
let drawerEl: HTMLElement | null = null;

function ensureDrawer(): HTMLElement {
  if (drawerEl) return drawerEl;
  const d = document.createElement('aside');
  d.id = 'taskDrawer';
  d.className = 'task-drawer';
  d.hidden = true;
  d.innerHTML = `
    <div class="td-head">
      <b>任务中心</b>
      <span class="grow"></span>
      <button type="button" class="btn small" id="tdPauseResume" hidden></button>
      <button type="button" class="btn small" id="tdClear" hidden>清空已结束</button>
      <button type="button" class="btn icon-only small" id="tdClose" title="关闭">✕</button>
    </div>
    <div class="td-body" id="tdBody"></div>
  `;
  document.body.appendChild(d);
  drawerEl = d;

  $('#tdClose', d)!.onclick = () => closeTaskCenter();
  $('#tdPauseResume', d)!.onclick = async () => {
    try {
      const r = await api(S.bgPaused ? 'bg_resume' : 'bg_pause', {});
      deps?.applyBg(r.items, r.paused);
      if (!r.paused) deps?.pollBg();
      toast(r.paused ? '已暂停后台整理队列' : '已继续后台整理队列');
    } catch (e) {
      fail(e);
    }
  };
  $('#tdClear', d)!.onclick = async () => {
    try {
      const r = await api('bg_clear', {});
      deps?.applyBg(r.items, r.paused);
    } catch (e) {
      fail(e);
    }
  };
  return d;
}

export function initTaskCenter(d: TaskCenterDeps): void {
  deps = d;
  const btn = $('#btnTaskCenter');
  if (btn) {
    btn.onclick = () => toggleTaskCenter();
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && drawerEl && !drawerEl.hidden && !document.querySelector('dialog[open]')) {
      closeTaskCenter();
    }
  });
  document.addEventListener('pointerdown', e => {
    if (!drawerEl || drawerEl.hidden) return;
    const t = e.target as Node | null;
    if (t && (drawerEl.contains(t) || $('#btnTaskCenter')?.contains(t))) return;
    closeTaskCenter();
  });
  renderTaskCenter();
}

export function openTaskCenter(): void {
  const d = ensureDrawer();
  d.hidden = false;
  renderTaskCenter();
}

export function closeTaskCenter(): void {
  if (drawerEl) drawerEl.hidden = true;
}

export function toggleTaskCenter(): void {
  const d = ensureDrawer();
  if (d.hidden) openTaskCenter();
  else closeTaskCenter();
}

export function renderTaskCenter(): void {
  const bgActive = S.bg.filter(x => x.status === 'waiting' || x.status === 'running');
  const activeJobs = [...S.activeJobs.values()];
  const liveCount = activeJobs.length + bgActive.length;
  const badge = $('#taskCenterBadge');
  const topBtn = $('#btnTaskCenter');
  if (badge) {
    badge.textContent = liveCount ? String(liveCount) : '';
    badge.hidden = !liveCount;
  }
  if (topBtn) {
    topBtn.classList.toggle('has-active', liveCount > 0);
  }

  if (!drawerEl || drawerEl.hidden) return;
  const body = $('#tdBody', drawerEl)!;
  const pauseBtn = $<HTMLButtonElement>('#tdPauseResume', drawerEl)!;
  const clearBtn = $<HTMLButtonElement>('#tdClear', drawerEl)!;

  pauseBtn.hidden = !bgActive.length;
  pauseBtn.textContent = S.bgPaused ? '继续队列' : '暂停队列';
  pauseBtn.className = 'btn small ' + (S.bgPaused ? 'primary' : '');
  clearBtn.hidden = !S.bg.some(x => x.status !== 'waiting' && x.status !== 'running');

  const blocks: string[] = [];

  // 1. 前台/切走任务
  if (activeJobs.length) {
    blocks.push('<div class="td-sec-title">当前即时任务</div>');
    for (const j of activeJobs) {
      const pct = Math.round((j.progress || 0) * 100);
      blocks.push(`
        <div class="td-card">
          <div class="td-row">
            <b>${esc(j.title ? `《${j.title}》` : '')}${esc(j.label || j.kind || '任务')}</b>
            <span class="td-pct">${pct}%</span>
          </div>
          <div class="td-msg">${esc(j.message || '处理中…')}</div>
          <div class="td-prog"><i style="width:${pct}%"></i></div>
          <div class="td-actions">
            ${j.path ? `<button type="button" class="btn small" data-td-open="${esc(j.path)}">打开</button>` : ''}
            <button type="button" class="btn small danger" data-td-cancel-job="${esc(j.id)}">取消</button>
          </div>
        </div>
      `);
    }
  }

  // 2. 后台整理队列
  if (S.bg.length) {
    blocks.push(`<div class="td-sec-title">后台整理队列${S.bgPaused ? '（已暂停）' : ''}</div>`);
    const statusLabel: Record<string, string> = {
      waiting: '排队中',
      running: '整理中',
      done: '已完成',
      failed: '失败',
      cancelled: '已停止',
    };
    for (const b of S.bg) {
      const pct = Math.round((b.progress || 0) * 100);
      const isActive = b.status === 'waiting' || b.status === 'running';
      blocks.push(`
        <div class="td-card ${esc(b.status)}">
          <div class="td-row">
            <b>《${esc(b.title)}》</b>
            <span class="tag ${b.status === 'done' ? 'ok' : b.status === 'failed' ? 'warn' : b.status === 'running' ? 'acc' : ''}">${statusLabel[b.status] || esc(b.status)}${b.status === 'running' ? ` ${pct}%` : ''}</span>
          </div>
          ${b.message ? `<div class="td-msg">${esc(b.message)}</div>` : ''}
          ${b.error ? `<div class="td-err">${esc(b.error)}</div>` : ''}
          ${b.status === 'running' ? `<div class="td-prog"><i style="width:${pct}%"></i></div>` : ''}
          <div class="td-actions">
            <button type="button" class="btn small" data-td-open="${esc(b.path)}">打开</button>
            ${isActive ? `<button type="button" class="btn small danger" data-td-stop="${esc(b.id)}">${b.status === 'running' ? '停止' : '移除'}</button>` : ''}
          </div>
        </div>
      `);
    }
  }

  if (!blocks.length) {
    body.innerHTML = '<div class="td-empty">当前没有正在运行或排队的任务。</div>';
    return;
  }

  body.innerHTML = blocks.join('');
  body.querySelectorAll<HTMLButtonElement>('[data-td-cancel-job]').forEach(btn => {
    btn.onclick = async () => {
      try {
        S.cancelPipeline = true;
        await api('cancel', { id: btn.dataset.tdCancelJob });
      } catch (e) {
        fail(e);
      }
    };
  });
  body.querySelectorAll<HTMLButtonElement>('[data-td-open]').forEach(btn => {
    btn.onclick = () => {
      if (btn.dataset.tdOpen) deps?.openPath(btn.dataset.tdOpen);
    };
  });
  body.querySelectorAll<HTMLButtonElement>('[data-td-stop]').forEach(btn => {
    btn.onclick = async () => {
      try {
        const r = await api('bg_cancel', { id: btn.dataset.tdStop });
        deps?.applyBg(r.items, r.paused);
      } catch (e) {
        fail(e);
      }
    };
  });
}
