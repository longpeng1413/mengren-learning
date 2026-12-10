import { CachedModel, getCachedModels, setCachedModels } from '../core/modelCache';
import { esc } from '../core/dom';

export interface ComboboxOptions {
  provider: string | (() => string);
  onSelect?: (modelId: string) => void;
  onChange?: (modelId: string) => void;
}

const registry = new WeakMap<HTMLInputElement, ModelCombobox>();
let activePop: HTMLDivElement | null = null;
let activeOwner: ModelCombobox | null = null;
let activeDialog: HTMLDialogElement | null = null;

function onDialogClose(): void {
  closeActivePop();
}

function closeActivePop(): void {
  if (activeDialog) {
    activeDialog.removeEventListener('close', onDialogClose);
    activeDialog = null;
  }
  if (activePop) {
    activePop.remove();
    activePop = null;
  }
  if (activeOwner) {
    activeOwner.setOpenState(false);
    activeOwner = null;
  }
}

export function closeActiveCombobox(): void {
  closeActivePop();
}

export function refreshComboboxProvider(provider: string): void {
  if (activeOwner && activeOwner.providerId() === provider) {
    activeOwner.refreshOpenList();
  }
}

document.addEventListener('pointerdown', e => {
  if (!activePop || !activeOwner) return;
  const target = e.target as Node;
  if (activePop.contains(target) || activeOwner.wrap.contains(target)) return;
  closeActivePop();
});

document.addEventListener('scroll', e => {
  if (!activePop) return;
  const target = e.target as Node | null;
  if (target && activePop.contains(target)) return;
  closeActivePop();
}, true);

window.addEventListener('resize', closeActivePop);

export class ModelCombobox {
  public readonly input: HTMLInputElement;
  public readonly wrap: HTMLDivElement;
  private readonly toggleBtn: HTMLButtonElement;
  private readonly getProvider: () => string;
  private readonly onSelect?: (modelId: string) => void;
  private readonly onChange?: (modelId: string) => void;
  private userTyping = false;
  private picking = false;
  private highlightIdx = -1;
  private visibleItems: CachedModel[] = [];

  constructor(input: HTMLInputElement, opts: ComboboxOptions) {
    this.input = input;
    this.getProvider = typeof opts.provider === 'function' ? opts.provider : () => opts.provider as string;
    this.onSelect = opts.onSelect;
    this.onChange = opts.onChange;

    // 去掉原生 datalist 绑定，彻底根除输入已有值时浏览器只显示 1 项的问题
    const oldList = input.getAttribute('list');
    if (oldList) {
      input.removeAttribute('list');
      const dl = document.getElementById(oldList);
      if (dl && dl.tagName === 'DATALIST') dl.remove();
    }
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-expanded', 'false');

    const wrap = document.createElement('div');
    wrap.className = 'cb-wrap';
    if (input.parentElement) {
      input.parentElement.insertBefore(wrap, input);
    }
    wrap.appendChild(input);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cb-toggle';
    btn.tabIndex = -1;
    btn.title = '展开全部模型';
    btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';
    wrap.appendChild(btn);

    this.wrap = wrap;
    this.toggleBtn = btn;
    registry.set(input, this);
    this.bind();
  }

  public providerId(): string {
    return this.getProvider();
  }

  public refreshOpenList(): void {
    if (activeOwner === this) this.renderList(this.userTyping);
  }

  public setOpenState(open: boolean): void {
    this.wrap.classList.toggle('open', open);
    this.input.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  public setModels(models: CachedModel[]): void {
    const prov = this.getProvider();
    if (prov) setCachedModels(prov, models);
    if (activeOwner === this) this.renderList(false);
  }

  public open(filterByValue = false): void {
    if (activeOwner && activeOwner !== this) closeActivePop();
    this.userTyping = filterByValue;
    activeOwner = this;
    this.setOpenState(true);
    this.renderList(filterByValue);
  }

  private renderList(applyFilter: boolean): void {
    const prov = this.getProvider();
    const all = getCachedModels(prov);
    const q = applyFilter ? this.input.value.trim().toLowerCase() : '';
    const items = q
      ? all.filter(m =>
          m.id.toLowerCase().includes(q)
          || (m.name || '').toLowerCase().includes(q)
          || (m.tag || '').toLowerCase().includes(q)
        )
      : all;

    this.visibleItems = items;
    if (!activePop) {
      activePop = document.createElement('div');
      activePop.className = 'cb-dropdown';
      activePop.setAttribute('role', 'listbox');
      // 挂到当前 open dialog（避免被 top-layer dialog 遮挡）或 body
      const parentDlg = this.input.closest<HTMLDialogElement>('dialog[open]');
      if (parentDlg) {
        activeDialog = parentDlg;
        activeDialog.addEventListener('close', onDialogClose);
        parentDlg.appendChild(activePop);
      } else {
        document.body.appendChild(activePop);
      }
    }

    const cur = this.input.value.trim();
    const selectedIdx = items.findIndex(m => m.id === cur);
    this.highlightIdx = selectedIdx >= 0 ? selectedIdx : (items.length ? 0 : -1);

    if (!items.length) {
      activePop.innerHTML = `<div class="cb-empty">${q ? `没有匹配「${esc(q)}」的模型（可直接回车使用自定义模型 ID）` : '暂无缓存模型，点右侧「获取模型列表」或直接输入模型 ID'}</div>`;
    } else {
      activePop.innerHTML = items.map((m, idx) => {
        const isSel = m.id === cur;
        const isHi = idx === this.highlightIdx;
        return `<button type="button" class="cb-opt${isSel ? ' selected' : ''}${isHi ? ' hi' : ''}" data-cb-idx="${idx}" role="option" aria-selected="${isSel}">
          <span class="cb-id">${esc(m.id)}</span>
          ${m.name && m.name !== m.id ? `<span class="cb-name">${esc(m.name)}</span>` : ''}
          ${m.tag ? `<span class="cb-tag">${esc(m.tag)}</span>` : ''}
        </button>`;
      }).join('');
    }

    const r = this.wrap.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom - 12;
    const spaceAbove = r.top - 12;
    const placeAbove = spaceBelow < 200 && spaceAbove > spaceBelow;
    const maxH = Math.max(140, Math.min(320, placeAbove ? spaceAbove : spaceBelow));
    activePop.style.width = Math.max(r.width, 260) + 'px';
    activePop.style.maxHeight = maxH + 'px';
    activePop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - Math.max(r.width, 260) - 8)) + 'px';
    if (placeAbove) {
      activePop.style.top = 'auto';
      activePop.style.bottom = (window.innerHeight - r.top + 4) + 'px';
    } else {
      activePop.style.bottom = 'auto';
      activePop.style.top = (r.bottom + 4) + 'px';
    }

