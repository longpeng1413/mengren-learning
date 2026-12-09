import { marked } from 'marked';
import { esc, parseTs, sanitizeHtml } from './dom';

export interface MdOptions {
  lines?: boolean;
  figureTimes?: boolean;
}

/**
 * 渲染通用 Markdown（课程重点、AI 回答等），内含行内代码/代码块隔离、
 * 时间戳跳转链接、原书图示与画面插图语法，并经过 DOMPurify 净化。
 */
export function md(src: unknown, opts: MdOptions = {}): string {
  const blocks: string[] = [];
  let text = String(src || '').replace(/```[\w-]*\n?([\s\S]*?)```/g, (all, c) => {
    blocks.push(c);
    return `\u0000MRB${blocks.length - 1}\u0000` + '\n'.repeat((all.match(/\n/g) || []).length);
  });

  const L = (a: number, b?: number) => (opts.lines ? ` data-l="${a}-${b ?? a}"` : '');

  const inline = (t: string): string => {
    const codes: string[] = [];
    let s = esc(t).replace(/`([^`]+)`/g, (_, c) => {
      codes.push(c);
      return `\u0000MRC${codes.length - 1}\u0000`;
    });
    s = s
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
      .replace(/\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?/g, (m, ts) => {
        const sec = parseTs(ts);
        return sec == null ? m : `<a class="tslink" data-t="${sec}">[${ts}]</a>`;
      });
    return s.replace(/\u0000MRC(\d+)\u0000/g, (m, k) => {
      const idx = +k;
      return idx >= 0 && idx < codes.length ? `<code>${codes[idx]}</code>` : m;
    });
  };

  const out: string[] = [];
  let list: { tag: 'ul' | 'ol'; items: { t: string; l: number; lvl: number }[]; start?: number; stack: number[] } | null = null;
  let para: string[] = [];
  let paraL = 0;
  let table: string[][] | null = null;
  let tableL = 0;

  const flushPara = () => {
    if (para.length) {
      out.push(`<p${L(paraL, paraL + para.length - 1)}>` + para.map(inline).join('<br>') + '</p>');
      para = [];
    }
  };
  const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
  const flushTable = () => {
    if (!table) return;
    const [head, ...rows] = table;
    out.push(
      `<table${L(tableL, tableL + table.length)}><thead><tr>`
      + head.map(c => `<th>${inline(c)}</th>`).join('')
      + '</tr></thead><tbody>'
      + rows.map(r => '<tr>' + r.map(c => `<td>${inline(c)}</td>`).join('') + '</tr>').join('')
      + '</tbody></table>'
    );
    table = null;
  };

  const lines = text.split('\n');
  const flushList = () => {
    if (!list) return;
    const startAttr = list.tag === 'ol' && list.start && list.start > 1 ? ` start="${list.start}"` : '';
    out.push(
      `<${list.tag}${startAttr}>`
      + list.items.map(i => `<li${i.lvl ? ` class="lvl lvl-${Math.min(i.lvl, 4)}"` : ''}${L(i.l)}>${inline(i.t)}</li>`).join('')
      + `</${list.tag}>`
    );
    list = null;
  };

  const indentW = (s: string) => s.replace(/\t/g, '    ').length;
  const addItem = (tag: 'ul' | 'ol', t: string, li: number, w: number, start?: number) => {
    if (!list || list.tag !== tag) {
      flushList();
      list = { tag, items: [], start, stack: [] };
    }
    const st = list.stack;
    while (st.length && w < st[st.length - 1]) st.pop();
    if (!st.length || w > st[st.length - 1]) st.push(w);
    list.items.push({ t, l: li, lvl: st.length - 1 });
  };

  const sameListNext = (li: number) => {
    let k = li + 1;
    while (k < lines.length && !lines[k].trim()) k++;
    const nx = lines[k] || '';
    return !!list && (list.tag === 'ol' ? /^\s*\d+[.)]\s+/.test(nx) : /^\s*[-*+]\s+/.test(nx));
  };

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li].trimEnd();
    let m: RegExpMatchArray | null;
    if (table && /^\s*\|/.test(line)) {
      table.push(cells(line));
      continue;
    }
    if (table) flushTable();
    if (/^\s*\|.*\|\s*$/.test(line) && /^\s*\|?\s*:?-{2,}/.test(lines[li + 1] || '')) {
      flushPara();
      flushList();
      table = [cells(line)];
      tableL = li;
      li++;
      continue;
    }
    if ((m = line.trim().match(/^\u0000MRB(\d+)\u0000$/))) {
      const k = +m[1];
      if (k >= 0 && k < blocks.length) {
        flushPara();
        flushList();
        const n = (blocks[k].match(/\n/g) || []).length;
        out.push(`<pre${L(li, li + n + 1)}><code>${esc(blocks[k])}</code></pre>`);
      }
    } else if ((m = line.trim().match(/^!\[\[\s*原书图示\s*第\s*(\d{1,4})\s*页\s*([^@\]]*?)\s*(?:@\s*([\d.\s,，]+))?\s*\]\]$/))) {
      flushPara();
      flushList();
      out.push(
        `<figure class="book-fig"${L(li)} data-pn="${m[1]}" data-reg="${esc((m[3] || '').trim())}"><img alt="" title="点击看大图"><figcaption class="tts-skip">原书图示　第 ${m[1]} 页　${esc(m[2] || '')}</figcaption></figure>`
      );
    } else if ((m = line.trim().match(/^!\[\[\s*画面\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*\]\]$/))) {
      flushPara();
      flushList();
      const t = parseTs(m[1]);
      out.push(
        `<figure class="shot-fig tts-skip"${L(li)} data-ft="${t}"><img alt="" draggable="false" title="点击看大图，拖动调整位置"><figcaption class="tts-skip">${opts.figureTimes ? `<a class="tslink" data-t="${t}">[${m[1]}]</a>` : ''}</figcaption></figure>`
      );
    } else if ((m = line.match(/^(#{1,6})\s+(.*)/))) {
      flushPara();
      flushList();
      const n = Math.min(4, m[1].length);
      out.push(`<h${n}${L(li)}>${inline(m[2])}</h${n}>`);
    } else if ((m = line.match(/^(\s*)[-*+]\s+(.*)/))) {
      flushPara();
      addItem('ul', m[2], li, indentW(m[1]));
    } else if ((m = line.match(/^(\s*)(\d+)[.)]\s+(.*)/))) {
      flushPara();
      addItem('ol', m[3], li, indentW(m[1]), +m[2]);
    } else if ((m = line.match(/^>\s?(.*)/))) {
      flushPara();
      flushList();
      out.push(`<blockquote${L(li)}>${inline(m[1])}</blockquote>`);
    } else if (!line.trim()) {
      flushPara();
      if (!sameListNext(li)) flushList();
    } else {
      flushList();
      if (!para.length) paraL = li;
      para.push(line);
    }
  }

  flushPara();
  flushList();
  flushTable();
  return sanitizeHtml(out.join(''));
}

/**
 * 渲染纯标准 Markdown（如更新日志），走 marked + DOMPurify。
 */
export function renderPlainMarkdown(src: string): string {
  const html = marked.parse(String(src || ''), { async: false, breaks: true, gfm: true }) as string;
  return sanitizeHtml(html);
}

/**
 * 书籍 Markdown：在 md() 基础上将正文中的页码标记（P12 / 第12页 / 12–15页）转为可点击跳页链接，
 * 同样保护 <code> / <pre> / 标签属性内部不被破坏。
 */
export function bookMd(src: unknown): string {
  const linkPages = (s: string) =>
    s
      .replace(/（(?:第\s*\d+|P\s*\d+)[^）]{0,18}）|\((?:第\s*\d+|P\s*\d+)[^)]{0,18}\)/g, all =>
        all.replace(/(\d+)(?:\s*[–\-~—]\s*\d+)?/g, (m, p) => `<a class="pglink" data-p="${p}">${m}</a>`)
      )
      .replace(/(^|[\s（(，、：:])(P\s*(\d+)(?:\s*[–\-~—]\s*P?\d+)?|第\s*(\d+)(?:\s*[–\-~—]\s*\d+)?\s*页)/g, (m, pre, body, p1, p2) => {
        const p = p1 || p2;
        return pre + `<a class="pglink" data-p="${p}">${body}</a>`;
      });

  const html = md(src)
    .replace(/<code>[\s\S]*?<\/code>|<pre[\s\S]*?<\/pre>|<[^>]+>|[^<]+/g, seg =>
      seg.startsWith('<') ? seg : linkPages(seg)
    );
  return sanitizeHtml(html);
}

/**
 * StickyScroll 控制器：用户向上滚动翻阅时停止强制滚到底部；滚回底部 48px 内自动恢复跟随。
 */
export class StickyScroll {
  private box: HTMLElement;
  private sticky = true;
  private onScrollBound: () => void;

  constructor(box: HTMLElement) {
    this.box = box;
    this.onScrollBound = () => {
      const dist = this.box.scrollHeight - this.box.scrollTop - this.box.clientHeight;
      this.sticky = dist <= 48;
    };
    this.box.addEventListener('scroll', this.onScrollBound, { passive: true });
  }

  public isSticky(): boolean {
    return this.sticky;
  }

  public forceBottom(): void {
    this.sticky = true;
    this.box.scrollTop = this.box.scrollHeight;
  }

  public follow(): void {
    if (this.sticky) {
      this.box.scrollTop = this.box.scrollHeight;
    }
  }

  public destroy(): void {
    this.box.removeEventListener('scroll', this.onScrollBound);
  }
}

/**
 * 按顶层块边界拆分的增量流式 Markdown 渲染器（+ requestAnimationFrame 合帧），
 * 避免长对话/流式输出时逐 token 重解析全文导致卡顿。
 */
export class StreamMdRenderer {
  private target: HTMLElement;
  private renderFn: (chunk: string) => string;
  private onAfterRender?: (el: HTMLElement) => void;
  private settledHost: HTMLDivElement;
  private tailHost: HTMLDivElement;
  private settledBlocks: string[] = [];
  private latestText = '';
  private rafId = 0;
  private stickyScroll: StickyScroll | null = null;

  constructor(
    target: HTMLElement,
    options: {
      renderFn?: (chunk: string) => string;
      onAfterRender?: (el: HTMLElement) => void;
      scrollBox?: HTMLElement | null;
    } = {}
  ) {
    this.target = target;
    this.renderFn = options.renderFn || (t => md(t));
    this.onAfterRender = options.onAfterRender;
    this.settledHost = document.createElement('div');
    this.settledHost.className = 'stream-settled';
    this.tailHost = document.createElement('div');
    this.tailHost.className = 'stream-tail';
    this.target.textContent = '';
    this.target.appendChild(this.settledHost);
    this.target.appendChild(this.tailHost);
    if (options.scrollBox) {
      this.stickyScroll = new StickyScroll(options.scrollBox);
    }
  }

  public update(fullText: string): void {
    this.latestText = fullText || '';
    if (!this.rafId) {
      this.rafId = requestAnimationFrame(() => {
        this.rafId = 0;
        this.flush();
      });
    }
  }

  public flush(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    const blocks = splitTopLevelBlocks(this.latestText);
    const settledCount = Math.max(0, blocks.length - 1);

    if (settledCount < this.settledBlocks.length) {
      this.settledBlocks = [];
      this.settledHost.textContent = '';
    }

    for (let i = 0; i < settledCount; i++) {
      if (this.settledBlocks[i] === blocks[i]) continue;
      if (i < this.settledBlocks.length) {
        // 既有块发生变化时整块重设
        this.settledBlocks = [];
        this.settledHost.textContent = '';
        i = -1;
        continue;
      }
      const frag = document.createElement('div');
      frag.innerHTML = this.renderFn(blocks[i]);
      if (this.onAfterRender) this.onAfterRender(frag);
      while (frag.firstChild) {
        this.settledHost.appendChild(frag.firstChild);
      }
      this.settledBlocks.push(blocks[i]);
    }

    const tailText = blocks.length ? blocks[blocks.length - 1] : '';
    this.tailHost.innerHTML = tailText ? this.renderFn(tailText) : '';
    if (this.onAfterRender && tailText) this.onAfterRender(this.tailHost);
    if (this.stickyScroll) this.stickyScroll.follow();
  }

  public destroy(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.stickyScroll?.destroy();
    this.stickyScroll = null;
  }
}

/**
 * 将 Markdown 按顶层块边界拆开（仅在未闭合围栏代码块外按空行切分）。
 */
function splitTopLevelBlocks(text: string): string[] {
  const lines = String(text || '').split('\n');
  const blocks: string[] = [];
  let cur: string[] = [];
  let inFence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      cur.push(line);
      continue;
    }
    if (!inFence && !line.trim() && cur.length) {
      blocks.push(cur.join('\n'));
      cur = [];
      continue;
    }
    cur.push(line);
  }
  if (cur.length) blocks.push(cur.join('\n'));
  return blocks;
}
