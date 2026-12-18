import { S } from '../core/state';
import { $, $$, esc, mb } from '../core/dom';
import { api } from '../core/api';
import { renderPlainMarkdown } from '../core/markdown';
import { GEMINI_PLAN_A, geminiSupportsThinking, geminiSupportsXHigh, setCachedModels } from '../core/modelCache';
import { attachCombobox, closeActiveCombobox, getCombobox, refreshComboboxProvider } from '../components/combobox';
import { showConfirm } from '../components/modal';
import { fail, toast } from '../components/toast';
import { applyLayout, applyLook, keepLayout, renderThemePickers } from './theme';

export interface SettingsBridge {
  renderLibrary: () => void;
  updateButtons: () => void;
}

let bridge: SettingsBridge | null = null;
let editingTeacher: string | null = null;
let chatgptPoll: any = null;
let codexPoll: any = null;

const EFFORT_NAMES: Record<string, string> = {
  '': '默认',
  none: '不思考',
  low: '低',
  medium: '中',
  high: '高',
  xhigh: '很高',
  max: '最高',
};

const getPath = (obj: any, path: string) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

function setPath(obj: any, path: string, val: any): void {
  const ks = path.split('.');
  let o = obj;
  ks.slice(0, -1).forEach(k => { o[k] = o[k] || {}; o = o[k]; });
  o[ks[ks.length - 1]] = val;
}

export const teacherById = (id: string) => S.teachers.find((t: any) => t.id === id);

