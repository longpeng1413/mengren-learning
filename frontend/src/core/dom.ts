import DOMPurify, { type Config as DomPurifyConfig } from 'dompurify';

export const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document): T | null =>
  el.querySelector<T>(s);

export const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document): T[] =>
  [...el.querySelectorAll<T>(s)];

export const sleep = (ms: number): Promise<void> => new Promise(r => setTimeout(r, ms));

export function fmt(sec: number): string {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
}

export function parseTs(str: string): number | null {
  const parts = str.split(':').map(Number);
  if (parts.some(isNaN)) return null;
  return parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1];
}

export const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));

export const cssEsc = (s: unknown): string =>
  (window.CSS && CSS.escape) ? CSS.escape(String(s ?? '')) : String(s ?? '').replace(/["\\]/g, '\\$&');

export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

export const mb = (n: number): string =>
  n >= 1024 ** 3 ? (n / 1024 ** 3).toFixed(1) + ' GB' : (n / 1024 ** 2).toFixed(0) + ' MB';

const PURIFY_CONFIG: DomPurifyConfig = {
  USE_PROFILES: { html: true },
  ADD_TAGS: ['figure', 'figcaption', 'mark', 'details', 'summary', 'kbd', 'output', 'input', 'svg', 'path', 'circle', 'rect', 'line', 'ellipse'],
  ADD_ATTR: [
    'target', 'rel', 'hidden', 'disabled', 'checked', 'selected', 'open', 'tabindex',
    'contenteditable', 'spellcheck', 'draggable', 'start', 'rows', 'min', 'max', 'step', 'type', 'value', 'placeholder', 'title', 'alt', 'src', 'href',
    'viewBox', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
    'data-t', 'data-p', 'data-l', 'data-pn', 'data-reg', 'data-ft', 'data-sk', 'data-key', 'data-i', 'data-ph', 'data-act', 'data-doubt',
    'data-open', 'data-drag', 'data-parent', 'data-fname', 'data-num', 'data-folder', 'data-more', 'data-task', 'data-tid', 'data-ver',
    'data-st', 'data-sf', 'data-se', 'data-ss', 'data-h', 'data-m', 'data-s', 'data-k', 'data-v', 'data-c', 'data-f', 'data-mid', 'data-cid',
    'data-rm-sid', 'data-bg-pct', 'data-bg-open', 'data-bg-stop', 'data-bg-resume', 'data-bg-pause', 'data-bg-all', 'data-bg-clear',
    'data-db-revive', 'data-db-del', 'data-area-value', 'data-area-text', 'data-tool', 'data-menu', 'data-export', 'data-sec',
    'data-cite-jump', 'data-fav-msg', 'data-cite-edit', 'data-del-msg', 'data-round', 'data-topic', 'data-topic-id',
  ],
  FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'style'],
  FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
  ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|file):|data:image\/(?:png|jpe?g|gif|webp|bmp);|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$))/i,
  ALLOW_DATA_ATTR: true,
};

let svgHookInstalled = false;
function ensureSvgDataUriBlocked(): void {
  if (svgHookInstalled) return;
  svgHookInstalled = true;
  DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
    if (!data || !data.attrValue) return;
    const attr = String(data.attrName || '').toLowerCase();
    if (attr !== 'src' && attr !== 'href' && attr !== 'xlink:href') return;
    const norm = String(data.attrValue).replace(/[\u0000-\u0020]+/g, '').toLowerCase();
    if (norm.startsWith('data:') && !/^data:image\/(?:png|jpe?g|gif|webp|bmp);/.test(norm)) {
      data.keepAttr = false;
    }
  });
}

export function sanitizeHtml(html: string): string {
  ensureSvgDataUriBlocked();
  return String(DOMPurify.sanitize(html, PURIFY_CONFIG));
}

export function safeSetHtml(el: Element | null, html: string): void {
  if (!el) return;
  el.innerHTML = sanitizeHtml(html);
}

export function safeAppendHtml(el: Element | null, html: string): void {
  if (!el) return;
  el.insertAdjacentHTML('beforeend', sanitizeHtml(html));
}
