import { $, safeSetHtml } from '../core/dom';

function mountMenuTopLayer(m: HTMLElement): void {
  const anyEl = m as any;
  if (typeof anyEl.showPopover === 'function') {
    if (!m.hasAttribute('popover')) m.setAttribute('popover', 'manual');
    try {
      if (m.matches(':popover-open')) anyEl.hidePopover();
      anyEl.showPopover();
      return;
    } catch (_) {
      /* fallback below */
    }
  }
  const dlgs = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
  const target = dlgs.length ? dlgs[dlgs.length - 1] : document.body;
  if (m.parentElement !== target) {
    target.appendChild(m);
    if (target instanceof HTMLDialogElement) {
      target.addEventListener('close', () => {
        if (m.parentElement === target) {
          hideCtx();
          document.body.appendChild(m);
        }
      }, { once: true });
    }
  }
}

export function hideCtx(): void {
  const m = $('#ctxMenu');
  if (!m) return;
  m.hidden = true;
  const anyEl = m as any;
  if (typeof anyEl.hidePopover === 'function') {
    try {
      if (m.matches(':popover-open')) anyEl.hidePopover();
    } catch (_) {
      /* ignore */
    }
  }
}

export function showCtx(x: number, y: number, html: string, bindings?: (menu: HTMLElement) => void): void {
  const m = $('#ctxMenu');
  if (!m) return;
  safeSetHtml(m, html);
  m.hidden = false;
  mountMenuTopLayer(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(4, Math.min(x, window.innerWidth - r.width - 8)) + 'px';
  m.style.top = Math.max(4, Math.min(y, window.innerHeight - r.height - 8)) + 'px';
  if (bindings) bindings(m);
}
