import { $, safeSetHtml } from '../core/dom';

export function showCtx(x: number, y: number, html: string, bindings?: (menu: HTMLElement) => void): void {
  const m = $('#ctxMenu');
  if (!m) return;
  safeSetHtml(m, html);
  m.hidden = false;
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(4, Math.min(x, window.innerWidth - r.width - 8)) + 'px';
  m.style.top = Math.max(4, Math.min(y, window.innerHeight - r.height - 8)) + 'px';
  if (bindings) bindings(m);
}