export function teacherOptions(cur: string, none = '不指定'): string {
  return `<option value="">${none}</option>`
    + S.teachers.map((t: any) => `<option value="${t.id}" ${t.id === cur ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
}

export function renderTeacherSelect(): void {
  const chip = $('#teacherChip');
  const sel = $<HTMLSelectElement>('#teacherSelect');
  if (!chip || !sel) return;
  if (!S.doc || S.mode === 'book') { chip.hidden = true; return; }
  chip.hidden = false;
  sel.innerHTML = teacherOptions(S.doc.teacher || '', '未指定老师 / 术语表') + '<option value="__manage">管理老师和术语表…</option>';
}

function providerReady(name: string): boolean {
  const p = S.settings.providers[name] || {};
  return !!p.has_key && !!p.chat_model;
}

export function fillProviderSelects(): void {
  $$<HTMLSelectElement>('.provider-select').forEach(sel => {
    const cur = getPath(S.settings, sel.dataset.k!);
    sel.innerHTML = S.chatProviders.map(p => `<option value="${p}" ${p === cur ? 'selected' : ''}>${esc(S.providerNames[p])}${providerReady(p) ? '　· ' + esc(S.settings.providers[p].chat_model) : '　（未设置）'}</option>`).join('');
  });
}

function markNav(): void {
  const P = S.settings.providers;
  const ready: Record<string, boolean> = {
    codex: P.codex.has_key || (P.chatgpt || {}).has_key,
    claude: P.claude.has_key,
    gemini: P.gemini.has_key,
    deepseek: P.deepseek.has_key,
    ark: P.ark.has_key,
    siliconflow: P.siliconflow.has_key,
    openai: P.openai.has_key,
    doubao: P.doubao.has_key,
    youdao: !!P.youdao?.has_key,
    teachers: S.teachers.length > 0,
  };
  $$('#settingsNav button').forEach(b => {
    b.querySelector('.state')?.remove();
    const sec = b.dataset.sec!;
    if (ready[sec]) b.insertAdjacentHTML('beforeend', `<span class="state">${sec === 'teachers' ? S.teachers.length : '✓'}</span>`);
  });
}

export function showSection(sec: string): void {
  $$('#settingsNav button').forEach(b => b.classList.toggle('active', b.dataset.sec === sec));
  $$('#settingsBody section').forEach(el => { (el as HTMLElement).hidden = el.dataset.sec !== sec; });
}

export async function refreshSettingsOnly(): Promise<void> {
  const prev = S.settings;
  const d = await api('settings');
  S.settings = d.settings;
  keepLayout(prev);
  S.doubaoModels = d.doubao_models || {};
  S.doubaoOrder = d.doubao_order || [];
  S.chatProviders = d.chat_providers;
  S.providerNames = d.provider_names;
  S.teachers = d.teachers;
  S.defaultTemplate = d.default_template;
  S.aiTasks = d.ai_tasks || [];
  S.efforts = d.efforts || [''];
  S.effortProviders = d.effort_providers || [];
  S.geminiPlanA = d.gemini_plan_a || GEMINI_PLAN_A;
}

export async function loadSettings(): Promise<void> {
  await refreshSettingsOnly();
  applyLook();
  applyLayout();
  renderTeacherSelect();
}

function asrModelCbProvider(p: string): string {
  return ({ local: 'local_asr', gemini: 'gemini_asr', openai: 'openai_asr', siliconflow: 'siliconflow_asr' } as Record<string, string>)[p] || '';
}

function syncDefaultAsrModelFields(dlg: HTMLElement): void {
  for (const [selKey, fieldId, inputKey] of [
    ['asr_en', '#asrEnModelField', 'asr_en_model'],
    ['asr_zh', '#asrZhModelField', 'asr_zh_model'],
  ] as Array<[string, string, string]>) {
    const sel = $<HTMLSelectElement>(`[data-k="${selKey}"]`, dlg);
    const field = $(fieldId, dlg);
    const inp = $<HTMLInputElement>(`[data-k="${inputKey}"]`, dlg);
    if (!sel || !field || !inp) continue;
    field.hidden = sel.value === 'doubao';
  }
}

function initProviderComboboxes(): void {
  const dlg = $('#dlgSettings');
  if (!dlg) return;
  const map: Array<[string, string]> = [
    ['providers.siliconflow.asr_model', 'siliconflow_asr'],
    ['providers.siliconflow.chat_model', 'siliconflow'],
    ['providers.openai.asr_model', 'openai_asr'],
    ['providers.openai.chat_model', 'openai'],
    ['providers.chatgpt.chat_model', 'chatgpt'],
    ['providers.codex.chat_model', 'codex'],
    ['providers.claude.chat_model', 'claude'],
    ['providers.gemini.chat_model', 'gemini'],
    ['providers.gemini.asr_model', 'gemini_asr'],
    ['providers.deepseek.chat_model', 'deepseek'],
    ['providers.ark.chat_model', 'ark'],
  ];
  for (const [k, prov] of map) {
    const input = $<HTMLInputElement>(`[data-k="${k}"]`, dlg);
    if (input) attachCombobox(input, { provider: prov });
  }
  for (const [selKey, inputKey] of [['asr_en', 'asr_en_model'], ['asr_zh', 'asr_zh_model']] as Array<[string, string]>) {
    const sel = $<HTMLSelectElement>(`[data-k="${selKey}"]`, dlg);
    const inp = $<HTMLInputElement>(`[data-k="${inputKey}"]`, dlg);
    if (sel && inp) {
      attachCombobox(inp, { provider: () => asrModelCbProvider(sel.value) });
      sel.onchange = () => {
        inp.value = '';
        syncDefaultAsrModelFields(dlg);
      };
    }
  }
  syncDefaultAsrModelFields(dlg);
}

function syncSecretInputs(dlg: HTMLElement, s: any): void {
  $$<HTMLInputElement>('[data-secret]', dlg).forEach(el => {
    const v = getPath(s, el.dataset.k!);
    if (el.dataset.ph0 === undefined) el.dataset.ph0 = el.placeholder;
    el.value = '';
    delete el.dataset.cleared;
    el.placeholder = v ? `已保存（${v}），直接粘贴新密钥可替换，留空不变` : el.dataset.ph0;
  });
}

export function openSettings(section?: string): void {
  const dlg = $<HTMLDialogElement>('#dlgSettings') as any;
  const s = S.settings;
  dlg._draft = { theme: s.theme, accent: s.accent };
  renderThemePickers(s.theme || 'dark', s.accent || '#e8b04a');
  fillProviderSelects();
  $$<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[data-k]', dlg).forEach(el => {
    if (el.classList.contains('provider-select') || el.hasAttribute('data-secret')) return;
    const v = getPath(s, el.dataset.k!);
    if ((el as HTMLInputElement).type === 'checkbox') (el as HTMLInputElement).checked = !!v;
    else el.value = v ?? '';
  });
  syncSecretInputs(dlg, s);
  initProviderComboboxes();
  $<HTMLTextAreaElement>('#summaryTemplate')!.value = s.summary_template || S.defaultTemplate;
  const p = s.providers.doubao;
  $$<HTMLInputElement>('input[name=dbAuth]').forEach(r => { r.checked = r.value === (p.app_id && !p.key ? 'old' : 'new'); });
  refreshDoubaoFields();
  renderDoubaoAccounts();
  renderCodexBox();
  $('#codexPaste')!.hidden = true;
  renderChatgptBox();
  $('#chatgptPaste')!.hidden = true;
  renderAiTasks();
  renderLocalAsr();
  renderTeacherList(S.teachers[0] && S.teachers[0].id);
  $$('.test-result', dlg).forEach(el => { el.textContent = ''; el.className = 'test-result'; });
  markNav();
  showSection(section || 'look');
  api('about').then(a => {
    $('#aboutVersion')!.textContent = a.version || '开发版';
    $('#aboutLog')!.textContent = a.log_dir;
    $('#aboutData')!.textContent = a.data_dir;
    $('#aboutCache')!.textContent = a.cache_dir;
    $('#aboutCacheSize')!.textContent = mb(a.cache);
    $('#aboutRoot')!.textContent = a.storage_root + (a.storage_custom ? '' : '（软件所在文件夹）');
    $<HTMLButtonElement>('#btnStorageReset')!.disabled = !a.storage_custom;
  }).catch(() => {});
  dlg.showModal();
}

function refreshDoubaoFields(): void {
  const auth = $<HTMLInputElement>('input[name=dbAuth]:checked')?.value || 'new';
  $$('[data-auth]').forEach(el => { (el as HTMLElement).hidden = el.dataset.auth !== auth; });
}

function doubaoAccountName(id: string): string {
  const p = S.settings.providers.doubao;
  if (id === 'main') return p.name || '账号 1';
  const k = (p.more_keys || []).findIndex((a: any) => a.id === id);
  return k < 0 ? '（已删除的账号）' : (p.more_keys[k].name || `账号 ${k + 2}`);
}

export function dbAccts(): Array<{ id: string; name: string }> {
  const p = S.settings.providers.doubao;
  const list: Array<{ id: string; name: string }> = [];
  if (p.has_key) list.push({ id: 'main', name: p.name || '账号 1' });
  (p.more_keys || []).forEach((a: any, i: number) => {
    if (a.has_key || a.key) list.push({ id: a.id, name: a.name || `账号 ${i + 2}` });
  });
  return list;
}

const dbAcctNow = () => S.settings.providers.doubao.pick_account || 'auto';

export function fillDbPickers(modelSel: HTMLSelectElement, acctSel: HTMLSelectElement): void {
  const p = S.settings.providers.doubao;
  const def = p.pick && S.doubaoModels[p.pick] ? S.doubaoModels[p.pick].short : '自动换模型';
  modelSel.innerHTML = `<option value="auto">按设置（${esc(def)}）</option>`
    + Object.keys(S.doubaoModels).map(k => `<option value="${k}">${esc(S.doubaoModels[k].name)}</option>`).join('');
  const accts = dbAccts();
  const field = acctSel.closest('.field');
  if (field) (field as HTMLElement).hidden = accts.length <= 1;
  acctSel.innerHTML = `<option value="auto">按设置（${dbAcctNow() === 'auto' ? '自动换账号' : esc(doubaoAccountName(dbAcctNow()))}）</option>`
    + accts.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');
}

function dbRowHTML(a: any, n: number): string {
  return `<div class="key-row db-acct" data-id="${esc(a.id || '')}">
    <input class="db-name" value="${esc(a.name || '')}" placeholder="账号 ${n}">
    <input class="db-key" value="" placeholder="${a.key ? `已保存（${esc(a.key)}），留空表示不修改` : '这个账号的 API Key'}">
    <button class="btn small" data-db-del title="删掉这个账号">删除</button></div>`;
}

export function renderDoubaoAccounts(): void {
  const p = S.settings.providers.doubao;
  const pick = p.pick || '';
  $('#doubaoOrder')!.innerHTML = `<div class="label strong">生成字幕用哪种模型</div>
    <label class="check"><input type="radio" name="dbPick" value="" ${pick ? '' : 'checked'}> <b>自动</b>：按下面的顺序用，额度用完换下一个</label>
    <ol>${Object.keys(S.doubaoModels).map(k => `<li><label class="check"><input type="radio" name="dbPick" value="${k}" ${pick === k ? 'checked' : ''}> 只用 <b>${esc(S.doubaoModels[k].name)}</b>：${esc(S.doubaoModels[k].note)}</label></li>`).join('')}</ol>
    ${dbAccts().length > 1 ? `<div class="label strong">用哪个账号</div>
    <label class="check"><input type="radio" name="dbAcct" value="" ${dbAcctNow() === 'auto' ? 'checked' : ''}> <b>自动</b>：从${esc(dbAccts()[0].name)}开始，额度用完换下一个</label>
    ${dbAccts().map(a => `<label class="check"><input type="radio" name="dbAcct" value="${esc(a.id)}" ${dbAcctNow() === a.id ? 'checked' : ''}> 只用 <b>${esc(a.name)}</b></label>`).join('')}` : ''}`;
  $('#dbMore')!.innerHTML = (p.more_keys || []).map((a: any, i: number) => dbRowHTML(a, i + 2)).join('');
  const spent = Object.entries(p.spent || {});
  $('#dbSpent')!.innerHTML = spent.length ? `<div class="label strong">额度用完了的</div>${spent.map(([k, day]) => {
    const [id, m] = k.split('|');
    return `<div class="db-spent"><span>${esc(doubaoAccountName(id))} · ${esc((S.doubaoModels[m] || {}).short || m)}：${esc(day)} 用完</span>
      <button class="btn small" data-db-revive="${esc(k)}">重新启用</button></div>`;
  }).join('')}` : '';
}

async function reviveDoubao(key: string): Promise<void> {
  const spent = Object.assign({}, S.settings.providers.doubao.spent || {});
  delete spent[key];
  try {
    const r = await api('settings', { settings: { providers: { doubao: { spent } } } });
    S.settings.providers.doubao.spent = r.settings.providers.doubao.spent;
    renderDoubaoAccounts();
    toast('已重新启用，下次识别会先试它');
  } catch (e) { fail(e); }
}

export function collectSettings(): Record<string, any> {
  const dlg = $('#dlgSettings') as any;
  const patch: Record<string, any> = { theme: dlg._draft.theme, accent: dlg._draft.accent };
  $$<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[data-k]', dlg).forEach(el => {
    let v: any;
    if ((el as HTMLInputElement).type === 'checkbox') v = (el as HTMLInputElement).checked;
    else if ((el as HTMLInputElement).type === 'number') v = Number(el.value) || 0;
    else v = el.value.trim();
    if (el.hasAttribute('data-secret')) {
      if (v) delete el.dataset.cleared;
      else if (el.dataset.cleared) v = null;
      else return;
    }
    setPath(patch, el.dataset.k!, v);
  });
  if (patch.summary_template && patch.summary_template.trim() === S.defaultTemplate.trim()) patch.summary_template = '';
  if ($<HTMLInputElement>('input[name=dbAuth]:checked')?.value === 'old') setPath(patch, 'providers.doubao.key', null);
  const dbPick = $<HTMLInputElement>('input[name=dbPick]:checked');
  if (dbPick) setPath(patch, 'providers.doubao.pick', dbPick.value);
  const dbAcct = $<HTMLInputElement>('input[name=dbAcct]:checked');
  if (dbAcct) setPath(patch, 'providers.doubao.pick_account', dbAcct.value);
  setPath(patch, 'providers.doubao.more_keys', $$('#dbMore .db-acct').map(r => ({
    id: r.dataset.id,
    name: $<HTMLInputElement>('.db-name', r)!.value.trim(),
    key: $<HTMLInputElement>('.db-key', r)!.value.trim(),
  })).filter(a => a.id || a.key));

  const tasks: Record<string, any> = {};
  $$('#aiTaskTable .ai-task[data-task]').forEach(r => {
    tasks[r.dataset.task!] = {
      provider: $<HTMLSelectElement>('.at-prov', r)!.value,
      model: $<HTMLInputElement>('.at-model', r)!.value.trim(),
      effort: $<HTMLSelectElement>('.at-effort', r)!.value,
    };
  });
  if (Object.keys(tasks).length) {
    patch.ai_tasks = tasks;
    for (const [slot, task] of [['chat', 'summary'], ['correct', 'correct'], ['translate', 'translate']]) {
      if (tasks[task] && tasks[task].provider) patch[slot] = tasks[task].provider;
    }
  }
  return patch;
}

export async function saveSettings(close = true): Promise<boolean> {
  if (teacherFormDirty() && !(await saveTeacher())) return false;
  try {
    const prev = S.settings;
    const r = await api('settings', { settings: collectSettings() });
    S.settings = r.settings;
    keepLayout(prev);
    applyLook();
    applyLayout();
    bridge?.renderLibrary();
    markNav();
    if (close) $<HTMLDialogElement>('#dlgSettings')!.close();
    else {
      syncSecretInputs($('#dlgSettings')!, S.settings);
      renderAiTasks();
    }
    if (close) toast('设置已保存');
    return true;
  } catch (e) { fail(e); return false; }
}

function currentProviderDefaultModel(prov: string): string {
  const formVal = $<HTMLInputElement>(`#dlgSettings [data-k="providers.${prov}.chat_model"]`)?.value.trim();
  return formVal || (S.settings.providers?.[prov]?.chat_model || '');
}

function updateEffortOptionsForRow(row: HTMLElement): void {
  const prov = $<HTMLSelectElement>('.at-prov', row)!.value;
  const model = $<HTMLInputElement>('.at-model', row)!.value.trim();
  const eff = $<HTMLSelectElement>('.at-effort', row)!;
  const canEffort = (S.effortProviders || []).includes(prov);
  eff.disabled = !canEffort;

  if (!canEffort) {
    eff.value = '';
    eff.title = '这个服务不能设思考强度，按它自己的默认';
    return;
  }

  const isGemini = prov === 'gemini';
  const effectiveModel = model || currentProviderDefaultModel(prov);
  const supThink = !isGemini || geminiSupportsThinking(effectiveModel);
  const supXHigh = !isGemini || geminiSupportsXHigh(effectiveModel);

  $$<HTMLOptionElement>('option', eff).forEach(opt => {
    const base = EFFORT_NAMES[opt.value] || opt.value;
    if (isGemini && !supThink && opt.value) {
      opt.textContent = `${base}（此旧模型不发送）`;
    } else if (isGemini && !supXHigh && (opt.value === 'xhigh' || opt.value === 'max')) {
      opt.textContent = `${base}（自动按高）`;
    } else {
      opt.textContent = base;
    }
  });

  if (isGemini) {
    eff.title = !supThink
      ? '当前选择的旧版 Gemini 模型不支持 thinkingLevel，将自动忽略思考强度'
      : supXHigh
        ? 'Gemini 4 Neon / Hydrogen 支持 低 / 中 / 高 / 极高（max 映射为 xhigh）'
        : '此 Gemini 模型最高支持到「高」，选「很高/最高」时自动按「高」发送';
  } else {
    eff.title = '思考越多越费额度，不一定更准';
  }
}

export function renderAiTasks(): void {
  closeActiveCombobox();
  const s = S.settings;
  const table = $('#aiTaskTable')!;
  table.innerHTML = `<div class="ai-task head"><span>工作</span><span>服务</span><span>模型（留空 = 用服务的默认模型）</span><span>思考强度</span></div>`
    + S.aiTasks.map(t => {
      const own = (s.ai_tasks || {})[t.id] || {};
      const isCue = t.id === 'cue_translate';
      const prov = isCue ? (own.provider || '') : (own.provider || s[t.slot] || '');
      const provs = (t.id === 'translate' || isCue) ? [...S.chatProviders, 'youdao'] : S.chatProviders;
      const headOpt = isCue ? `<option value="" ${!prov ? 'selected' : ''}>跟随「翻译（英文课）」</option>` : '';
      return `<div class="ai-task" data-task="${t.id}"><span class="at-name">${esc(t.name)}</span>
        <select class="at-prov">${headOpt}${provs.map(p => `<option value="${p}" ${p === prov ? 'selected' : ''}>${esc(S.providerNames[p])}${(s.providers[p] || {}).has_key ? '' : '（未设置）'}</option>`).join('')}</select>
        <span class="key-row"><input class="at-model" value="${esc(own.model || '')}"><button class="btn small at-list" title="向这个服务取模型列表">列表</button></span>
        <select class="at-effort">${S.efforts.map(e => `<option value="${e}" ${e === (own.effort || '') ? 'selected' : ''}>${EFFORT_NAMES[e] || e}</option>`).join('')}</select></div>`;
    }).join('');

  $$('#aiTaskTable .ai-task[data-task]').forEach(r => {
    const modelInput = $<HTMLInputElement>('.at-model', r)!;
    const provSel = $<HTMLSelectElement>('.at-prov', r)!;
    const effSel = $<HTMLSelectElement>('.at-effort', r)!;
    const listBtn = $<HTMLButtonElement>('.at-list', r)!;

    const cb = attachCombobox(modelInput, {
      provider: () => provSel.value,
      onChange: () => updateEffortOptionsForRow(r),
    });

    const sync = () => {
      const p = provSel.value;
      const isFollow = r.dataset.task === 'cue_translate' && !p;
      const isYoudao = p === 'youdao';
      modelInput.disabled = isFollow || isYoudao;
      listBtn.disabled = isFollow || isYoudao;
      if (isFollow) {
        modelInput.value = '';
        modelInput.placeholder = '跟随「翻译（英文课）」的设置';
        effSel.disabled = true;
        effSel.value = '';
        effSel.title = '跟随「翻译（英文课）」的设置';
        return;
      }
      if (isYoudao) {
        modelInput.value = '';
        modelInput.placeholder = '有道文本翻译（无需模型）';
      } else {
        const defModel = currentProviderDefaultModel(p);
        modelInput.placeholder = defModel ? `默认：${defModel}` : '这个服务还没选默认模型';
      }
      updateEffortOptionsForRow(r);
      if (effSel.disabled) effSel.value = '';
    };
    sync();

    provSel.onchange = () => {
      modelInput.value = '';
      sync();
    };
    listBtn.onclick = async () => {
      const p = provSel.value;
      if (p === 'youdao') return;
      try {
        const { models } = await api('models', { provider: p });
        cb.setModels(models);
        refreshComboboxProvider(p);
        toast(`取到 ${models.length} 个模型，已缓存到本地`);
        modelInput.focus();
        cb.open(false);
      } catch (e) { fail(e); }
    };
  });
}

async function applyGeminiPlanA(): Promise<void> {
  const gemKeyEl = $<HTMLInputElement>('[data-k="providers.gemini.key"]');
  const savedGemKey = !!S.settings?.providers?.gemini?.has_key && gemKeyEl?.dataset.cleared !== '1';
  const typedGemKey = !!gemKeyEl?.value.trim();
  const hasGeminiKey = savedGemKey || typedGemKey;
  const msg = (hasGeminiKey ? '' : '提示：当前尚未填写 Gemini API Key（可先套用配置，稍后去左侧「AI 服务 → Gemini」填写 Key）。\n\n')
    + '确认将「每项 AI 工作」全部 11 项切换为 2026-12 Gemini 推荐方案 A？\n'
    + '• AI 校对 / 找新术语：gemini-4-hydrogen（低 / 中思考）\n'
    + '• 翻译：gemini-3.8-flash（低思考）\n'
    + '• 字幕单句重译：gemini-3.5-flash-lite（低思考）\n'
    + '• 课程重点 / 查漏 / 书籍整理 / 蒸馏：gemini-4-carbon（高思考）\n'
    + '• 课程对话 / 书对话 / 老师圆桌：gemini-4-neon（高思考）\n\n'
    + '套用后仅填入表单，点击下方「保存设置」才正式生效。';

  const ok = await showConfirm(msg, { title: '一键套用 Gemini 推荐方案', okText: '确认套用' });
  if (!ok) return;

  const defGeminiModel = currentProviderDefaultModel('gemini');
  const plan = S.geminiPlanA && Object.keys(S.geminiPlanA).length ? S.geminiPlanA : GEMINI_PLAN_A;
  $$('#aiTaskTable .ai-task[data-task]').forEach(r => {
    const id = r.dataset.task!;
    const spec = plan[id];
    if (!spec) return;
    const provSel = $<HTMLSelectElement>('.at-prov', r)!;
    const modelInput = $<HTMLInputElement>('.at-model', r)!;
    const listBtn = $<HTMLButtonElement>('.at-list', r)!;
    const effSel = $<HTMLSelectElement>('.at-effort', r)!;
    provSel.value = spec.provider;
    modelInput.disabled = false;
    listBtn.disabled = false;
    modelInput.value = spec.model;
    modelInput.placeholder = defGeminiModel ? `默认：${defGeminiModel}` : '这个服务还没选默认模型';
    updateEffortOptionsForRow(r);
    effSel.value = spec.effort;
  });
  toast('已填入 Gemini 推荐方案 A，点右下角「保存设置」生效', { ms: 6000 });
}

function renderChatgptBox(): void {
  const acc = (S.settings.providers.chatgpt || {}).account;
  $('#chatgptBox')!.innerHTML = acc
    ? `<div class="who">✓ 已登录：<b>${esc(acc.email || 'ChatGPT 账号')}</b>${acc.plan ? `（${esc(acc.plan)}）` : ''}</div><button class="btn small" id="chatgptLogout">退出登录</button>`
    : `<div class="who muted">还没有登录</div><button class="btn small primary" id="chatgptLogin">用 ChatGPT 账号登录</button>`;
  const lo = $('#chatgptLogout');
  const li = $('#chatgptLogin');
  if (lo) lo.onclick = async () => { await api('chatgpt_logout'); await refreshSettingsOnly(); renderChatgptBox(); renderAiTasks(); toast('已退出官方登录'); };
  if (li) li.onclick = chatgptLogin;
}

async function chatgptLogin(): Promise<void> {
  try {
    await api('chatgpt_login');
    $('#chatgptPaste')!.hidden = false;
    $<HTMLInputElement>('#chatgptUrl')!.value = '';
    clearInterval(chatgptPoll);
    const t0 = Date.now();
    chatgptPoll = setInterval(async () => {
      if (!$<HTMLDialogElement>('#dlgSettings')!.open || Date.now() - t0 > 600000) { clearInterval(chatgptPoll); return; }
      try { const r = await api('chatgpt_finish', {}); if (r.status === 'done') chatgptDone(r); } catch (e) { clearInterval(chatgptPoll); fail(e); }
    }, 2000);
  } catch (e) { fail(e); }
}

async function chatgptDone(r: any): Promise<void> {
  clearInterval(chatgptPoll);
  $('#chatgptPaste')!.hidden = true;
  await refreshSettingsOnly();
  renderChatgptBox();
  renderAiTasks();
  toast(`ChatGPT 官方登录成功：${r.email || ''}` + (r.switched ? `，${r.switched} 项工作已经换成官方登录` : ''));
  const input = $<HTMLInputElement>('[data-k="providers.chatgpt.chat_model"]');
  if (input && !input.value) {
    try {
      const { models } = await api('models', { provider: 'chatgpt' });
      setCachedModels('chatgpt', models);
      if (models[0]) { input.value = models[0].id; await saveSettings(false); toast('已选择默认模型 ' + models[0].id); }
    } catch (e) { fail(e); }
  }
}

function renderCodexBox(): void {
  const acc = (S.settings.providers.codex || {}).account;
  $('#codexBox')!.innerHTML = acc
    ? `<div class="who">✓ 已登录：<b>${esc(acc.email || 'ChatGPT 账号')}</b>${acc.plan ? `（${esc(acc.plan)}）` : ''}</div><button class="btn small" id="codexLogout">退出登录</button>`
    : `<div class="who muted">还没有登录</div><button class="btn small" id="codexLogin">用 ChatGPT 账号登录</button>`;
  const lo = $('#codexLogout');
  const li = $('#codexLogin');
  if (lo) lo.onclick = async () => { await api('codex_logout'); await refreshSettingsOnly(); renderCodexBox(); renderAiTasks(); toast('已退出登录'); };
  if (li) li.onclick = codexLogin;
}

async function codexLogin(): Promise<void> {
  try {
    await api('codex_login');
    $('#codexPaste')!.hidden = false;
    $<HTMLInputElement>('#codexUrl')!.value = '';
    clearInterval(codexPoll);
    const t0 = Date.now();
    codexPoll = setInterval(async () => {
      if (!$<HTMLDialogElement>('#dlgSettings')!.open || Date.now() - t0 > 600000) { clearInterval(codexPoll); return; }
      try { const r = await api('codex_finish', {}); if (r.status === 'done') codexDone(r); } catch (e) { clearInterval(codexPoll); fail(e); }
    }, 2000);
  } catch (e) { fail(e); }
}

async function codexDone(r: any): Promise<void> {
  clearInterval(codexPoll);
  $('#codexPaste')!.hidden = true;
  await refreshSettingsOnly();
  renderCodexBox();
  renderAiTasks();
  toast('ChatGPT 账号登录成功：' + (r.email || ''));
}

async function renderLocalAsr(): Promise<void> {
  const box = $('#localAsrBox');
  if (!box) return;
  try {
    const st = await api('local_asr_status');
    const models = st.models || {
      sensevoice: { id: 'sensevoice', name: 'SenseVoice Small（中英多语）', short: 'SenseVoice', ...st },
    };
    const order = ['qwen3_asr', 'sensevoice', 'parakeet_en'].filter(id => models[id]);
    box.innerHTML = order.map(id => {
      const m = models[id];
      const msgId = `localAsrMsg_${id}`;
      if (m.ready) {
        const whereText = m.where === 'shurufa'
          ? '用的是猛人输入法下好的那份（不重复下载）'
          : (m.where === 'kuaichuan' ? '用的是猛人快传下好的那份（不重复下载）' : `已下载（${mb(m.own_size)}）`);
        return `<div class="account-box" data-local-asr="${id}">
          <div class="who"><b>${esc(m.name)}</b>　✓ 已就绪：${whereText}
            <div class="hint">${esc(m.path)}</div><div class="hint" id="${msgId}"></div></div>
          <button class="btn small" data-local-test="${id}" title="用一段 2 秒的测试音真识别一次">测试</button>
          ${m.where === 'own' ? `<button class="btn small" data-local-del="${id}">删除</button>` : ''}
        </div>`;
      }
      return `<div class="account-box" data-local-asr="${id}">
        <div class="who"><b>${esc(m.name)}</b><div class="hint muted">还没有模型（约 ${m.download_mb} MB，只下一次）</div></div>
        <button class="btn small primary" data-local-dl="${id}">现在下载</button>
      </div>`;
    }).join('');

    box.querySelectorAll<HTMLButtonElement>('[data-local-test]').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.dataset.localTest!;
        const msg = $(`#localAsrMsg_${id}`);
        btn.disabled = true; btn.textContent = '测试中…';
        try {
          const r = await api('local_asr_test', { model: id });
          if (msg) msg.textContent = `✓ 能用（识别 2 秒测试音用了 ${r.seconds} 秒）`;
        } catch (err: any) {
          if (msg) msg.textContent = '✗ ' + (err.message || err);
        }
        btn.disabled = false; btn.textContent = '测试';
      };
    });
    box.querySelectorAll<HTMLButtonElement>('[data-local-del]').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.dataset.localDel!;
        if (!(await showConfirm(`删除「${models[id]?.name || id}」？以后要用时再下载就行。`, { okText: '删除', danger: true }))) return;
        await api('local_asr_delete', { model: id });
        renderLocalAsr();
        toast('已删除本机识别模型');
      };
    });
    box.querySelectorAll<HTMLButtonElement>('[data-local-dl]').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.dataset.localDl!;
        btn.disabled = true; btn.textContent = '下载中…';
        try {
          const { job } = await api('local_asr_download', { model: id });
          for (;;) {
            const j = (await api('job', { id: job })).job;
            btn.textContent = j.message || '下载中…';
            if (j.status !== 'running') {
              if (j.status === 'done') toast(`${models[id]?.short || '本机识别'}模型已准备好`);
              else fail(new Error(j.error || '下载失败'));
              break;
            }
            await new Promise(r => setTimeout(r, 500));
          }
        } catch (err) { fail(err); }
        renderLocalAsr();
      };
    });
  } catch (_) {}
}

