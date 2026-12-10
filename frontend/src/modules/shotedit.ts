import { S } from '../core/state';
import { $, $$, clamp, esc, fmt } from '../core/dom';
import { api } from '../core/api';
import { showConfirm } from '../components/modal';

const SE_LH = 1.3;
const SE_WIDTHS: Array<[string, number]> = [['细', 2], ['默认', 3], ['中', 5], ['粗', 8], ['特粗', 12]];
const SE_SIZES: Array<[string, number]> = [['小号', 16], ['中号', 24], ['大号', 36], ['特大', 52]];
const SE_COLORS = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00a2ff', '#5856d6', '#ff2d92', '#000000', '#ffffff', '#8e8e93'];
const SE_SHAPES = ['arrow', 'line', 'ellipse', 'rect', 'fill'];
const SE_UNDO_MAX = 100;

export const SE: any = {
  tool: '',
  color: '#ff3b30',
  width: 5,
  size: 24,
  crop: [0, 0, 1, 1],
  flip: false,
  items: [],
  undo: [],
  redo: [],
  sel: -1,
  edit: null,
  draw: null,
  img: null,
  W: 0,
  H: 0,
  scale: 1,
  zoom: 1,
  panX: 0,
  panY: 0,
  t: 0,
  resolve: null,
  escAt: 0,
  seq: 0,
};

let eraseLayer: HTMLCanvasElement | null = null;
let spaceDown = false;

