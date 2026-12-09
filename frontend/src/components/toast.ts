import { $, esc } from '../core/dom';
import { logToFile } from '../core/api';

export interface ToastOptions {
  error?: boolean;
  ms?: number;
  action?: { label: string; run: () => void };
}

export function toast(msg: string, opts: ToastOptions = {}): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'toast' + (opts.error ? ' error' : '');
  const span = document.createElement('span');
  span.textContent = msg;
  el.appendChild(span);
  if (opts.action) {
    const b = document.createElement('button');
    b.className = 'btn small';
    b.textContent = opts.action.label;
    b.onclick = () => {
      opts.action!.run();
      el.remove();
    };
    el.appendChild(b);
  }
  const host = $('#toasts');
  if (host) host.appendChild(el);
  setTimeout(() => el.remove(), opts.ms || (opts.error ? 8000 : 3500));
  return el;
}

export function fail(e: unknown): void {
  const msg = (e as any)?.message || String(e);
  toast(msg, { error: true });
  logToFile('warn', '提示错误：' + esc(msg));
}