    activePop.querySelectorAll<HTMLButtonElement>('.cb-opt').forEach(btn => {
      btn.onpointerdown = e => {
        e.preventDefault();
        const idx = +(btn.dataset.cbIdx || -1);
        const item = this.visibleItems[idx];
        if (item) this.pick(item.id);
      };
    });

    const activeOpt = activePop.querySelector<HTMLElement>('.cb-opt.selected, .cb-opt.hi');
    if (activeOpt) activeOpt.scrollIntoView({ block: 'nearest' });
  }

  private pick(id: string): void {
    this.picking = true;
    try {
      this.input.value = id;
      closeActivePop();
      this.input.dispatchEvent(new Event('input', { bubbles: true }));
      this.input.dispatchEvent(new Event('change', { bubbles: true }));
      if (this.onSelect) this.onSelect(id);
      if (this.onChange) this.onChange(id);
    } finally {
      this.picking = false;
    }
  }

  private moveHighlight(delta: number): void {
    if (!activePop || !this.visibleItems.length) return;
    const n = this.visibleItems.length;
    this.highlightIdx = (this.highlightIdx + delta + n) % n;
    const opts = activePop.querySelectorAll<HTMLElement>('.cb-opt');
    opts.forEach((el, i) => el.classList.toggle('hi', i === this.highlightIdx));
    const cur = opts[this.highlightIdx];
    if (cur) cur.scrollIntoView({ block: 'nearest' });
  }

  private bind(): void {
    // 点击输入框或右侧箭头：始终展开全部候选模型（不按当前值过滤）
    this.input.addEventListener('pointerdown', () => {
      this.open(false);
    });
    this.input.addEventListener('click', () => {
      if (activeOwner !== this) this.open(false);
    });
    this.input.addEventListener('focus', () => {
      if (activeOwner !== this) this.open(false);
    });
    this.toggleBtn.addEventListener('click', e => {
      e.stopPropagation();
      if (activeOwner === this) closeActivePop();
      else {
        this.input.focus();
        this.open(false);
      }
    });
    // 只有用户主动键入时才按输入关键词过滤
    this.input.addEventListener('input', () => {
      if (this.picking) return;
      if (this.onChange) this.onChange(this.input.value.trim());
      if (activeOwner === this) {
        this.userTyping = true;
        this.renderList(true);
      }
    });
    this.input.addEventListener('blur', e => {
      if (activeOwner !== this) return;
      const rel = (e as FocusEvent).relatedTarget as Node | null;
      if (rel && ((activePop && activePop.contains(rel)) || this.wrap.contains(rel))) return;
      setTimeout(() => {
        if (activeOwner !== this) return;
        const ae = document.activeElement;
        if (ae && ((activePop && activePop.contains(ae)) || this.wrap.contains(ae))) return;
        closeActivePop();
      }, 0);
    });
    this.input.addEventListener('keydown', e => {
      if (e.key === 'Tab') {
        if (activeOwner === this) closeActivePop();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (activeOwner !== this) this.open(false);
        else this.moveHighlight(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (activeOwner !== this) this.open(false);
        else this.moveHighlight(-1);
      } else if (e.key === 'Enter') {
        if (activeOwner === this && this.highlightIdx >= 0 && this.visibleItems[this.highlightIdx]) {
          e.preventDefault();
          e.stopPropagation();
          this.pick(this.visibleItems[this.highlightIdx].id);
        }
      } else if (e.key === 'Escape') {
        if (activeOwner === this) {
          e.preventDefault();
          e.stopPropagation();
          closeActivePop();
        }
      }
    });
  }
}

export function attachCombobox(input: HTMLInputElement, opts: ComboboxOptions): ModelCombobox {
  const existing = registry.get(input);
  if (existing) return existing;
  return new ModelCombobox(input, opts);
}

export function getCombobox(input: HTMLInputElement | null): ModelCombobox | undefined {
  return input ? registry.get(input) : undefined;
}