export function marksKey(m: any): string {
  if (!m) return '';
  const s = JSON.stringify(m);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

const seK = () => Math.max(0.6, SE.W / 1280);
const seLineW = () => +(SE.width * seK()).toFixed(1);
const seEraseW = () => +(Math.max(12, SE.width * 4) * seK()).toFixed(1);
const seTextS = () => +(SE.size * seK()).toFixed(1);
const seFull = (c: number[]) => c[0] <= 0.001 && c[1] <= 0.001 && c[2] >= 0.999 && c[3] >= 0.999;
const seCropOrNull = () => (seFull(SE.crop) ? null : SE.crop.map((x: number) => Math.round(x * 10000) / 10000));
const seMarks = () => (SE.items.length || SE.flip)
  ? Object.assign({ wh: [SE.W, SE.H], items: JSON.parse(JSON.stringify(SE.items)) }, SE.flip ? { flip: true } : {})
  : null;
const seSnap = () => JSON.stringify({ items: SE.items, crop: SE.crop, flip: SE.flip });

function seRestore(s: string): void {
  const o = JSON.parse(s);
  SE.items = o.items;
  SE.crop = o.crop;
  SE.flip = o.flip;
  SE.sel = -1;
}

function seCommit(snap: string): void {
  SE.undo.push(snap);
  if (SE.undo.length > SE_UNDO_MAX) SE.undo.shift();
  SE.redo = [];
  seSyncBar();
}

function seInfo(text: string, bad = false): void {
  const el = $('#seInfo');
  if (!el) return;
  el.textContent = text || '';
  el.title = text || '';
  el.classList.toggle('bad', !!bad);
}

function sePrefs(save: boolean): void {
  try {
    if (save) {
      localStorage.setItem('mr-shotedit', JSON.stringify({
        tool: SE.tool === 'crop' ? '' : SE.tool,
        color: SE.color,
        width: SE.width,
        size: SE.size,
      }));
    } else {
      Object.assign(SE, JSON.parse(localStorage.getItem('mr-shotedit') || '{}'));
    }
  } catch (_) {
    /* ignore */
  }
}

function ensureBaseCanvas(): HTMLCanvasElement {
  let base = $<HTMLCanvasElement>('#seBaseCanvas');
  if (!base) {
    base = document.createElement('canvas');
    base.id = 'seBaseCanvas';
    const cv = $<HTMLCanvasElement>('#seCanvas');
    if (cv && cv.parentElement) cv.parentElement.insertBefore(base, cv);
  }
  return base;
}

function applyStageTransform(): void {
  const stage = $('#seStage');
  if (!stage) return;
  if (SE.zoom === 1 && SE.panX === 0 && SE.panY === 0) {
    stage.style.transform = '';
  } else {
    stage.style.transform = `translate(${SE.panX}px, ${SE.panY}px) scale(${SE.zoom})`;
  }
}

export function openShotEdit(t: number, edit: any): Promise<{ crop: number[] | null; marks: any } | null> {
  return new Promise(resolve => {
    const dlg = $<HTMLDialogElement>('#dlgShotEdit')!;
    spaceDown = false;
    sePrefs(false);
    const marks = edit && edit.marks;
    Object.assign(SE, {
      t,
      resolve,
      crop: edit && edit.crop ? edit.crop.slice() : [0, 0, 1, 1],
      flip: !!(marks && marks.flip),
      items: marks ? JSON.parse(JSON.stringify(marks.items || [])) : [],
      undo: [],
      redo: [],
      sel: -1,
      edit: null,
      draw: null,
      img: null,
      W: 0,
      H: 0,
      zoom: 1,
      panX: 0,
      panY: 0,
    });
    $('#seText')!.hidden = true;
    $('#sePop')!.hidden = true;
    seInfo('正在取截图…');
    seSyncBar();
    applyStageTransform();

    const base = ensureBaseCanvas();
    const cv = $<HTMLCanvasElement>('#seCanvas')!;
    base.width = cv.width = 320;
    base.height = cv.height = 180;
    base.style.width = cv.style.width = '320px';
    base.style.height = cv.style.height = '180px';

    const seq = (SE.seq = (SE.seq || 0) + 1);
    const img = new Image();
    img.onload = () => {
      if (SE.seq !== seq || SE.resolve !== resolve) return;
      SE.img = img;
      SE.W = img.naturalWidth;
      SE.H = img.naturalHeight;
      if (marks && marks.wh && (marks.wh[0] !== SE.W || marks.wh[1] !== SE.H)) {
        const kx = SE.W / marks.wh[0];
        const ky = SE.H / marks.wh[1];
        SE.items.forEach((it: any) => {
          if (it.k === 'text') {
            it.x *= kx; it.y *= ky; it.s *= (kx + ky) / 2;
          } else {
            it.p = it.p.map(([x, y]: [number, number]) => [x * kx, y * ky]);
            it.w *= (kx + ky) / 2;
          }
        });
      }
      seInfo('');
      seLayout();
      seRenderBase();
      seRender();
    };
    img.onerror = () => {
      if (SE.seq === seq && SE.resolve === resolve) seInfo('截图取不到', true);
    };
    (window as any).frameUrl(t, false).then((u: string) => {
      if (SE.seq !== seq || SE.resolve !== resolve) return;
      if (u) img.src = u;
      else seInfo('截图取不到', true);
    });
    dlg.showModal();
  });
}

export async function seClose(ok: boolean): Promise<void> {
  const dlg = $<HTMLDialogElement>('#dlgShotEdit')!;
  seFinishText(true);
  if (!ok && SE.undo.length && !(await showConfirm('放弃这次的修改？', { okText: '放弃', danger: true }))) return;
  const res = ok ? { crop: seCropOrNull(), marks: seMarks() } : null;
  $('#sePop')!.hidden = true;
  if (dlg.open) dlg.close();
  const r = SE.resolve;
  SE.resolve = null;
  SE.img = null;
  SE.draw = null;
  spaceDown = false;

  // 立即释放所有 Canvas 显存
  const base = $<HTMLCanvasElement>('#seBaseCanvas');
  const cv = $<HTMLCanvasElement>('#seCanvas');
  if (base) { base.width = 0; base.height = 0; }
  if (cv) { cv.width = 0; cv.height = 0; }
  if (eraseLayer) { eraseLayer.width = 0; eraseLayer.height = 0; }

  sePrefs(true);
  if (r) r(res);
}

function seLayout(): void {
  const dlg = $('#dlgShotEdit')!;
  const base = ensureBaseCanvas();
  const cv = $<HTMLCanvasElement>('#seCanvas')!;
  if (!SE.W) return;
  const footH = $('.se-foot', dlg)!.offsetHeight;
  const availW = Math.max(200, window.innerWidth * 0.98 - 40);
  const availH = Math.max(150, window.innerHeight * 0.98 - footH - 50);
  SE.scale = Math.min(availW / SE.W, availH / SE.H, 2.5);
  base.width = cv.width = SE.W;
  base.height = cv.height = SE.H;
  const sw = Math.round(SE.W * SE.scale) + 'px';
  const sh = Math.round(SE.H * SE.scale) + 'px';
  base.style.width = cv.style.width = sw;
  base.style.height = cv.style.height = sh;
  seBoxDraw();
}

function seBoxDraw(): void {
  const [l, t, r, b] = SE.crop;
  const box = $('#seBox')!;
  Object.assign(box.style, {
    left: l * 100 + '%',
    top: t * 100 + '%',
    width: (r - l) * 100 + '%',
    height: (b - t) * 100 + '%',
  });
  box.classList.toggle('full', seFull(SE.crop));
}

const seFont = (s: number) => `${s}px "Microsoft YaHei", sans-serif`;

function seAscent(ctx: CanvasRenderingContext2D, s: number): number {
  ctx.font = seFont(s);
  const m = ctx.measureText('国Ag');
  return m.fontBoundingBoxAscent || s * 1.06;
}

function seDrawShape(c: CanvasRenderingContext2D, it: any): void {
  const p = it.p;
  if (!p || !p.length) return;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = it.w;
  c.strokeStyle = c.fillStyle = it.c || '#000';
  if (it.k === 'erase') c.globalCompositeOperation = 'destination-out';
  if (it.k === 'pen' || it.k === 'erase') {
    c.beginPath();
    if (p.length === 1) {
      c.arc(p[0][0], p[0][1], it.w / 2, 0, Math.PI * 2);
      c.fill();
    } else {
      c.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]);
      c.stroke();
    }
  } else {
    const [a, b] = [p[0], p[p.length - 1]];
    const x = Math.min(a[0], b[0]);
    const y = Math.min(a[1], b[1]);
    const w = Math.abs(b[0] - a[0]);
    const h = Math.abs(b[1] - a[1]);
    c.beginPath();
    if (it.k === 'line' || it.k === 'arrow') {
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      if (it.k === 'arrow' && dx * dx + dy * dy >= 16) {
        const ang = Math.atan2(dy, dx);
        const L = Math.max(it.w * 4, 12);
        for (const s of [-0.55, 0.55]) {
          c.moveTo(b[0], b[1]);
          c.lineTo(b[0] - L * Math.cos(ang + s), b[1] - L * Math.sin(ang + s));
        }
      }
      c.stroke();
    } else if (it.k === 'ellipse') {
      c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      c.stroke();
    } else if (it.k === 'rect') {
      c.lineJoin = 'miter';
      c.strokeRect(x, y, w, h);
    } else if (it.k === 'fill') {
      c.fillRect(x, y, w, h);
    }
  }
  c.restore();
}

