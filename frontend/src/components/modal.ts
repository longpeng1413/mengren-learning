import { $ } from '../core/dom';

export interface ModalOptions {
  title?: string;
  okText?: string;
  cancelText?: string;
  danger?: boolean;
  placeholder?: string;
}

type QueueItem = {
  kind: 'confirm' | 'prompt' | 'alert';
  message: string;
  defaultValue?: string;
  opts?: ModalOptions;
  resolve: (v: any) => void;
};

const queue: QueueItem[] = [];
let active = false;

function ensureModalDom(): HTMLDialogElement {
  let dlg = $<HTMLDialogElement>('#dlgModal');
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.id = 'dlgModal';
  dlg.className = 'dialog modal-dlg';
  dlg.innerHTML = `
    <form method="dialog" id="modalForm">
      <h2 id="modalTitle">提示</h2>
      <div class="modal-msg" id="modalMsg"></div>
      <div class="field" id="modalInputWrap" hidden>
        <input id="modalInput" type="text" autocomplete="off">
      </div>
      <div class="dialog-btns">
        <button type="button" class="btn" id="modalCancel">取消</button>
        <button type="submit" class="btn primary" id="modalOk">确定</button>
      </div>
    </form>
  `;
  document.body.appendChild(dlg);
  return dlg;
}

function pump(): void {
  if (active || !queue.length) return;
  active = true;
  const item = queue.shift()!;
  const dlg = ensureModalDom();
  const titleEl = $('#modalTitle', dlg)!;
  const msgEl = $('#modalMsg', dlg)!;
  const wrapEl = $('#modalInputWrap', dlg)!;
  const inputEl = $<HTMLInputElement>('#modalInput', dlg)!;
  const cancelBtn = $<HTMLButtonElement>('#modalCancel', dlg)!;
  const okBtn = $<HTMLButtonElement>('#modalOk', dlg)!;
  const form = $<HTMLFormElement>('#modalForm', dlg)!;

  titleEl.textContent = item.opts?.title || (item.kind === 'prompt' ? '请输入' : item.kind === 'alert' ? '提示' : '请确认');
  msgEl.textContent = item.message;
  okBtn.textContent = item.opts?.okText || '确定';
  okBtn.className = 'btn ' + (item.opts?.danger ? 'danger' : 'primary');
  cancelBtn.textContent = item.opts?.cancelText || '取消';
  cancelBtn.hidden = item.kind === 'alert';

  if (item.kind === 'prompt') {
    wrapEl.hidden = false;
    inputEl.value = item.defaultValue || '';
    inputEl.placeholder = item.opts?.placeholder || '';
  } else {
    wrapEl.hidden = true;
    inputEl.value = '';
  }

  const finish = (val: any) => {
    form.onsubmit = null;
    cancelBtn.onclick = null;
    dlg.oncancel = null;
    if (dlg.open) dlg.close();
    active = false;
    item.resolve(val);
    pump();
  };

  form.onsubmit = e => {
    e.preventDefault();
    if (item.kind === 'prompt') finish(inputEl.value);
    else if (item.kind === 'confirm') finish(true);
    else finish(undefined);
  };
  cancelBtn.onclick = () => {
    finish(item.kind === 'prompt' ? null : false);
  };
  dlg.oncancel = e => {
    e.preventDefault();
    finish(item.kind === 'prompt' ? null : false);
  };

  if (!dlg.open) dlg.showModal();
  if (item.kind === 'prompt') {
    setTimeout(() => {
      inputEl.focus();
      inputEl.select();
    }, 20);
  } else {
    setTimeout(() => okBtn.focus(), 20);
  }
}

export function showConfirm(message: string, opts: ModalOptions = {}): Promise<boolean> {
  return new Promise(resolve => {
    queue.push({ kind: 'confirm', message, opts, resolve });
    pump();
  });
}

export function showPrompt(message: string, defaultValue = '', opts: ModalOptions = {}): Promise<string | null> {
  return new Promise(resolve => {
    queue.push({ kind: 'prompt', message, defaultValue, opts, resolve });
    pump();
  });
}

export function showAlert(message: string, opts: ModalOptions = {}): Promise<void> {
  return new Promise(resolve => {
    queue.push({ kind: 'alert', message, opts, resolve });
    pump();
  });
}
