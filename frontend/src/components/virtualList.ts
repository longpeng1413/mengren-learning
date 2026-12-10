import { S } from '../core/state';
import { $, esc, fmt } from '../core/dom';

export interface VirtualListCallbacks {
  doubtOf: (seg: any) => any;
  cueToolsHTML: () => string;
  createShotElement: (shot: any, shotIndex: number) => HTMLElement;
  highlightNodeText?: (el: HTMLElement, text: string, query: string) => void;
}

const VIRTUAL_THRESHOLD = 500;
const OVERSCAN = 16;
const EST_CUE_H = 68;
const EST_SHOT_H = 210;

interface Slot {
  kind: 'cue' | 'shot';
  cueIdx: number;
  shotIdx?: number;
  shot?: any;
}

export class CueVirtualList {
  private box: HTMLElement;
  private cb: VirtualListCallbacks;
  private inner: HTMLDivElement | null = null;
  private topSpacer: HTMLDivElement | null = null;
  private bottomSpacer: HTMLDivElement | null = null;
  private contentHost: HTMLDivElement | null = null;

  private slots: Slot[] = [];
  private heights: number[] = [];
  private offsets: number[] = [];
  private cueSlotIndex = new Map<number, number>();
  private cueDomMap = new Map<number, HTMLElement>();
  private shotPool = new Map<string, HTMLElement>();
  private cueHeightCache = new Map<number, number>();
  private shotHeightCache = new Map<string, number>();
  private lastDocPath = '';
  private mountedRange: [number, number] = [0, -1];
  private isVirtual = false;
  private rafPending = false;
  private programScrollUntil = 0;
  private ro: ResizeObserver | null = null;
  private onScrollBound: () => void;

