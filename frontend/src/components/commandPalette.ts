import { S } from '../core/state';
import { $, esc } from '../core/dom';

export interface CommandItem {
  id: string;
  group: '命令' | '课程' | '书籍' | '老师';
  title: string;
  sub?: string;
  keywords?: string;
  run: () => void;
}

export interface CommandPaletteDeps {
  libFiles: () => any[];
  kindOf: (it: any) => string;
  openPath: (p: string) => void;
  openSettings: (sec?: string) => void;
  openTaskCenter: () => void;
  switchView: (view: string) => void;
  openMentor: (mid: string) => void;
  toggleTheme: () => void;
  saveDoc: () => void;
  openPipeline: () => void;
  doClip: () => void;
  getMentors: () => any[];
}

let deps: CommandPaletteDeps | null = null;
let selectedIdx = 0;
let filtered: CommandItem[] = [];

function ensureDom(): HTMLDialogElement {
  let dlg = $<HTMLDialogElement>('#dlgCmdPalette');
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.id = 'dlgCmdPalette';
  dlg.className = 'dialog cmd-dlg';
  dlg.innerHTML = `
    <div class="cmd-wrap">
      <div class="cmd-input-row">
        <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input id="cmdSearchInput" type="text" placeholder="搜索课程、书籍、老师，或输入命令…（↑↓ 选择，Enter 执行，Esc 关闭）" autocomplete="off">
      </div>
      <div class="cmd-list" id="cmdList"></div>
    </div>
  `;
  document.body.appendChild(dlg);

  const input = $<HTMLInputElement>('#cmdSearchInput', dlg)!;
  input.addEventListener('input', () => {
    selectedIdx = 0;
    renderResults(input.value);
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length) {
        selectedIdx = (selectedIdx + 1) % filtered.length;
        syncHighlight();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length) {
        selectedIdx = (selectedIdx - 1 + filtered.length) % filtered.length;
        syncHighlight();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = filtered[selectedIdx];
      if (item) {
        dlg!.close();
        item.run();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      dlg!.close();
    }
  });
  dlg.addEventListener('pointerdown', e => {
    if (e.target === dlg) dlg!.close();
  });
  return dlg;
}

function buildItems(): CommandItem[] {
  if (!deps) return [];
  const list: CommandItem[] = [
    { id: 'cmd-tasks', group: '命令', title: '打开任务中心', sub: '查看正在运行和排队的整理任务', keywords: 'task queue 队列 后台', run: () => deps!.openTaskCenter() },
    { id: 'cmd-settings', group: '命令', title: '打开设置', sub: 'AI 服务、每项 AI 工作、Gemini 方案 A、外观', keywords: 'settings config gemini', run: () => deps!.openSettings() },
    { id: 'cmd-settings-tasks', group: '命令', title: '设置 → 每项 AI 工作（Gemini 推荐方案）', sub: '配置 10 项 AI 工作的模型与思考强度', keywords: 'ai_tasks gemini 方案a', run: () => deps!.openSettings('tasks') },
    { id: 'cmd-theme', group: '命令', title: '切换深色 / 浅色主题', sub: '在当前主题与浅色主题间切换', keywords: 'theme dark light', run: () => deps!.toggleTheme() },
    { id: 'cmd-view-course', group: '命令', title: '切换到「课程」视图', keywords: 'course video 课程', run: () => deps!.switchView('course') },
    { id: 'cmd-view-book', group: '命令', title: '切换到「书籍」视图', keywords: 'book pdf epub 书籍', run: () => deps!.switchView('book') },
    { id: 'cmd-view-mentor', group: '命令', title: '切换到「老师工作台」', keywords: 'mentor teacher 老师 圆桌', run: () => deps!.switchView('mentor') },
  ];

  if (S.doc) {
    const canClip = S.mode === 'book'
      ? (S.doc.chapters || []).some((c: any) => (c.md || '').trim())
      : (S.doc.segments || []).length > 0;
    list.push({ id: 'cmd-save', group: '命令', title: '保存当前文档', sub: 'Ctrl+S', keywords: 'save 保存', run: () => deps!.saveDoc() });
    if (canClip) {
      list.push({ id: 'cmd-clip', group: '命令', title: '剪藏到 Obsidian', sub: S.doc.title || '', keywords: 'clip obsidian 剪藏', run: () => deps!.doClip() });
    }
    if (S.mode !== 'book') {
      list.push({ id: 'cmd-pipeline', group: '命令', title: '一键整理当前课程', sub: S.doc.title || '', keywords: 'pipeline 整理', run: () => deps!.openPipeline() });
    }
  }

  for (const f of deps.libFiles()) {
    const isBook = deps.kindOf(f) === 'book';
    list.push({
      id: 'file-' + f.path,
      group: isBook ? '书籍' : '课程',
      title: f.name,
      sub: f.path,
      keywords: f.path,
      run: () => {
        deps!.switchView(isBook ? 'book' : 'course');
        deps!.openPath(f.path);
      },
    });
  }

  for (const m of deps.getMentors()) {
    list.push({
      id: 'mentor-' + m.id,
      group: '老师',
      title: m.name,
      sub: m.about || (m.distilled ? '已蒸馏' : '未蒸馏'),
      keywords: m.about || '',
      run: () => {
        deps!.switchView('mentor');
        deps!.openMentor(m.id);
      },
    });
  }
  return list;
}