function renderTeacherList(selectId?: string): void {
  $('#teacherList')!.innerHTML = S.teachers.map((t: any) => `<button data-tid="${t.id}">${esc(t.name)}</button>`).join('')
    + '<button class="add" data-tid="__new">＋ 添加老师</button>';
  editTeacher(selectId ? teacherById(selectId) : null);
}

function editTeacher(t: any): void {
  editingTeacher = t ? t.id : null;
  $$('#teacherList button').forEach(b => b.classList.toggle('active', b.dataset.tid === (t ? t.id : '__new')));
  $<HTMLInputElement>('#tName')!.value = t ? t.name : '';
  setTermsFile(t ? (t.terms_file || '') : '');
  $<HTMLInputElement>('#tAbout')!.value = t ? t.about : '';
  $<HTMLTextAreaElement>('#tTerms')!.value = t ? t.terms : '';
  $<HTMLTextAreaElement>('#tNotes')!.value = t ? (t.notes || '') : '';
  $<HTMLSelectElement>('#tLang')!.value = t ? t.lang : 'zh';
  $<HTMLInputElement>('#tFolder')!.value = t ? t.folder : '';
  $<HTMLInputElement>('#tOwnTemplate')!.checked = !!(t && t.template);
  $<HTMLTextAreaElement>('#tTemplate')!.value = (t && t.template) || S.settings.summary_template || S.defaultTemplate;
  $('#tTemplateField')!.hidden = !$<HTMLInputElement>('#tOwnTemplate')!.checked;
  $('#tDelete')!.hidden = !t;
  $('#tMsg')!.textContent = '';
  countTerms();
}