  constructor(box: HTMLElement, cb: VirtualListCallbacks) {
    this.box = box;
    this.cb = cb;
    this.onScrollBound = () => {
      if (!this.isVirtual || this.rafPending) return;
      if (performance.now() < this.programScrollUntil) return;
      this.rafPending = true;
      requestAnimationFrame(() => {
        this.rafPending = false;
        this.renderWindow();
      });
    };
    this.box.addEventListener('scroll', this.onScrollBound, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(entries => {
        let changed = false;
        let deltaAbove = 0;
        const viewTop = this.box.scrollTop;
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (el.classList.contains('cue-editing-offscreen')) continue;
          const slotIdx = +(el.dataset.vslot ?? -1);
          if (slotIdx < 0 || slotIdx >= this.heights.length) continue;
          const h = Math.max(24, Math.ceil(el.getBoundingClientRect().height));
          const oldH = this.heights[slotIdx];
          if (Math.abs(h - oldH) > 1) {
            if (this.offsets[slotIdx] + oldH <= viewTop + 1) {
              deltaAbove += h - oldH;
            }
            this.heights[slotIdx] = h;
            const slot = this.slots[slotIdx];
            if (slot) {
              if (slot.kind === 'cue') this.cueHeightCache.set(slot.cueIdx, h);
              else if (slot.shot) this.shotHeightCache.set(this.shotKey(slot.shot), h);
            }
            changed = true;
          }
        }
        if (changed && this.isVirtual) {
          this.rebuildOffsets();
          this.updateSpacers();
          if (deltaAbove !== 0) {
            this.programScrollUntil = performance.now() + 80;
            const behavior = this.box.style.scrollBehavior;
            this.box.style.scrollBehavior = 'auto';
            this.box.scrollTop = Math.max(0, this.box.scrollTop + deltaAbove);
            this.box.style.scrollBehavior = behavior;
          }
        }
      });
    }
  }

  public cueEl(i: number): HTMLElement | null {
    const cached = this.cueDomMap.get(i);
    if (cached && cached.isConnected) return cached;
    return this.box.querySelector<HTMLElement>(`.cue[data-i="${i}"]`);
  }

  public findIndex(t: number): number {
    const segs = S.doc ? S.doc.segments || [] : [];
    let lo = 0;
    let hi = segs.length - 1;
    let ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (segs[mid].start <= t + 0.05) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans;
  }

  public renderAll(preserveShots: HTMLElement[] = []): void {
    const segs: any[] = (S.doc && S.doc.segments) || [];
    const curPath = S.path || '';
    const sameDoc = curPath === this.lastDocPath && segs.length > 0;
    this.lastDocPath = curPath;

    this.ro?.disconnect();
    this.cueDomMap.clear();
    this.cueSlotIndex.clear();
    this.mountedRange = [0, -1];

    if (!sameDoc) {
      this.shotPool.clear();
      this.cueHeightCache.clear();
      this.shotHeightCache.clear();
    } else {
      // 仅同课重绘时回收旧截图节点以便复用（避免重新加载闪烁）
      const oldShots = preserveShots.length ? preserveShots : [...this.box.querySelectorAll<HTMLElement>('.sub-shot')];
      for (const el of oldShots) {
        el.remove();
        const key = el.dataset.key;
        if (key && !this.shotPool.has(key)) this.shotPool.set(key, el);
      }
    }

    if (!segs.length) {
      this.isVirtual = false;
      this.slots = [];
      this.heights = [];
      this.offsets = [];
      this.inner = null;
      this.box.innerHTML = '<div class="cues-empty">这个文件还没有字幕。<br>点上方的「生成字幕」或「一键整理」开始。</div>';
      return;
    }

    this.buildSlots(segs);
    this.isVirtual = segs.length > VIRTUAL_THRESHOLD;

    this.box.textContent = '';
    this.inner = document.createElement('div');
    this.inner.className = 'cues-inner';

    if (!this.isVirtual) {
      this.topSpacer = null;
      this.bottomSpacer = null;
      this.contentHost = this.inner;
      this.box.appendChild(this.inner);
      const frag = document.createDocumentFragment();
      for (let s = 0; s < this.slots.length; s++) {
        const el = this.buildSlotNode(s);
        frag.appendChild(el);
      }
      this.inner.appendChild(frag);
    } else {
      this.topSpacer = document.createElement('div');
      this.topSpacer.className = 'v-spacer';
      this.contentHost = document.createElement('div');
      this.contentHost.className = 'v-window';
      this.bottomSpacer = document.createElement('div');
      this.bottomSpacer.className = 'v-spacer';
      this.inner.append(this.topSpacer, this.contentHost, this.bottomSpacer);
      this.box.appendChild(this.inner);
      this.renderWindow(true);
    }
  }

  public refreshShotsOnly(): void {
    const segs: any[] = (S.doc && S.doc.segments) || [];
    if (!segs.length) return;
    if (!this.isVirtual) {
      const inner = this.inner;
      if (!inner) return;
      const oldShots = [...inner.querySelectorAll<HTMLElement>('.sub-shot')];
      for (const el of oldShots) {
        el.remove();
        if (el.dataset.key && !this.shotPool.has(el.dataset.key)) this.shotPool.set(el.dataset.key, el);
      }
      const shots: any[] = (S.doc && S.doc.sub_shots) || [];
      shots
        .map((x, k) => ({ x, k, i: this.findIndex(x.at) }))
        .sort((a, b) => a.i - b.i || a.x.t - b.x.t)
        .forEach(({ x, k, i }) => {
          const el = this.getOrCreateShot(x, k);
          const cue = this.cueEl(i);
          if (cue) {
            let after: Element = cue;
            while (after.nextElementSibling && after.nextElementSibling.classList.contains('sub-shot')) {
              after = after.nextElementSibling;
            }
            after.after(el);
          } else {
            inner.prepend(el);
          }
        });
      return;
    }
    this.buildSlots(segs);
    this.renderWindow(true);
  }

  public ensureRendered(cueIndex: number): HTMLElement | null {
    const existing = this.cueEl(cueIndex);
    if (existing && !existing.classList.contains('cue-editing-offscreen')) return existing;
    if (!this.isVirtual) return existing || null;
    const slotIdx = this.cueSlotIndex.get(cueIndex);
    if (slotIdx == null) return null;
    const targetTop = this.offsets[slotIdx] || 0;
    const viewH = this.box.clientHeight || 600;
    const behavior = this.box.style.scrollBehavior;
    this.box.style.scrollBehavior = 'auto';
    this.programScrollUntil = performance.now() + 120;
    this.renderWindow(true, slotIdx);
    this.box.scrollTop = Math.max(0, targetTop - viewH * 0.35);
    this.box.style.scrollBehavior = behavior;
    return this.cueEl(cueIndex);
  }

  public scrollToCue(cueIndex: number, block: ScrollLogicalPosition = 'center'): HTMLElement | null {
    const el = this.ensureRendered(cueIndex);
    if (el) {
      el.scrollIntoView({ block });
    }
    return el;
  }

  public updateCueHighlights(): void {
    const q = (S.searchQuery || '').trim();
    const highlight = this.cb.highlightNodeText;
    if (!highlight) return;
    for (const [idx, el] of this.cueDomMap.entries()) {
      const seg = S.doc?.segments?.[idx];
      if (!seg) continue;
      const src = el.querySelector<HTMLElement>('.src');
      const tr = el.querySelector<HTMLElement>('.tr');
      if (src && document.activeElement !== src) highlight(src, seg.text || '', q);
      if (tr && document.activeElement !== tr) highlight(tr, seg.tr || '', q);
    }
  }

  private shotKey(x: any): string {
    return `${S.path}|${x.t}|${x.crop ? x.crop.join(',') : ''}|${(window as any).marksKey ? (window as any).marksKey(x.marks) : ''}`;
  }

  private buildSlots(segs: any[]): void {
    this.cueSlotIndex.clear();
    const slots: Slot[] = [];
    const shots: any[] = (S.doc && S.doc.sub_shots) || [];
    const grouped = new Map<number, Array<{ x: any; k: number }>>();
    shots.forEach((x, k) => {
      const idx = this.findIndex(x.at);
      const list = grouped.get(idx) || [];
      list.push({ x, k });
      grouped.set(idx, list);
    });
    for (const list of grouped.values()) {
      list.sort((a, b) => a.x.t - b.x.t);
    }

    const pre = grouped.get(-1) || [];
    for (const s of pre) {
      slots.push({ kind: 'shot', cueIdx: -1, shotIdx: s.k, shot: s.x });
    }
    for (let i = 0; i < segs.length; i++) {
      this.cueSlotIndex.set(i, slots.length);
      slots.push({ kind: 'cue', cueIdx: i });
      const after = grouped.get(i) || [];
      for (const s of after) {
        slots.push({ kind: 'shot', cueIdx: i, shotIdx: s.k, shot: s.x });
      }
    }

    this.slots = slots;
    this.heights = slots.map(s => {
      if (s.kind === 'shot') return this.shotHeightCache.get(this.shotKey(s.shot)) ?? EST_SHOT_H;
      const cached = this.cueHeightCache.get(s.cueIdx);
      if (cached !== undefined) return cached;
      const seg = segs[s.cueIdx];
      const textLen = String(seg?.text || '').length;
      const trLen = String(seg?.tr || '').length;
      return Math.max(48, 30 + Math.ceil((textLen || 1) / 28) * 26 + (trLen ? Math.ceil(trLen / 32) * 22 + 4 : 0));
    });
    this.rebuildOffsets();
  }

  private rebuildOffsets(): void {
    const n = this.heights.length;
    this.offsets = new Array(n + 1);
    let acc = 0;
    for (let i = 0; i < n; i++) {
      this.offsets[i] = acc;
      acc += this.heights[i];
    }
    this.offsets[n] = acc;
  }

  private slotAtY(y: number): number {
    let lo = 0;
    let hi = this.slots.length - 1;
    let ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.offsets[mid] <= y) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans;
  }

  private renderWindow(force = false, anchorSlot?: number): void {
    if (!this.isVirtual || !this.contentHost) return;
    const total = this.slots.length;
    if (!total) return;

    const top = this.box.scrollTop;
    const viewH = this.box.clientHeight || 600;
    let start = anchorSlot != null
      ? Math.max(0, anchorSlot - OVERSCAN)
      : Math.max(0, this.slotAtY(top) - OVERSCAN);
    let end = anchorSlot != null
      ? Math.min(total - 1, anchorSlot + OVERSCAN)
      : Math.min(total - 1, this.slotAtY(top + viewH) + OVERSCAN);

    if (!force && start === this.mountedRange[0] && end === this.mountedRange[1]) {
      return;
    }

    // 原地差量复用正在编辑的句子，绝不摘离 DOM 树（防止 blur / 中断 IME）且不扩张窗口
    const activeCue = document.activeElement instanceof Element
      ? document.activeElement.closest<HTMLElement>('.cue')
      : null;
    const editingCueEl = (S.editing && S.editing.isConnected ? S.editing.closest<HTMLElement>('.cue') : null)
      || (activeCue && this.contentHost.contains(activeCue) ? activeCue : null);
    const editingIdx = editingCueEl ? +(editingCueEl.dataset.i ?? -1) : -1;
    const editingSlot = editingIdx >= 0 ? this.cueSlotIndex.get(editingIdx) : undefined;

    this.mountedRange = [start, end];
    this.ro?.disconnect();

    // 回收当前 window 里的截图元素
    for (const sh of [...this.contentHost.querySelectorAll<HTMLElement>('.sub-shot')]) {
      const key = sh.dataset.key;
      if (key && !this.shotPool.has(key)) this.shotPool.set(key, sh);
    }

    const keepInHost = !!(editingCueEl && editingCueEl.parentElement === this.contentHost && editingIdx >= 0);
    this.cueDomMap.clear();

    if (keepInHost && editingCueEl) {
      for (const child of [...this.contentHost.children]) {
        if (child !== editingCueEl) child.remove();
      }
      if (editingSlot != null && editingSlot >= start && editingSlot <= end) {
        editingCueEl.classList.remove('cue-editing-offscreen');
        editingCueEl.dataset.vslot = String(editingSlot);
        this.cueDomMap.set(editingIdx, editingCueEl);
        this.ro?.observe(editingCueEl);

        const beforeFrag = document.createDocumentFragment();
        for (let s = start; s < editingSlot; s++) {
          const el = this.buildSlotNode(s);
          beforeFrag.appendChild(el);
          this.ro?.observe(el);
        }
        const afterFrag = document.createDocumentFragment();
        for (let s = editingSlot + 1; s <= end; s++) {
          const el = this.buildSlotNode(s);
          afterFrag.appendChild(el);
          this.ro?.observe(el);
        }
        this.contentHost.insertBefore(beforeFrag, editingCueEl);
        this.contentHost.appendChild(afterFrag);
      } else {
        editingCueEl.classList.add('cue-editing-offscreen');
        this.cueDomMap.set(editingIdx, editingCueEl);
        const frag = document.createDocumentFragment();
        for (let s = start; s <= end; s++) {
          const el = this.buildSlotNode(s);
          frag.appendChild(el);
          this.ro?.observe(el);
        }
        this.contentHost.appendChild(frag);
      }
    } else {
      const frag = document.createDocumentFragment();
      for (let s = start; s <= end; s++) {
        const el = this.buildSlotNode(s);
        frag.appendChild(el);
        this.ro?.observe(el);
      }
      this.contentHost.replaceChildren(frag);
    }

    this.updateSpacers();
  }

  private updateSpacers(): void {
    if (!this.topSpacer || !this.bottomSpacer) return;
    const [start, end] = this.mountedRange;
    const topH = this.offsets[start] || 0;
    const totalH = this.offsets[this.slots.length] || 0;
    const bottomH = end >= start ? Math.max(0, totalH - (this.offsets[end + 1] || 0)) : totalH;
    this.topSpacer.style.height = topH + 'px';
    this.bottomSpacer.style.height = bottomH + 'px';
  }

  private getOrCreateShot(x: any, k: number): HTMLElement {
    const key = this.shotKey(x);
    let el = this.shotPool.get(key);
    if (el) {
      this.shotPool.delete(key);
      el.dataset.sk = String(k);
      el.classList.toggle('sized', !!x.w);
      el.style.maxWidth = x.w ? `${x.w + 2}px` : '';
      return el;
    }
    el = this.cb.createShotElement(x, k);
    el.dataset.key = key;
    return el;
  }

  private buildSlotNode(slotIdx: number): HTMLElement {
    const slot = this.slots[slotIdx];
    if (slot.kind === 'shot') {
      const el = this.getOrCreateShot(slot.shot, slot.shotIdx || 0);
      el.dataset.vslot = String(slotIdx);
      return el;
    }

    const i = slot.cueIdx;
    const seg = S.doc.segments[i];
    const d = this.cb.doubtOf(seg);
    const isFixed = !!(S.doc?.fixes || []).some((f: any) =>
      f.by === 'ai' && (f.t != null ? Math.abs(f.t - seg.start) < 0.02 : f.after === seg.text));
    const cue = document.createElement('div');
    cue.className = 'cue'
      + (d ? ' doubt' : '')
      + (isFixed ? ' fixed' : '')
      + (i === S.active ? ' active' : '')
      + (S.hits.includes(i) ? ' hit' : '')
      + (S.hitPos >= 0 && S.hits[S.hitPos] === i ? ' current' : '');
    cue.dataset.i = String(i);
    cue.dataset.vslot = String(slotIdx);

    const tsBtn = document.createElement('button');
    tsBtn.className = 'ts';
    tsBtn.tabIndex = -1;
    tsBtn.title = '跳到这里';
    tsBtn.textContent = fmt(seg.start);

    const body = document.createElement('div');
    body.className = 'cue-body';

    const srcEl = document.createElement('div');
    srcEl.className = 'src';
    srcEl.setAttribute('contenteditable', 'plaintext-only');
    srcEl.setAttribute('spellcheck', 'false');
    if (this.cb.highlightNodeText && S.searchQuery) {
      this.cb.highlightNodeText(srcEl, seg.text || '', S.searchQuery);
    } else {
      srcEl.textContent = seg.text || '';
    }

    const trEl = document.createElement('div');
    trEl.className = 'tr';
    trEl.setAttribute('contenteditable', 'plaintext-only');
    trEl.setAttribute('spellcheck', 'false');
    trEl.dataset.ph = S.doc.lang === 'en' ? '（还没有译文，点「翻译」或在这里手动输入）' : '';
    if (this.cb.highlightNodeText && S.searchQuery) {
      this.cb.highlightNodeText(trEl, seg.tr || '', S.searchQuery);
    } else {
      trEl.textContent = seg.tr || '';
    }

    body.append(srcEl, trEl);
    if (d) {
      const tag = document.createElement('div');
      tag.className = 'doubt-tag';
      tag.innerHTML = `<span class="why" title="${esc(d.reason)}">存疑：${esc(d.reason)}</span><button data-doubt="play" title="单句循环播放这一句">回听</button><button data-doubt="ok" title="去掉存疑标记">已确认</button>`;
      body.appendChild(tag);
    }

    const tools = document.createElement('div');
    tools.className = 'cue-tools';
    tools.innerHTML = this.cb.cueToolsHTML();

    cue.append(tsBtn, body, tools);
    this.cueDomMap.set(i, cue);
    return cue;
  }
}