function seDrawText(ctx: CanvasRenderingContext2D, it: any): void {
  ctx.save();
  const asc = seAscent(ctx, it.s);
  ctx.fillStyle = it.c;
  ctx.textBaseline = 'alphabetic';
  it.t.split('\n').forEach((ln: string, n: number) => ctx.fillText(ln, it.x, it.y + asc + n * it.s * SE_LH));
  ctx.restore();
}

export function seTextBox(it: any): [number, number, number, number] {
  if (!it || typeof it.t !== 'string') return [0, 0, 0, 0];
  const ctx = $<HTMLCanvasElement>('#seCanvas')!.getContext('2d')!;
  const lines = it.t.split('\n');
  ctx.save();
  ctx.font = seFont(it.s);
  const w = Math.max(it.s * 0.5, ...lines.map((l: string) => ctx.measureText(l).width));
  ctx.restore();
  return [it.x, it.y, it.x + w, it.y + lines.length * it.s * SE_LH];
}

function seShapeBox(it: any): [number, number, number, number] | null {
  const p = it.p;
  if (!p || !p.length) return null;
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const [x, y] of p) {
    if (x < l) l = x;
    if (x > r) r = x;
    if (y < t) t = y;
    if (y > b) b = y;
  }
  const pad = Math.max(4, (it.w || 3) / 2);
  return [l - pad, t - pad, r + pad, b + pad];
}

function seHitItem(p: [number, number]): number {
  const m = 6 / (SE.scale * SE.zoom);
  for (let i = SE.items.length - 1; i >= 0; i--) {
    const it = SE.items[i];
    if (it.k === 'erase') continue;
    const box = it.k === 'text' ? seTextBox(it) : seShapeBox(it);
    if (!box) continue;
    if (p[0] >= box[0] - m && p[0] <= box[2] + m && p[1] >= box[1] - m && p[1] <= box[3] + m) {
      return i;
    }
  }
  return -1;
}