function countTerms(): void {
  const lines = $<HTMLTextAreaElement>('#tTerms')!.value.split(/\n/).map(x => x.trim()).filter(x => x && !x.startsWith('#'));
  const forced = lines.filter(x => /(=>|->|→)\s*[!！]/.test(x)).length;
  const hints = lines.filter(x => /=>|->|→/.test(x)).length - forced;
  const words = lines.filter(x => !/=>|->|→/.test(x)).join(',').split(/[,，、;；]+/).filter(x => x.trim()).length;
  $('#tTermsHint')!.textContent = `${words} 个术语，${hints} 条识别错误参考，${forced} 条直接替换。`;
  const n = $<HTMLTextAreaElement>('#tNotes')!.value.length;
  $('#tNotesHint')!.textContent = n ? `${n} 个字${n > 20000 ? '（超过 20000 字的部分不会发给 AI）' : ''}` : '';
}

const TERMS_FILE_HINT = '关联后，软件每次都读这个文件的最新内容：以后只在 Obsidian 里改术语表就行。';

export async function setTermsFile(path: string, preview?: any): Promise<void> {
  const el = $('#tFile')!;
  el.dataset.path = path || '';
  el.textContent = path || '没有关联';
  el.title = path || '';
  $('#tFileClear')!.hidden = !path;
  $('#tFileActions')!.hidden = !path;
  if (!path) { $('#tFileHint')!.textContent = TERMS_FILE_HINT; return; }
  try {
    const r = preview || await api('terms_preview', { path });
    if (($('#tFile')!.dataset.path || '') !== path) return;
    $('#tFileHint')!.textContent = `从文件里读到 ${r.words} 个术语、${r.hints} 条识别错误参考、${r.forced || 0} 条直接替换。`
      + (r.dups ? `有 ${r.dups} 处重复。` : '没有重复的条目。');
  } catch (e: any) { $('#tFileHint')!.textContent = '⚠ ' + e.message; }
}

