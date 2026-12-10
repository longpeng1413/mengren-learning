import { $, esc } from '../core/dom';
import { logToFile } from '../core/api';

export interface ToastOptions {
  error?: boolean;
  ms?: number;
  action?: { label: string; run: () => void };
}

function topDialogHost(): HTMLElement {
  const dlgs = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
  return dlgs.length ? dlgs[dlgs.length - 1] : document.body;
}

function showTopLayer(el: HTMLElement): void {
  const anyEl = el as any;
  if (typeof anyEl.showPopover === 'function') {
    if (!el.hasAttribute('popover')) el.setAttribute('popover', 'manual');
    try {
      if (el.matches(':popover-open')) anyEl.hidePopover();
      anyEl.showPopover();
      return;
    } catch (_) {
      /* fallback below */
    }
  }
  const hostParent = topDialogHost();
  if (el.parentElement !== hostParent) {
    hostParent.appendChild(el);
    if (hostParent instanceof HTMLDialogElement) {
      hostParent.addEventListener('close', () => {
        if (el.parentElement === hostParent) document.body.appendChild(el);
      }, { once: true });
    }
  }
}

function hideTopLayer(el: HTMLElement): void {
  const anyEl = el as any;
  if (typeof anyEl.hidePopover === 'function') {
    try {
      if (el.matches(':popover-open')) anyEl.hidePopover();
    } catch (_) {
      /* ignore */
    }
  }
}

export function toast(msg: string, opts: ToastOptions = {}): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'toast' + (opts.error ? ' error' : '');
  const span = document.createElement('span');
  span.textContent = msg;
  el.appendChild(span);
  const host = $('#toasts');
  const removeToast = () => {
    el.remove();
    if (host && !host.children.length) hideTopLayer(host);
  };
  if (opts.action) {
    const b = document.createElement('button');
    b.className = 'btn small';
    b.textContent = opts.action.label;
    b.onclick = () => {
      opts.action!.run();
      removeToast();
    };
    el.appendChild(b);
  }
  if (host) {
    host.appendChild(el);
    showTopLayer(host);
  }
  setTimeout(removeToast, opts.ms || (opts.error ? 8000 : 3500));
  return el;
}

export function fail(e: unknown): void {
  const msg = (e as any)?.message || String(e);
  toast(msg, { error: true });
  logToFile('warn', '提示错误：' + esc(msg));
}