function seRenderBase(): void {
  if (!SE.img) return;
  const base = ensureBaseCanvas();
  const ctx = base.getContext('2d')!;
  ctx.clearRect(0, 0, SE.W, SE.H);
  ctx.save();
  if (SE.flip) {
    ctx.translate(SE.W, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(SE.img, 0, 0, SE.W, SE.H);
  ctx.restore();
}

function seRender(): void {
  const cv = $<HTMLCanvasElement>('#seCanvas')!;
  const ctx = cv.getContext('2d')!;
  const W = SE.W;
  const H = SE.H;
  if (!SE.img || !W || !H) return;

  ctx.clearRect(0, 0, W, H);
  // 持久复用离屏矢量层，避免每帧重置 width/height 导致 GPU 纹理重建
  if (!eraseLayer) eraseLayer = document.createElement('canvas');
  if (eraseLayer.width !== W || eraseLayer.height !== H) {
    eraseLayer.width = W;
    eraseLayer.height = H;
  }
  const lc = eraseLayer.getContext('2d')!;
  lc.clearRect(0, 0, W, H);

  SE.items.forEach((it: any) => { if (it.k !== 'text') seDrawShape(lc, it); });
  if (SE.draw && SE.draw.item) seDrawShape(lc, SE.draw.item);
  ctx.drawImage(eraseLayer, 0, 0);

  SE.items.forEach((it: any, i: number) => {
    if (it.k === 'text' && !(SE.edit && SE.edit.i === i)) seDrawText(ctx, it);
  });

  const sel = SE.items[SE.sel];
  if (sel && !SE.edit) {
    const box = sel.k === 'text' ? seTextBox(sel) : seShapeBox(sel);
    if (box) {
      const [l, t, r, b] = box;
      const m = 3 / (SE.scale * SE.zoom);
      ctx.save();
      ctx.strokeStyle = '#2da9ff';
      ctx.lineWidth = 1.2 / (SE.scale * SE.zoom);
      ctx.setLineDash([4 / (SE.scale * SE.zoom), 3 / (SE.scale * SE.zoom)]);
      ctx.strokeRect(l - m, t - m, r - l + 2 * m, b - t + 2 * m);
      ctx.restore();
    }
  }
  seBoxDraw();
}

function seHitText(p: [number, number]): number {
  const m = 4 / (SE.scale * SE.zoom);
  for (let i = SE.items.length - 1; i >= 0; i--) {
    const it = SE.items[i];
    if (it.k !== 'text') continue;
    const [l, t, r, b] = seTextBox(it);
    if (p[0] >= l - m && p[0] <= r + m && p[1] >= t - m && p[1] <= b + m) return i;
  }
  return -1;
}

function seStyleTa(): void {
  const ta = $<HTMLTextAreaElement>('#seText')!;
  const it = SE.edit.it;
  const sc = SE.scale;
  Object.assign(ta.style, {
    left: it.x * sc - 1 + 'px',
    top: it.y * sc - 1 + 'px',
    fontSize: it.s * sc + 'px',
    color: it.c,
  });
  ta.style.width = '1px';
  ta.style.width = ta.scrollWidth + it.s * sc * 0.6 + 'px';
  ta.style.height = '1px';
  ta.style.height = ta.scrollHeight + 'px';
}

function seBeginText(i: number | null, p?: [number, number]): void {
  const s = seTextS();
  const it = i != null ? SE.items[i] : { k: 'text', c: SE.color, s, x: p![0], y: p![1] - s * SE_LH / 2, t: '' };
  SE.edit = { i, it: Object.assign({}, it), snap: seSnap() };
  SE.sel = -1;
  const ta = $<HTMLTextAreaElement>('#seText')!;
  ta.hidden = false;
  ta.value = it.t;
  seStyleTa();
  seRender();
  ta.focus();
  ta.setSelectionRange(ta.value.length, ta.value.length);
}

function seFinishText(commit: boolean): void {
  const e = SE.edit;
  if (!e) return;
  SE.edit = null;
  const ta = $<HTMLTextAreaElement>('#seText')!;
  const t = ta.value.replace(/\s+$/, '');
  ta.hidden = true;
  if (commit) {
    if (e.i == null) {
      if (t.trim()) { seCommit(e.snap); SE.items.push(Object.assign(e.it, { t })); SE.sel = SE.items.length - 1; }
    } else if (!t.trim()) {
      seCommit(e.snap);
      SE.items.splice(e.i, 1);
      SE.sel = -1;
    } else if (t !== SE.items[e.i].t) {
      seCommit(e.snap);
      SE.items[e.i].t = t;
      SE.sel = e.i;
    } else {
      SE.sel = e.i;
    }
  }
  seRender();
}

function seEraseTexts(a: [number, number], b: [number, number], w: number): void {
  const m = w / 2;
  const l = Math.min(a[0], b[0]) - m;
  const r = Math.max(a[0], b[0]) + m;
  const t = Math.min(a[1], b[1]) - m;
  const bt = Math.max(a[1], b[1]) + m;
  const before = SE.items.length;
  SE.items = SE.items.filter((it: any) => {
    if (it.k !== 'text') return true;
    const [x0, y0, x1, y1] = seTextBox(it);
    return x1 < l || x0 > r || y1 < t || y0 > bt;
  });
  if (SE.items.length !== before) SE.sel = -1;
}

function seSyncBar(): void {
  $$('#seBar [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === SE.tool));
  const stage = $('#seStage');
  if (stage) stage.dataset.tool = SE.tool;
  const uBtn = $<HTMLButtonElement>('#seBar [data-act="undo"]');
  const rBtn = $<HTMLButtonElement>('#seBar [data-act="redo"]');
  if (uBtn) uBtn.disabled = !SE.undo.length;
  if (rBtn) rBtn.disabled = !SE.redo.length;
  const sw = $('#seSwatch');
  if (sw) sw.style.background = SE.color;
  const wl = SE_WIDTHS.find(x => x[1] === SE.width);
  const sl = SE_SIZES.find(x => x[1] === SE.size);
  const wBtn = $('#seBar [data-menu="width"]');
  const sBtn = $('#seBar [data-menu="size"]');
  if (wBtn) wBtn.title = `线条粗细（现在：${wl ? wl[0] : SE.width}）`;
  if (sBtn) sBtn.title = `文字大小（现在：${sl ? sl[0] : SE.size}）`;
}

function seUndo(): void {
  seFinishText(true);
  if (!SE.undo.length) return;
  SE.redo.push(seSnap());
  seRestore(SE.undo.pop());
  seSyncBar();
  seRenderBase();
  seRender();
}

function seRedo(): void {
  seFinishText(true);
  if (!SE.redo.length) return;
  SE.undo.push(seSnap());
  seRestore(SE.redo.pop());
  seSyncBar();
  seRenderBase();
  seRender();
}

function seClear(): void {
  seFinishText(true);
  if (!SE.items.length) return seInfo('还没有画任何东西');
  seCommit(seSnap());
  SE.items = [];
  SE.sel = -1;
  seRender();
  seInfo('已清除全部标注（Ctrl+Z 可以撤销）');
}

function seMirror(): void {
  seFinishText(true);
  seCommit(seSnap());
  const W = SE.W;
  SE.items.forEach((it: any) => {
    if (it.k === 'text') {
      const [l, , r] = seTextBox(it);
      it.x = +(W - it.x - (r - l)).toFixed(1);
    } else {
      it.p = it.p.map(([x, y]: [number, number]) => [+(W - x).toFixed(1), y]);
    }
  });
  const [l, t, r, b] = SE.crop;
  SE.crop = [1 - r, t, 1 - l, b];
  SE.flip = !SE.flip;
  seRenderBase();
  seRender();
}

function seReset(): void {
  seFinishText(true);
  SE.zoom = 1;
  SE.panX = 0;
  SE.panY = 0;
  applyStageTransform();
  if (!SE.items.length && !SE.flip && seFull(SE.crop)) return seInfo('现在就是原图');
  seCommit(seSnap());
  SE.items = [];
  SE.flip = false;
  SE.crop = [0, 0, 1, 1];
  SE.sel = -1;
  seRenderBase();
  seRender();
  seInfo('已恢复原图（Ctrl+Z 可以撤销）');
}

async function seTranslate(btn: HTMLButtonElement): Promise<void> {
  seFinishText(true);
  if (!SE.img || btn.disabled) return;
  btn.disabled = true;
  btn.classList.add('busy');
  seInfo('正在认字、翻译…');
  const resolve = SE.resolve;
  try {
    const r = await api('shot_translate', { path: S.path, t: SE.t, flip: SE.flip, crop: seCropOrNull(), wh: [SE.W, SE.H] });
    if (SE.resolve !== resolve) return;
    seCommit(seSnap());
    SE.items.push(...r.items);
    SE.sel = -1;
    seRender();
    seInfo(`已翻译 ${r.blocks} 段（${r.service}）：译文可以拖动、单击修改，Ctrl+Z 撤销`);
  } catch (e: any) {
    if (SE.resolve === resolve) seInfo(e.message || String(e), true);
  } finally {
    btn.disabled = false;
    btn.classList.remove('busy');
  }
}

async function seExport(kind: 'copy' | 'save'): Promise<void> {
  seFinishText(true);
  if (!SE.img) return;
  const body = { path: S.path, t: SE.t, crop: seCropOrNull(), marks: seMarks() };
  try {
    if (kind === 'copy') {
      seInfo('正在复制…');
      await api('shot_copy', body);
      seInfo('已复制到剪贴板，可以直接粘贴到微信、Word、Obsidian');
    } else {
      const r = await api('shot_save', Object.assign(body, { name: `${(S.doc && S.doc.title) || '截图'}_${fmt(SE.t).replace(/:/g, '-')}` }));
      if (r.path) seInfo('已保存：' + r.path);
    }
  } catch (e: any) {
    seInfo(e.message || String(e), true);
  }
}

function sePop(btn: HTMLElement, kind: string): void {
  const pop = $('#sePop')!;
  if (!pop.hidden && pop.dataset.kind === kind) {
    pop.hidden = true;
    return;
  }
  const sel = SE.items[SE.sel];
  const selText = sel && sel.k === 'text';
  const selShape = sel && sel.k !== 'text' && sel.k !== 'erase';

  let html = '';
  if (kind === 'width') {
    html = SE_WIDTHS.map(([n, v]) => `<button data-v="${v}" class="${v === SE.width ? 'on' : ''}"><svg width="28" height="12"><line x1="2" y1="6" x2="26" y2="6" stroke="currentColor" stroke-width="${Math.min(10, v)}" stroke-linecap="round"/></svg>${n} ${v}</button>`).join('')
      + (selShape ? '<label>选中的图形会一起改</label>' : '');
  } else if (kind === 'size') {
    html = SE_SIZES.map(([n, v]) => `<button data-v="${v}" class="${v === SE.size ? 'on' : ''}">${n} ${v}</button>`).join('')
      + (selText ? '<label>选中的文字会一起改</label>' : '');
  } else {
    html = `<div class="se-colors">${SE_COLORS.map(c => `<button data-c="${c}" class="${c === SE.color ? 'on' : ''}" style="background:${c}" title="${c}"></button>`).join('')}</div>
      <label>其他颜色 <input type="color" value="${SE.color}"></label>${(selText || selShape) ? '<label>选中的标注会一起改</label>' : ''}`;
  }
  pop.innerHTML = html;
  pop.dataset.kind = kind;
  pop.hidden = false;

  const dr = $('#dlgShotEdit')!.getBoundingClientRect();
  const br = btn.getBoundingClientRect();
  pop.style.left = Math.max(4, Math.min(br.left - dr.left, dr.width - pop.offsetWidth - 4)) + 'px';
  pop.style.top = Math.max(4, br.top - dr.top - pop.offsetHeight - 4) + 'px';

  const applySelected = (k: string, v: any) => {
    const it = SE.items[SE.sel];
    if (!it || it[k] === v) return;
    if (it.k === 'text' && (k === 'c' || k === 's')) {
      seCommit(seSnap());
      it[k] = v;
      seRender();
    } else if (it.k !== 'text' && it.k !== 'erase' && (k === 'c' || k === 'w')) {
      seCommit(seSnap());
      it[k] = v;
      seRender();
    }
  };

  const pickColor = (c: string) => {
    SE.color = c;
    applySelected('c', c);
    seSyncBar();
    $$('.se-colors button', pop).forEach(b => b.classList.toggle('on', b.dataset.c === c));
  };
  $$('[data-v]', pop).forEach(b => (b as HTMLElement).onclick = () => {
    const v = +b.dataset.v!;
    if (kind === 'width') {
      SE.width = v;
      applySelected('w', +(v * seK()).toFixed(1));
    } else {
      SE.size = v;
      applySelected('s', +(v * seK()).toFixed(1));
    }
    pop.hidden = true;
    seSyncBar();
  });
  $$('[data-c]', pop).forEach(b => (b as HTMLElement).onclick = () => {
    pickColor(b.dataset.c!);
    pop.hidden = true;
  });
  const ci = $<HTMLInputElement>('input[type=color]', pop);
  if (ci) ci.onchange = () => pickColor(ci.value);
}

function seSetTool(t: string): void {
  spaceDown = false;
  seFinishText(true);
  SE.tool = SE.tool === t ? '' : t;
  $('#sePop')!.hidden = true;
  seSyncBar();
  seRender();
}

export function bindShotEditor(): void {
  const dlg = $<HTMLDialogElement>('#dlgShotEdit');
  const wrap = $('#seWrap');
  const stage = $('#seStage');
  const cv = $<HTMLCanvasElement>('#seCanvas');
  const ta = $<HTMLTextAreaElement>('#seText');
  if (!dlg || !wrap || !stage || !cv || !ta) return;

  ensureBaseCanvas();
  const MIN = 0.03;
  const pt = (e: PointerEvent): [number, number] => {
    const r = cv.getBoundingClientRect();
    return [
      +clamp((e.clientX - r.left) / r.width * SE.W, 0, SE.W).toFixed(1),
      +clamp((e.clientY - r.top) / r.height * SE.H, 0, SE.H).toFixed(1),
    ];
  };
  const pos = (e: PointerEvent): [number, number] => {
    const r = cv.getBoundingClientRect();
    return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)];
  };

  // 滚轮缩放（以鼠标为中心）
  wrap.addEventListener('wheel', e => {
    if (!SE.img) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    const nextZoom = +clamp(SE.zoom * factor, 0.25, 5).toFixed(3);
    if (nextZoom === SE.zoom) return;
    const wr = wrap.getBoundingClientRect();
    const cx = e.clientX - wr.left - wr.width / 2;
    const cy = e.clientY - wr.top - wr.height / 2;
    const ratio = nextZoom / SE.zoom;
    SE.panX = Math.round((SE.panX - cx) * ratio + cx);
    SE.panY = Math.round((SE.panY - cy) * ratio + cy);
    SE.zoom = nextZoom;
    if (Math.abs(SE.zoom - 1) < 0.04) { SE.zoom = 1; SE.panX = 0; SE.panY = 0; }
    applyStageTransform();
    seRender();
    seInfo(SE.zoom === 1 ? '' : `缩放 ${Math.round(SE.zoom * 100)}%（双指/滚轮缩放，中键或空格拖拽平移）`);
  }, { passive: false });

  $('#seBar')!.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.tool) return seSetTool(b.dataset.tool);
    if (b.dataset.menu) { e.stopPropagation(); seFinishText(true); return sePop(b, b.dataset.menu); }
    $('#sePop')!.hidden = true;
    const actMap: Record<string, () => void> = {
      mirror: seMirror,
      undo: seUndo,
      redo: seRedo,
      clear: seClear,
      translate: () => seTranslate(b),
      copy: () => seExport('copy'),
      save: () => seExport('save'),
    };
    actMap[b.dataset.act!]?.();
  });

  dlg.addEventListener('pointerdown', e => {
    if (!(e.target as HTMLElement).closest('#sePop, [data-menu]')) $('#sePop')!.hidden = true;
  });
  stage.addEventListener('contextmenu', e => e.preventDefault());

  stage.addEventListener('pointerdown', (e: PointerEvent) => {
    if (!SE.img || e.target === ta) return;
    if (e.button === 1 || (e.button === 0 && spaceDown && SE.zoom !== 1)) {
      e.preventDefault();
      try { stage.setPointerCapture(e.pointerId); } catch (_) {}
      SE.draw = { kind: 'pan', x0: e.clientX, y0: e.clientY, panX0: SE.panX, panY0: SE.panY };
      return;
    }
    if (e.button === 2) {
      e.preventDefault();
      SE.draw = null;
      (e.ctrlKey ? seRedo : seUndo)();
      return;
    }
    if (e.button !== 0) return;
    e.preventDefault();
    if (SE.edit) { seFinishText(true); return; }
    try { stage.setPointerCapture(e.pointerId); } catch (_) {}
    const p = pt(e);

    if (SE.tool === 'crop') {
      const full = SE.crop[2] - SE.crop[0] > 0.98 && SE.crop[3] - SE.crop[1] > 0.98;
      SE.draw = {
        kind: 'crop',
        h: (e.target as HTMLElement).dataset.h || ((e.target as HTMLElement).closest('#seBox') && !full ? 'move' : 'new'),
        p: pos(e),
        c: SE.crop.slice(),
        snap: seSnap(),
      };
      return;
    }

    if (SE.tool === 'text' || !SE.tool) {
      const ti = seHitText(p);
      if (ti >= 0) {
        SE.sel = ti;
        SE.draw = { kind: 'textdrag', i: ti, p0: p, start: [SE.items[ti].x, SE.items[ti].y], moved: false, snap: seSnap() };
        seRender();
        return;
      }
      if (!SE.tool) {
        const si = seHitItem(p);
        if (si >= 0) {
          SE.sel = si;
          const origP = JSON.parse(JSON.stringify(SE.items[si].p || []));
          SE.draw = { kind: 'shapedrag', i: si, p0: p, origP, moved: false, snap: seSnap() };
          seRender();
          return;
        }
      }
      if (SE.sel >= 0) { SE.sel = -1; seRender(); }
      if (SE.tool === 'text') seBeginText(null, p);
      return;
    }

    SE.sel = -1;
    if (SE.tool === 'pen' || SE.tool === 'erase') {
      const item = SE.tool === 'pen'
        ? { k: 'pen', c: SE.color, w: seLineW(), p: [p] }
        : { k: 'erase', w: seEraseW(), p: [p] };
      SE.draw = { kind: 'stroke', item, snap: seSnap() };
      if (item.k === 'erase') seEraseTexts(p, p, item.w);
    } else if (SE_SHAPES.includes(SE.tool)) {
      SE.draw = { kind: 'shape', item: { k: SE.tool, c: SE.color, w: seLineW(), p: [p, p] }, snap: seSnap() };
    }
    seRender();
  });

  stage.addEventListener('pointermove', (e: PointerEvent) => {
    const d = SE.draw;
    if (!d) {
      if (SE.img && (!SE.tool || SE.tool === 'text')) {
        stage.classList.toggle('over-text', seHitText(pt(e)) >= 0);
      }
      return;
    }
    if (d.kind === 'pan') {
      SE.panX = Math.round(d.panX0 + (e.clientX - d.x0));
      SE.panY = Math.round(d.panY0 + (e.clientY - d.y0));
      applyStageTransform();
      return;
    }
    if (d.kind === 'crop') {
      const [x, y] = pos(e);
      const dx = x - d.p[0];
      const dy = y - d.p[1];
      let [l, t, r, b] = d.c;
      if (d.h === 'new') SE.crop = [Math.min(d.p[0], x), Math.min(d.p[1], y), Math.max(d.p[0], x), Math.max(d.p[1], y)];
      else if (d.h === 'move') {
        const w = r - l, h = b - t;
        l = clamp(l + dx, 0, 1 - w);
        t = clamp(t + dy, 0, 1 - h);
        SE.crop = [l, t, l + w, t + h];
      } else {
        if (d.h.includes('w')) l = clamp(l + dx, 0, r - MIN);
        if (d.h.includes('e')) r = clamp(r + dx, l + MIN, 1);
        if (d.h.includes('n')) t = clamp(t + dy, 0, b - MIN);
        if (d.h.includes('s')) b = clamp(b + dy, t + MIN, 1);
        SE.crop = [l, t, r, b];
      }
      return seBoxDraw();
    }
    const p = pt(e);
    if (d.kind === 'textdrag') {
      const dx = p[0] - d.p0[0];
      const dy = p[1] - d.p0[1];
      if (!d.moved && Math.hypot(dx, dy) * SE.scale * SE.zoom < 3) return;
      d.moved = true;
      Object.assign(SE.items[d.i], { x: +(d.start[0] + dx).toFixed(1), y: +(d.start[1] + dy).toFixed(1) });
    } else if (d.kind === 'shapedrag') {
      const dx = p[0] - d.p0[0];
      const dy = p[1] - d.p0[1];
      if (!d.moved && Math.hypot(dx, dy) * SE.scale * SE.zoom < 3) return;
      d.moved = true;
      SE.items[d.i].p = d.origP.map(([ox, oy]: [number, number]) => [+(ox + dx).toFixed(1), +(oy + dy).toFixed(1)]);
    } else if (d.kind === 'stroke') {
      const pts = d.item.p;
      const last = pts[pts.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) * SE.scale * SE.zoom < 1.5) return;
      if (d.item.k === 'erase') seEraseTexts(last, p, d.item.w);
      pts.push(p);
    } else if (d.kind === 'shape') {
      d.item.p[1] = p;
    }
    seRender();
  });

  const end = (e: Event) => {
    const d = SE.draw;
    if (!d) return;
    SE.draw = null;
    if (d.kind === 'pan') return;
    if (d.kind === 'crop') {
      const [l, t, r, b] = SE.crop;
      if (r - l < MIN || b - t < MIN) SE.crop = d.c;
      else if (SE.crop.join() !== d.c.join()) seCommit(d.snap);
      return seBoxDraw();
    }
    if (d.kind === 'textdrag') {
      if (d.moved) seCommit(d.snap);
      else if (e.type === 'pointerup') return seBeginText(d.i);
    } else if (d.kind === 'shapedrag') {
      if (d.moved) seCommit(d.snap);
    } else if (d.kind === 'stroke') {
      seCommit(d.snap);
      SE.items.push(d.item);
    } else if (d.kind === 'shape') {
      const [a, b] = d.item.p;
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) * SE.scale * SE.zoom >= 3) {
        seCommit(d.snap);
        SE.items.push(d.item);
      }
    }
    seRender();
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);

  ta.addEventListener('input', () => { if (SE.edit) seStyleTa(); });
  ta.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); seFinishText(true); }
    else if (e.key === 'Escape') { e.preventDefault(); SE.escAt = Date.now(); seFinishText(false); }
  });
  ta.addEventListener('blur', () => { if (SE.edit) seFinishText(true); });

  dlg.addEventListener('keydown', e => {
    if (e.key === ' ') spaceDown = true;
    if ((e.target as HTMLElement).closest('input')) return;
    e.stopPropagation();
    const ctrl = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (ctrl && k === 'z' && !e.shiftKey) { e.preventDefault(); seUndo(); }
    else if (ctrl && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); seRedo(); }
    else if (e.key === 'Delete') {
      e.preventDefault();
      const it = SE.items[SE.sel];
      if (it) { seCommit(seSnap()); SE.items.splice(SE.sel, 1); SE.sel = -1; seRender(); }
      else seClear();
    } else if (ctrl && k === 'c') {
      e.preventDefault();
      seExport('copy');
    } else if (ctrl && k === 's') {
      e.preventDefault();
      seExport('save');
    }
  });
  dlg.addEventListener('keyup', e => { if (e.key === ' ') spaceDown = false; });
  window.addEventListener('blur', () => { spaceDown = false; });

  dlg.addEventListener('cancel', e => {
    e.preventDefault();
    if (SE.edit || Date.now() - SE.escAt < 400) { seFinishText(false); return; }
    if (!$('#sePop')!.hidden) { $('#sePop')!.hidden = true; return; }
    seClose(false);
  });

  $('#seOk')!.onclick = () => seClose(true);
  $('#seCancel')!.onclick = () => seClose(false);
  $('#seReset')!.onclick = seReset;
  window.addEventListener('resize', () => {
    if (dlg.open && SE.img) {
      seLayout();
      seRenderBase();
      seRender();
      if (SE.edit) seStyleTa();
    }
  });
}