function teacherForm(): any {
  return {
    id: editingTeacher,
    name: $<HTMLInputElement>('#tName')!.value,
    display: (teacherById(editingTeacher || '') || {}).display || '',
    terms_file: $('#tFile')!.dataset.path || '',
    about: $<HTMLInputElement>('#tAbout')!.value,
    terms: $<HTMLTextAreaElement>('#tTerms')!.value,
    notes: $<HTMLTextAreaElement>('#tNotes')!.value,
    lang: $<HTMLSelectElement>('#tLang')!.value,
    folder: $<HTMLInputElement>('#tFolder')!.value,
    template: $<HTMLInputElement>('#tOwnTemplate')!.checked ? $<HTMLTextAreaElement>('#tTemplate')!.value : '',
  };
}

export function teacherFormDirty(): boolean {
  if (!$('#tName')) return false;
  const f = teacherForm();
  const t = teacherById(editingTeacher || '');
  if (!t) return !!f.name.trim();
  return ['name', 'terms_file', 'about', 'terms', 'notes', 'lang', 'folder', 'template']
    .some(k => String(f[k] || '').trim() !== String(t[k] || '').trim());
}

export async function viewTermsFile(path: string): Promise<void> {
  try {
    const r = await api('terms_view', { path });
    const name = path.split(/[\\/]/).pop() || '';
    const nd = (r.dup_terms || []).length + (r.dup_errors || []).length;
    $('#tvTitle')!.textContent = name.replace(/\.md$/i, '');
    $('#tvInfo')!.textContent = `软件从这份文件里读到 ${r.words.length} 个术语、${r.hints.length} 条识别错误参考、${r.forced.length} 条直接替换。`
      + '这里只能看；要改请点「在 Obsidian 里打开」，改完保存，软件下次就用改过的。';
    const pair = ([a, b]: [string, string]) => `<li>${esc(a)} → ${esc(b)}</li>`;
    $('#tvBody')!.innerHTML =
      `<details ${nd ? 'open' : ''}><summary>重复检查：${nd ? `${nd} 处重复` : '没有重复'}</summary>`
      + (nd ? '<p class="muted">同一个术语、同一条「错写 → 正确」在文件里出现了不止一次。软件读的时候只算一次，不影响使用；想让文件干净，可以在 Obsidian 里删掉多余的那一行。'
        + '「识别错误对照」和「直接替换」两张表都有的，留在「直接替换」里就够了（直接替换的也会作为参考给 AI）。</p><ul>'
        + r.dup_terms.map((d: any) => `<li>术语「${esc(d.term)}」：${d.where.map(esc).join('；')}</li>`).join('')
        + r.dup_errors.map((d: any) => `<li>「${esc(d.wrong)} → ${esc(d.right)}」：${d.where.map(esc).join('；')}</li>`).join('') + '</ul>' : '')
      + '</details>'
      + `<details><summary>术语（${r.words.length} 个，识别时当热词）</summary><p class="tv-words">${r.words.map((w: string) => `<span class="tv-word">${esc(w)}</span>`).join('')}</p></details>`
      + `<details><summary>识别错误参考（${r.hints.length} 条，AI 校对时结合上下文判断）</summary><ul>${r.hints.map(pair).join('')}</ul></details>`
      + `<details><summary>直接替换（${r.forced.length} 条，识别完直接改）</summary><ul>${r.forced.map(pair).join('')}</ul></details>`;
    $('#tvOpen')!.onclick = () => openTermsFile(path, r.uri);
    $<HTMLDialogElement>('#dlgTermsView')!.showModal();
  } catch (e) { fail(e); }
}

