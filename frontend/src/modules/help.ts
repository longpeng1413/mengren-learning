import { $, $$, esc } from '../core/dom';
import { cueToolsHTML } from './subtitles';

const HELP_FACE: Record<string, string> = {
  btnDoubts: '存疑 N',
  btnSummary: '生成课程重点',
  btnTerms: '新术语 N',
  btnEditSummary: '编辑',
  btnSave: '保存',
};
const HELP_TIP: Record<string, string> = {
  btnSave: '保存（Ctrl+S；改了会自动保存）',
};

function sumToolsHTML(tpl: string): string {
  if (tpl === 'sum-head') {
    return `<button data-st="edit" title="修改这一条">编辑</button>
      <button data-st="up" title="上移">↑</button><button data-st="down" title="下移">↓</button>
      <button data-st="merge" title="合并到上一条">合并</button>
      <button data-st="del" title="删除">✕</button>`;
  }
  return `<button data-st="edit" title="修改这一条">编辑</button>
    <button data-st="up" title="上移">↑</button><button data-st="down" title="下移">↓</button>
    <button data-st="merge" title="合并到上一条">合并</button>
    <button data-st="del" title="删除">✕</button>`;
}

function fillHelpBtns(box: HTMLElement): void {
  let els: HTMLElement[];
  if (box.dataset.tpl) {
    const tmp = document.createElement('div');
    tmp.innerHTML = box.dataset.tpl === 'cue' ? cueToolsHTML() : sumToolsHTML(box.dataset.tpl);
    els = [...tmp.children] as HTMLElement[];
  } else {
    const row = $(box.dataset.from!);
    els = row
      ? $$(':scope > .search, :scope > .btn, :scope > label, :scope > .menu-wrap > .btn', row).filter(el => el.id !== 'loopHint')
      : [];
  }
  box.innerHTML = '<table>' + els.map(el => {
    const search = el.matches('.search');
    const tip = search ? '搜索字幕（Enter 跳到下一个）' : HELP_TIP[el.id] || el.title;
    if (!tip) return '';
    const icon = el.querySelector('svg, b.aa');
    const text = HELP_FACE[el.id] || [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    const face = (icon ? icon.outerHTML : '') + (search ? '' : esc(text));
    return `<tr><td><span class="btn small hb-face${el.classList.contains('switch') ? ' hb-switch' : ''}">${face}</span></td><td>${esc(tip)}</td></tr>`;
  }).join('') + '</table>';
}

export function showHelp(sec: string): void {
  $$('#helpNav [data-h]').forEach(b => b.classList.toggle('active', b.dataset.h === sec));
  $$('#helpBody section').forEach(el => { (el as HTMLElement).hidden = el.dataset.h !== sec; });
  $$(`#helpBody section[data-h="${sec}"] .help-btns`).forEach(fillHelpBtns);
  const body = $('#helpBody');
  if (body) body.scrollTop = 0;
}

export function openHelp(sec?: string): void {
  const dlg = $<HTMLDialogElement>('#dlgHelp');
  if (!dlg) return;
  dlg.classList.toggle('help-focus', !!sec);
  showHelp(sec || 'start');
  dlg.showModal();
}

export function bindHelp(): void {
  $('#btnHelpTop')?.addEventListener('click', () => openHelp());
  $('#btnHelp2')?.addEventListener('click', () => openHelp());
  $('#btnHelp')?.addEventListener('click', () => openHelp('area-subs'));
  $('#btnAiHelp')?.addEventListener('click', () => openHelp('area-sum'));
  $('#helpClose')?.addEventListener('click', () => $<HTMLDialogElement>('#dlgHelp')?.close());
  $('#helpFull')?.addEventListener('click', () => {
    $('#dlgHelp')?.classList.remove('help-focus');
    showHelp('start');
  });
  $('#helpNav')?.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-h]');
    if (b) showHelp(b.dataset.h!);
  });
  $('#dlgHelp')?.addEventListener('click', e => {
    const go = (e.target as HTMLElement).closest<HTMLElement>('[data-help-go]');
    if (go) showHelp(go.dataset.helpGo!);
  });
}