function renderResults(rawQ: string): void {
  const host = $('#cmdList');
  if (!host) return;
  const q = rawQ.trim().toLowerCase();
  const all = buildItems();
  filtered = (q
    ? all.filter(it =>
        it.title.toLowerCase().includes(q)
        || (it.sub || '').toLowerCase().includes(q)
        || (it.keywords || '').toLowerCase().includes(q)
        || it.group.toLowerCase().includes(q)
      )
    : all
  ).slice(0, 60);

  if (selectedIdx >= filtered.length) selectedIdx = Math.max(0, filtered.length - 1);
  if (!filtered.length) {
    host.innerHTML = '<div class="cmd-empty">没有找到匹配的课程、书籍、老师或命令</div>';
    return;
  }

  host.innerHTML = filtered.map((it, idx) => `
    <button type="button" class="cmd-item${idx === selectedIdx ? ' active' : ''}" data-cmd-idx="${idx}">
      <span class="cmd-badge">${esc(it.group)}</span>
      <span class="cmd-main">
        <span class="cmd-title">${esc(it.title)}</span>
        ${it.sub ? `<span class="cmd-sub">${esc(it.sub)}</span>` : ''}
      </span>
    </button>
  `).join('');

  host.querySelectorAll<HTMLButtonElement>('.cmd-item').forEach(btn => {
    btn.onclick = () => {
      const idx = +(btn.dataset.cmdIdx ?? -1);
      const item = filtered[idx];
      if (item) {
        $<HTMLDialogElement>('#dlgCmdPalette')?.close();
        item.run();
      }
    };
  });
}

function syncHighlight(): void {
  const host = $('#cmdList');
  if (!host) return;
  const items = host.querySelectorAll<HTMLElement>('.cmd-item');
  items.forEach((el, idx) => el.classList.toggle('active', idx === selectedIdx));
  const cur = items[selectedIdx];
  if (cur) cur.scrollIntoView({ block: 'nearest' });
}

export function initCommandPalette(d: CommandPaletteDeps): void {
  deps = d;
}

export function openCommandPalette(): void {
  if (document.querySelector('dialog[open]')) return;
  const dlg = ensureDom();
  const input = $<HTMLInputElement>('#cmdSearchInput', dlg)!;
  input.value = '';
  selectedIdx = 0;
  renderResults('');
  dlg.showModal();
  setTimeout(() => input.focus(), 20);
}