export function openTermsFile(path: string, uri?: string): void {
  if (uri) api('reveal', { target: uri });
  else { api('reveal', { target: path }); toast('这份文件不在设置的 Obsidian 库里，在资源管理器里显示它'); }
}

export function setDocTeacher(id: string): void {
  if (!S.doc || (S.doc.teacher || '') === (id || '')) return;
  S.doc.teacher = id || '';
  renderTeacherSelect();
  (window as any).markDirty?.();
}

export function getEditingTeacher(): string | null { return editingTeacher; }
export function setEditingTeacher(id: string | null): void { editingTeacher = id; }

export async function saveTeacher(): Promise<boolean> {
  const t = teacherForm();
  if (!t.name.trim()) { $('#tName')!.focus(); toast('请填写名称', { error: true }); return false; }
  try {
    const r = await api('teacher_save', { teacher: t });
    S.teachers = r.teachers;
    renderTeacherList(r.teacher.id);
    renderTeacherSelect();
    bridge?.renderLibrary();
    markNav();
    $('#tMsg')!.textContent = '✓ 已保存';
    $('#tMsg')!.className = 'test-result ok';
    return true;
  } catch (e) { fail(e); return false; }
}

async function deleteTeacher(): Promise<void> {
  const t = teacherById(editingTeacher || '');
  if (!t || !(await showConfirm(`删除「${t.name}」和这份术语表？`, { okText: '删除', danger: true }))) return;
  const r = await api('teacher_delete', { id: t.id });
  S.teachers = r.teachers;
  renderTeacherList(S.teachers[0] && S.teachers[0].id);
  renderTeacherSelect();
  markNav();
}

export async function checkUpdate(auto = false): Promise<void> {
  const info = $('#updateInfo')!;
  if (S.updateJob) return;
  if (!auto) {
    info.textContent = '正在检查…';
    $<HTMLButtonElement>('#btnCheckUpdate')!.disabled = true;
  }
  try {
    const r = await api('check_update', { auto: !!auto });
    S.update = r;
    $('#btnUpdateNow')!.hidden = !(r.newer && r.can_auto);
    $('#btnGoDownload')!.hidden = !r.newer;
    $('#updateNotes')!.hidden = !(r.newer && r.notes);
    if (r.newer && r.notes) $('#updateNotesBody')!.innerHTML = renderPlainMarkdown(r.notes);
    info.textContent = r.newer
      ? `有新版本 ${r.latest}（${r.date} 发布），你现在用的是 ${r.current || '开发版'}` + (r.can_auto ? '' : `。${r.why}`)
      : `已经是最新版本（${r.current || '开发版'}）`;
    if (r.newer && auto) {
      toast(`猛人学习有新版本 ${r.latest}`, {
        ms: 15000,
        action: r.can_auto
          ? { label: '下载并更新', run: () => { openSettings('about'); startUpdate(); } }
          : { label: '去下载页', run: () => api('reveal', { target: r.url }) },
      });
    }
  } catch (e: any) {
    if (!auto) info.textContent = e.message;
  } finally {
    $<HTMLButtonElement>('#btnCheckUpdate')!.disabled = false;
  }
}

export async function startUpdate(): Promise<void> {
  const r = S.update;
  if (!r || !r.newer || S.updateJob) return;
  const info = $('#updateInfo')!;
  const btns = (on: boolean) => {
    $('#btnUpdateNow')!.hidden = on;
    $<HTMLButtonElement>('#btnCheckUpdate')!.disabled = on;
    $('#btnUpdateStop')!.hidden = !on;
  };
  let job: any;
  try {
    const { job: id } = await api('update_download', {});
    S.updateJob = id;
    btns(true);
    info.textContent = '正在连接 GitHub…';
    for (;;) {
      job = (await api('job', { id })).job;
      if (job.status !== 'running') break;
      info.textContent = (job.message || '正在下载新版本…') + (job.progress > 0 ? `（${Math.round(job.progress * 100)}%）` : '');
      await new Promise(res => setTimeout(res, 500));
    }
  } catch (e: any) { job = { status: 'error', error: e.message }; }
  S.updateJob = null;
  btns(false);
  if (job.status !== 'done') {
    info.textContent = job.status === 'cancelled' || /已停止/.test(job.error || '') ? '已停止下载' : (job.error || '下载没成功');
    $('#btnUpdateNow')!.hidden = false;
    return;
  }
  info.textContent = `新版本 ${r.latest} 已经下载好、核对无误`;
  const busy = S.job || S.detached.size || S.bg.some(x => x.status === 'waiting' || x.status === 'running');
  const ok = await showConfirm(
    `新版本 ${r.latest} 已经下载好。\n\n换新版本时猛人学习会先保存、退出，换好后自动重新打开（大约十几秒）。`
    + (busy ? '\n正在进行的整理会停下，已经做完的步骤都保存了。' : '') + '\n\n现在就换吗？',
    { title: '软件更新', okText: '立即更新' }
  );
  if (!ok) {
    $('#btnUpdateNow')!.hidden = false;
    return;
  }
  info.textContent = '正在换新版本，猛人学习马上会关闭，换好后自动打开…';
  try {
    const a = await api('update_apply', {});
    if (a.fake) info.textContent = '（界面自测：假装换好了新版本）';
  } catch (e: any) { info.textContent = e.message; $('#btnUpdateNow')!.hidden = false; }
}

export function bindSettings(b: SettingsBridge): void {
  bridge = b;
  const btnSettings = $('#btnSettings');
  if (btnSettings) btnSettings.onclick = () => openSettings();

  $('#teacherSelect')!.onchange = e => {
    const val = (e.target as HTMLSelectElement).value;
    if (val === '__manage') { renderTeacherSelect(); openSettings('teachers'); return; }
    if (S.doc) {
      S.doc.teacher = val;
      (window as any).markDirty?.();
      toast(val ? `这个视频用「${teacherById(val)?.name}」的术语表` : '这个视频不用术语表');
    }
  };

  $('#settingsNav')!.onclick = e => { const btn = (e.target as HTMLElement).closest<HTMLElement>('button'); if (btn) showSection(btn.dataset.sec!); };
  $('#themePick')!.onclick = e => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!btn) return;
    const th = btn.dataset.theme || btn.dataset.th;
    if (!th) return;
    const dlg = $('#dlgSettings') as any;
    dlg._draft.theme = th;
    $$('#themePick button').forEach(x => x.classList.toggle('active', x === btn));
    applyLook(dlg._draft);
  };
  $('#accentPick')!.onclick = e => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!btn) return;
    const ac = btn.dataset.accent || btn.dataset.ac;
    if (!ac) return;
    const dlg = $('#dlgSettings') as any;
    dlg._draft.accent = ac;
    $$('#accentPick button').forEach(x => x.classList.toggle('active', x === btn));
    const custom = $<HTMLInputElement>('#accentCustom');
    if (custom) custom.value = ac;
    applyLook(dlg._draft);
  };
  $('#accentPick')!.addEventListener('input', e => {
    const inp = (e.target as HTMLElement).closest<HTMLInputElement>('#accentCustom');
    if (!inp) return;
    const dlg = $('#dlgSettings') as any;
    dlg._draft.accent = inp.value;
    $$('#accentPick button').forEach(x => x.classList.remove('active'));
    applyLook(dlg._draft);
  });
  $('#dbAdd')!.onclick = () => {
    $('#dbMore')!.insertAdjacentHTML('beforeend', dbRowHTML({}, $$('#dbMore .db-acct').length + 2));
    $<HTMLInputElement>('#dbMore .db-acct:last-child .db-name')!.focus();
  };
  $('#dbMore')!.addEventListener('click', e => { const btn = (e.target as HTMLElement).closest('[data-db-del]'); if (btn) btn.closest('.db-acct')?.remove(); });
  $('#dbSpent')!.addEventListener('click', e => { const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-db-revive]'); if (btn) reviveDoubao(btn.dataset.dbRevive!); });
  $$<HTMLInputElement>('input[name=dbAuth]').forEach(r => { r.onchange = refreshDoubaoFields; });
  $$<HTMLInputElement>('[data-secret]').forEach(el => {
    el.addEventListener('input', () => {
      if (el.value.trim()) {
        delete el.dataset.cleared;
        if (el.dataset.ph0 !== undefined) el.placeholder = el.dataset.ph0;
      }
    });
  });
  $$('[data-clear]').forEach(btn => (btn as HTMLElement).onclick = () => {
    const el = $<HTMLInputElement>(`[data-k="${(btn as HTMLElement).dataset.clear}"]`)!;
    el.value = '';
    el.dataset.cleared = '1';
    el.placeholder = '已标记清除：直接粘贴新密钥可替换，或点「保存」彻底删除';
    el.focus();
  });
  $$<HTMLButtonElement>('[data-save-secret]').forEach(btn => btn.onclick = async () => {
    const el = $<HTMLInputElement>(`[data-k="${btn.dataset.saveSecret}"]`)!;
    const hasNew = !!el.value.trim();
    const wasCleared = !!el.dataset.cleared;
    if (!hasNew && !wasCleared) {
      toast('请先粘贴新的密钥，或点「清除」后再保存');
      el.focus();
      return;
    }
    btn.disabled = true;
    try {
      if (await saveSettings(false)) {
        toast(hasNew ? '密钥已保存' : '已清除密钥');
      }
    } finally {
      btn.disabled = false;
    }
  });
  $('#setCancel')!.onclick = () => $<HTMLDialogElement>('#dlgSettings')!.close();
  $('#dlgSettings')!.addEventListener('close', () => { clearInterval(codexPoll); clearInterval(chatgptPoll); applyLook(); });
  $('#setSave')!.onclick = () => saveSettings(true);
  $('#resetTemplate')!.onclick = () => { $<HTMLTextAreaElement>('#summaryTemplate')!.value = S.defaultTemplate; };
  $$('[data-dir]').forEach(btn => (btn as HTMLElement).onclick = () => api('open_dir', { which: (btn as HTMLElement).dataset.dir }).catch(fail));

  $('#btnApplyGeminiPlanA')?.addEventListener('click', applyGeminiPlanA);

  $('#btnCheckUpdate')!.onclick = () => checkUpdate(false);
  $('#btnGoDownload')!.onclick = () => S.update && api('reveal', { target: S.update.url }).catch(fail);
  $('#btnUpdateNow')!.onclick = () => startUpdate();
  $('#btnUpdateStop')!.onclick = () => S.updateJob && api('update_cancel', { id: S.updateJob }).catch(fail);
  $('#aboutHome')!.onclick = e => { e.preventDefault(); api('reveal', { target: 'https://github.com/longpeng1413/mengren-learning' }).catch(fail); };

  $$<HTMLButtonElement>('[data-test]').forEach(btn => btn.onclick = async () => {
    const out = btn.parentElement!.querySelector('.test-result')!;
    out.className = 'test-result';
    out.textContent = '先保存设置，再测试…';
    if (!(await saveSettings(false))) return;
    out.textContent = '测试中…';
    try {
      const r = await api('test', { provider: btn.dataset.test, kind: btn.dataset.kind });
      out.textContent = '✓ ' + r.message;
      out.classList.add('ok');
      if (btn.dataset.test === 'doubao') { await refreshSettingsOnly(); renderDoubaoAccounts(); }
    } catch (e: any) {
      out.textContent = '✗ ' + e.message;
      out.classList.add('bad');
    }
  });

  $$<HTMLButtonElement>('[data-models]').forEach(btn => btn.onclick = async () => {
    const name = btn.dataset.models!;
    if (!(await saveSettings(false))) return;
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = '获取中…';
    try {
      const { models } = await api('models', { provider: name });
      const input = $<HTMLInputElement>(`[data-k="providers.${name}.chat_model"]`)!;
      const cb = getCombobox(input);
      if (cb) cb.setModels(models);
      else setCachedModels(name, models);
      refreshComboboxProvider(name);
      toast(`找到 ${models.length} 个模型，已缓存并可点击选择`);
      if (!input.value && models[0]) input.value = models[0].id;
      input.focus();
      cb?.open(false);
    } catch (e) { fail(e); }
    btn.disabled = false;
    btn.textContent = label;
  });

  $('#codexDone')!.onclick = async () => {
    try { const r = await api('codex_finish', { url: $<HTMLInputElement>('#codexUrl')!.value }); if (r.status === 'done') codexDone(r); else toast('还没有拿到登录结果'); } catch (e) { fail(e); }
  };
  $('#chatgptDone')!.onclick = async () => {
    try { const r = await api('chatgpt_finish', { url: $<HTMLInputElement>('#chatgptUrl')!.value }); if (r.status === 'done') chatgptDone(r); else toast('还没有拿到授权结果'); } catch (e) { fail(e); }
  };

  $('#teacherList')!.onclick = async e => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!btn) return;
    if (teacherFormDirty() && !(await saveTeacher())) return;
    if (btn.dataset.tid !== '__new' && !teacherById(btn.dataset.tid!)) return;
    editTeacher(btn.dataset.tid === '__new' ? null : teacherById(btn.dataset.tid!));
    if (btn.dataset.tid === '__new') $('#tName')!.focus();
  };
  $('#tSave')!.onclick = saveTeacher;
  $('#tDelete')!.onclick = deleteTeacher;
  $('#tFilePick')!.onclick = async () => {
    try {
      const r = await api('terms_preview', {});
      if (!r.path) return;
      await setTermsFile(r.path, r);
      if ($<HTMLTextAreaElement>('#tNotes')!.value.trim() && await showConfirm('关联文件后，文件内容会自动作为「术语说明」给 AI。要清空下方「术语说明」框里的旧内容吗？')) {
        $<HTMLTextAreaElement>('#tNotes')!.value = '';
        countTerms();
      }
      toast('已选择术语表文件，记得点「保存这位老师」');
    } catch (e) { fail(e); }
  };
  $('#tFileClear')!.onclick = () => setTermsFile('');
  $('#tFileView')!.onclick = () => {
    const path = $('#tFile')!.dataset.path;
    if (path) viewTermsFile(path);
  };
  $('#tImport')!.onclick = async () => {
    try {
      const r = await api('pick_text');
      if (r.text == null) return;
      if ($<HTMLTextAreaElement>('#tNotes')!.value.trim() && !(await showConfirm('用这个文件替换现在的术语说明？', { title: '导入术语说明' }))) return;
      $<HTMLTextAreaElement>('#tNotes')!.value = String(r.text).trim();
      countTerms();
      toast(`已导入「${r.name}」，记得点「保存这位老师」`);
    } catch (e) { fail(e); }
  };
  $('#tFileOpen')!.onclick = async () => {
    const p = $('#tFile')!.dataset.path;
    if (!p) return;
    try { const r = await api('terms_view', { path: p }); api('reveal', { target: r.uri || p }); } catch (e) { fail(e); }
  };
  $('#tTerms')!.oninput = countTerms;
  $('#tNotes')!.oninput = countTerms;
  $('#tOwnTemplate')!.onchange = e => { $('#tTemplateField')!.hidden = !(e.target as HTMLInputElement).checked; };

  $('#pickBookFolder')!.onclick = async () => {
    const vault = $<HTMLInputElement>('[data-k="obsidian.vault"]')!.value.replace(/[\\/]+$/, '');
    const { path: p } = await api('pick_folder', { start: vault });
    if (!p) return;
    if (!p.toLowerCase().startsWith(vault.toLowerCase())) { toast('请选择库里面的文件夹', { error: true }); return; }
    $<HTMLInputElement>('[data-k="obsidian.book_folder"]')!.value = p.slice(vault.length).replace(/^[\\/]+/, '').replace(/\\/g, '/');
  };
  $('#pickBookRules')!.onclick = async () => { const { path: p } = await api('pick_file', { kind: 'text' }); if (p) $<HTMLInputElement>('[data-k="book_rules_file"]')!.value = p; };
  $('#pickVault')!.onclick = async () => { const { path: p } = await api('pick_folder', { start: $<HTMLInputElement>('[data-k="obsidian.vault"]')!.value }); if (p) $<HTMLInputElement>('[data-k="obsidian.vault"]')!.value = p; };
  $('#pickFolder')!.onclick = async () => {
    const vault = $<HTMLInputElement>('[data-k="obsidian.vault"]')!.value.replace(/[\\/]+$/, '');
    const { path: p } = await api('pick_folder', { start: vault });
    if (!p) return;
    if (!p.toLowerCase().startsWith(vault.toLowerCase())) { toast('请选择库里面的文件夹', { error: true }); return; }
    $<HTMLInputElement>('[data-k="obsidian.folder"]')!.value = p.slice(vault.length).replace(/^[\\/]+/, '').replace(/\\/g, '/');
  };

  $('#btnExportSettings')!.onclick = async () => {
    try {
      const r = await api('export_settings', { keys: $<HTMLInputElement>('#exKeys')!.checked, library: $<HTMLInputElement>('#exLibrary')!.checked });
      if (r.path) { $('#ioMsg')!.textContent = '✓ 已导出'; $('#ioMsg')!.className = 'test-result ok'; }
    } catch (e) { fail(e); }
  };
  $('#btnImportSettings')!.onclick = async () => {
    try {
      const r = await api('import_settings');
      if (r.imported) { await loadSettings(); openSettings('about'); toast('设置已导入'); }
    } catch (e) { fail(e); }
  };
  $('#btnStorage')!.onclick = async () => {
    try { const r = await api('set_storage', { pick: true }); if (r.changed) { $('#aboutRoot')!.textContent = r.root; toast('更改后重启软件生效'); } } catch (e) { fail(e); }
  };
  $('#btnStorageReset')!.onclick = async () => {
    try { const r = await api('set_storage', { path: '' }); if (r.changed) { $('#aboutRoot')!.textContent = r.root + '（软件所在文件夹）'; toast('已恢复默认，重启后生效'); } } catch (e) { fail(e); }
  };
  $('#clearCache')!.onclick = async () => {
    if (!(await showConfirm('清空缓存？（不会删字幕、设置和原视频）', { okText: '清空', danger: true }))) return;
    try { const r = await api('cache_clear'); $('#aboutCacheSize')!.textContent = mb(r.cache); toast(`已释放 ${mb(r.freed)}`); } catch (e) { fail(e); }
  };
}
