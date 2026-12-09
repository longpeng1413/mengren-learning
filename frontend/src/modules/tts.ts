import { S } from '../core/state';
import { $, $$, clamp, esc } from '../core/dom';
import { api } from '../core/api';
import { fail, toast } from '../components/toast';

export interface TtsItem {
  el: HTMLElement;
  text: string;
}

const EDGE_VOICES: Record<string, string> = {
  'zh-CN-XiaoxiaoNeural': '晓晓（女·温柔自然）',
  'zh-CN-YunxiNeural': '云希（男·稳重清晰）',
  'zh-CN-YunjianNeural': '云健（男·有力播音）',
  'zh-CN-XiaoyiNeural': '晓伊（女·活泼亲切）',
  'zh-CN-YunxiaNeural': '云夏（男·少年）',
  'zh-CN-liaoning-XiaobeiNeural': '晓北（女·东北口音）',
  'zh-CN-shaanxi-XiaoniNeural': '晓妮（女·陕西口音）',
};

const EDGE_VOICES_EN: Record<string, string> = {
  'en-US-AriaNeural': 'Aria（女·美音自然）',
  'en-US-GuyNeural': 'Guy（男·美音稳重）',
  'en-US-JennyNeural': 'Jenny（女·美音亲切）',
  'en-US-AndrewNeural': 'Andrew（男·美音清晰）',
  'en-GB-SoniaNeural': 'Sonia（女·英音）',
  'en-GB-RyanNeural': 'Ryan（男·英音）',
};

export const TTS: any = {
  on: false,
  paused: false,
  area: null,
  box: null,
  btn: null,
  items: [] as TtsItem[],
  idx: -1,
  audio: null as HTMLAudioElement | null,
  url: null as string | null,
  cache: new Map<number, Promise<any>>(),
  sys: [] as any[],
  bar: null as HTMLElement | null,
  menu: null as HTMLElement | null,
  seq: 0,
  eng: null as string | null,
  voice: null as string | null,
  rate: null as number | null,
  cur: null as HTMLElement | null,
  lang: 'zh',
  _stopped: false,
  _btn: null as HTMLElement | null,
};

const ttsSet = (k: string, v: any) => {
  if (S.settings) S.settings[k] = v;
  api('settings', { settings: { [k]: v } }).catch(() => {});
};
const ttsEng = () => (S.settings && S.settings.tts_engine) || 'edge';
const ttsVoice = () => {
  const s = S.settings || {};
  return TTS.lang === 'en' ? (s.tts_voice_en || 'en-US-AriaNeural') : (s.tts_voice || 'zh-CN-XiaoxiaoNeural');
};
const ttsRate = () => clamp(Number((S.settings && S.settings.tts_rate) || 1), 0.7, 2);
const ttsHl = () => (S.settings && S.settings.tts_hl) || 'yellow';

function ttsBtnLabel(btn: HTMLElement | null, playing: boolean): void {
  if (!btn) return;
  btn.classList.toggle('playing', playing);
  if (btn.classList.contains('icon-only')) return;
  for (const n of btn.childNodes) {
    if (n.nodeType === 3 && n.textContent?.trim()) {
      n.textContent = playing ? ' 停止' : (btn.dataset.label || '朗读');
      return;
    }
  }
}

export function ttsClearHl(): void {
  if (TTS.cur) {
    TTS.cur.classList.remove('tts-reading', 'tts-hl-yellow', 'tts-hl-line');
    TTS.cur = null;
  }
}

function ttsHighlight(el: HTMLElement | null): void {
  ttsClearHl();
  if (!el || !el.isConnected) return;
  el.classList.add('tts-reading', ttsHl() === 'line' ? 'tts-hl-line' : 'tts-hl-yellow');
  TTS.cur = el;
  const r = el.getBoundingClientRect();
  const br = TTS.box.getBoundingClientRect();
  if (r.top < br.top + 8 || r.bottom > br.bottom - 8) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function ttsText(el: HTMLElement): string {
  const c = el.cloneNode(true) as HTMLElement;
  c.querySelectorAll('.tslink, .pglink, .sum-tools, .tts-skip').forEach(x => x.remove());
  return (c.textContent || '').replace(/\[\s*\]/g, '').replace(/\s+/g, ' ').trim();
}

function ttsCollect(box: HTMLElement): TtsItem[] {
  const out: TtsItem[] = [];
  const leaf = (el: HTMLElement) => { const t = ttsText(el); if (t) out.push({ el, text: t }); };
  const walk = (root: HTMLElement) => {
    for (const ch of root.children) {
      const el = ch as HTMLElement;
      if (el.hidden || el.matches('figure, .sum-tools, .mentor-intro, .tts-skip, script, style')) continue;
      if (el.matches('h1,h2,h3,h4,p,blockquote')) leaf(el);
      else if (el.matches('ul,ol')) { for (const li of el.children) leaf(li as HTMLElement); }
      else if (el.matches('table')) {
        for (const tr of el.querySelectorAll('tr')) {
          const row = [...tr.children].map(td => ttsText(td as HTMLElement)).filter(Boolean).join('，');
          if (row) out.push({ el: tr as HTMLElement, text: row });
        }
      } else if (el.matches('.msg.assistant')) {
        const b = $('.bubble', el);
        if (b) walk(b);
      } else if (el.matches('.bpage')) walk(el);
      else if (el.matches('.md, .mentor-doc, .stream-settled, .stream-tail')) walk(el);
    }
  };
  walk(box);
  return out;
}

export function ttsAreaOf(box: HTMLElement | null): { area: string; box: HTMLElement; btn: HTMLElement | null; lang: string } | null {
  if (!box) return null;
  if (box.id === 'summaryBox') return { area: 'summary', box, btn: $('#btnTts'), lang: 'zh' };
  if (box.id === 'chatBox') return { area: 'chat', box, btn: $('#btnTts'), lang: 'zh' };
  if (box.id === 'bkView') return { area: 'book', box, btn: $('#bkTts'), lang: 'zh' };
  if (box.id === 'bkSrcText') return { area: 'bksrc', box, btn: $('#bkSrcTts'), lang: S.doc?.lang === 'en' ? 'en' : 'zh' };
  if (box.id === 'mentorMsgs') return { area: 'mentor', box, btn: $('#mentorTts'), lang: 'zh' };
  return null;
}

export function ttsCurArea(): { area: string; box: HTMLElement; btn: HTMLElement | null; lang: string } | null {
  if (S.view === 'mentor') return ttsAreaOf($('#mentorMsgs'));
  if (S.mode === 'book') return ttsAreaOf($('#bkView'));
  const chat = $('.ai-tabs .tab[data-tab="chat"]')?.classList.contains('active');
  return ttsAreaOf(chat ? $('#chatBox') : $('#summaryBox'));
}

function ttsUi(): void {
  const bar = TTS.bar;
  if (!bar) return;
  bar.hidden = !TTS.on;
  if (!TTS.on) return;
  const n = TTS.items.length;
  const cur = TTS.idx + 1;
  const t = TTS.items[TTS.idx]?.text || '';
  $('#ttsPlay', bar)!.textContent = TTS.paused ? '▶' : '⏸';
  $('#ttsPlay', bar)!.title = TTS.paused ? '继续（Space）' : '暂停';
  $('#ttsInfo', bar)!.textContent = `${cur}/${n} · ${t.slice(0, 26)}${t.length > 26 ? '…' : ''}`;
  $('#ttsProg', bar)!.style.width = n ? (cur / n * 100).toFixed(1) + '%' : '0%';
}

function ttsAbortAudio(): void {
  if (TTS.audio) {
    TTS.audio.onended = TTS.audio.onerror = null;
    TTS.audio.pause();
    TTS.audio.src = '';
    TTS.audio = null;
  }
  if (TTS.url) {
    URL.revokeObjectURL(TTS.url);
    TTS.url = null;
  }
  if (window.speechSynthesis) speechSynthesis.cancel();
}

export function ttsStop(): void {
  TTS.seq++;
  TTS._stopped = true;
  ttsAbortAudio();
  TTS.cache.clear();
  TTS.on = false;
  TTS.paused = false;
  ttsBtnLabel(TTS.btn, false);
  ttsClearHl();
  TTS.items = [];
  TTS.idx = -1;
  TTS.area = null;
  if (TTS.bar) TTS.bar.hidden = true;
  if (TTS.menu) TTS.menu.classList.remove('open');
}

function ttsPrefetch(i: number, seq: number): Promise<any> | null {
  const it = TTS.items[i];
  if (!it || TTS.eng === 'system') return null;
  if (TTS.cache.has(i)) return TTS.cache.get(i)!;
  const p = api('tts', { text: it.text, engine: TTS.eng, voice: TTS.voice, rate: TTS.rate })
    .then(r => { if (TTS.seq !== seq) return null; return r; })
    .catch(e => { TTS.cache.delete(i); throw e; });
  TTS.cache.set(i, p);
  return p;
}

function ttsSaySys(text: string, seq: number): void {
  if (!window.speechSynthesis) { fail(new Error('这个系统不支持系统朗读')); ttsStop(); return; }
  const u = new SpeechSynthesisUtterance(text);
  u.rate = TTS.rate;
  const v = TTS.sys.find((x: any) => x.voiceURI === (S.settings?.tts_sys_voice || ''));
  if (v) u.voice = v;
  u.onend = () => { if (TTS.seq === seq && !TTS.paused) ttsPlay(TTS.idx + 1); };
  u.onerror = e => { if (TTS.seq === seq && (e as any).error !== 'interrupted') { fail(new Error('系统朗读出错')); ttsStop(); } };
  speechSynthesis.speak(u);
}

async function ttsPlay(i: number): Promise<void> {
  const seq = TTS.seq;
  if (i < 0 || i >= TTS.items.length) {
    ttsStop();
    toast('读完了');
    return;
  }
  TTS.idx = i;
  TTS.paused = false;
  TTS.eng = ttsEng();
  TTS.voice = ttsVoice();
  TTS.rate = ttsRate();
  ttsAbortAudio();
  ttsHighlight(TTS.items[i].el);
  ttsUi();
  if (TTS.eng === 'system') { ttsSaySys(TTS.items[i].text, seq); return; }
  ttsPrefetch(i + 1, seq);
  ttsPrefetch(i + 2, seq);
  try {
    const r = await ttsPrefetch(i, seq);
    if (!r || TTS.seq !== seq || TTS.paused) return;
    const bin = atob(r.audio);
    const bytes = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
    const url = URL.createObjectURL(new Blob([bytes], { type: r.mime || 'audio/mpeg' }));
    const a = new Audio(url);
    TTS.audio = a;
    TTS.url = url;
    a.onended = () => { if (TTS.seq === seq) ttsPlay(i + 1); };
    a.onerror = () => { if (TTS.seq === seq) { fail(new Error('这一段播不出来')); ttsStop(); } };
    await a.play();
  } catch (e: any) {
    if (TTS.seq !== seq) return;
    if (TTS.eng === 'edge') {
      toast('在线朗读连不上，已换成系统声音；也可以在「⚙」里换成百度语音', { ms: 6000 });
      ttsSet('tts_engine', 'system');
      TTS.eng = 'system';
      TTS.cache.clear();
      ttsSaySys(TTS.items[i].text, seq);
      return;
    }
    fail(e);
    ttsStop();
  }
}

export function ttsStart(box: HTMLElement, fromEl: HTMLElement | null = null): void {
  const a = ttsAreaOf(box);
  if (!a) return;
  if (TTS.on && !fromEl && TTS.area === a.area) { ttsStop(); return; }
  ttsStop();
  const items = ttsCollect(box);
  if (!items.length) { toast('这里还没有可以朗读的内容'); return; }
  TTS.on = true;
  TTS.area = a.area;
  TTS.box = box;
  TTS.btn = a.btn;
  TTS.lang = a.lang;
  TTS.items = items;
  if (a.btn && !a.btn.dataset.label) a.btn.dataset.label = a.btn.textContent?.trim() || '朗读';
  ttsBtnLabel(a.btn, true);
  let i = fromEl ? items.findIndex(x => x.el === fromEl || x.el.contains(fromEl) || fromEl.contains(x.el)) : 0;
  if (i < 0) i = 0;
  ttsPlay(i);
}

export function ttsToggle(): void {
  if (!TTS.on) {
    const a = ttsCurArea();
    if (a) ttsStart(a.box);
    return;
  }
  TTS.paused = !TTS.paused;
  if (TTS.eng === 'system') {
    if (TTS.paused) speechSynthesis.pause();
    else speechSynthesis.resume();
  } else if (TTS.audio) {
    if (TTS.paused) TTS.audio.pause();
    else TTS.audio.play().catch(() => {});
  } else if (!TTS.paused) {
    ttsPlay(TTS.idx);
  }
  ttsUi();
}

export function ttsInit(): void {
  const bar = document.createElement('div');
  bar.id = 'ttsBar';
  bar.className = 'tts-bar';
  bar.hidden = true;
  bar.innerHTML = `<div class="tts-prog"><i id="ttsProg"></i></div>
    <button class="btn icon-only small" id="ttsPrev" title="上一段">⏮</button>
    <button class="btn small primary" id="ttsPlay" title="暂停 / 继续">⏸</button>
    <button class="btn icon-only small" id="ttsNext" title="下一段">⏭</button>
    <span class="tts-info" id="ttsInfo"></span>
    <button class="btn small" id="ttsRateBtn" title="调整语速和声音">1.0×</button>
    <button class="btn icon-only small" id="ttsGear" title="朗读设置（声音、语速、背景颜色）">⚙</button>
    <button class="btn icon-only small" id="ttsClose" title="停止朗读">✕</button>`;

  const menu = document.createElement('div');
  menu.id = 'ttsMenu';
  menu.className = 'menu tts-menu';
  menu.innerHTML = `<div class="tm-row"><span>怎么读</span><select id="ttsEng">
      <option value="edge">在线好听声音（免费）</option><option value="baidu">百度语音（免费）</option><option value="system">系统自带声音（离线）</option></select></div>
    <div class="tm-row" id="ttsVoiceRow"><span>声音</span><select id="ttsVoice"></select></div>
    <div class="tm-row"><span>语速</span><button data-tr="-0.1">－</button><output id="ttsRateOut"></output><button data-tr="0.1">＋</button></div>
    <div class="tm-row"><span>高亮</span><select id="ttsHl"><option value="yellow">浅黄底色</option><option value="line">左侧竖线</option></select></div>
    <div class="hint">按空格暂停 / 继续；双击哪一段从那段接着读。</div>`;
  document.body.append(bar, menu);
  TTS.bar = bar;
  TTS.menu = menu;

  const loadSys = () => {
    if (!window.speechSynthesis) return;
    TTS.sys = speechSynthesis.getVoices().filter((v: any) => /^(zh|cmn|en)/i.test(v.lang));
    if (!TTS.sys.length) TTS.sys = speechSynthesis.getVoices();
  };
  loadSys();
  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = loadSys;

  const syncMenu = () => {
    const eng = ttsEng();
    const isEn = TTS.lang === 'en';
    $<HTMLSelectElement>('#ttsEng', menu)!.value = eng;
    $<HTMLSelectElement>('#ttsHl', menu)!.value = ttsHl();
    $('#ttsRateOut', menu)!.textContent = ttsRate().toFixed(1) + '×';
    $('#ttsRateBtn', bar)!.textContent = ttsRate().toFixed(1) + '×';
    const vr = $('#ttsVoiceRow', menu)!;
    const vs = $<HTMLSelectElement>('#ttsVoice', menu)!;
    vr.hidden = eng === 'baidu';
    if (eng === 'edge') {
      const pool = isEn ? EDGE_VOICES_EN : EDGE_VOICES;
      vs.innerHTML = Object.entries(pool).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
      vs.value = ttsVoice();
    } else if (eng === 'system') {
      loadSys();
      vs.innerHTML = TTS.sys.length
        ? TTS.sys.map((v: any) => `<option value="${esc(v.voiceURI)}">${esc(v.name)}</option>`).join('')
        : '<option value="">系统默认</option>';
      vs.value = S.settings?.tts_sys_voice || (TTS.sys[0]?.voiceURI || '');
    }
  };
  syncMenu();

  const toggleMenu = (e: Event) => {
    e.stopPropagation();
    syncMenu();
    const r = $('#ttsGear', bar)!.getBoundingClientRect();
    menu.classList.toggle('open');
    menu.style.left = clamp(r.right - menu.offsetWidth, 8, window.innerWidth - menu.offsetWidth - 8) + 'px';
    menu.style.bottom = (window.innerHeight - r.top + 8) + 'px';
  };
  $('#ttsPlay', bar)!.onclick = ttsToggle;
  $('#ttsPrev', bar)!.onclick = () => { if (TTS.on) ttsPlay(Math.max(0, TTS.idx - 1)); };
  $('#ttsNext', bar)!.onclick = () => { if (TTS.on) ttsPlay(TTS.idx + 1); };
  $('#ttsClose', bar)!.onclick = ttsStop;
  $('#ttsGear', bar)!.onclick = toggleMenu;
  $('#ttsRateBtn', bar)!.onclick = toggleMenu;
  menu.onclick = e => e.stopPropagation();
  document.addEventListener('click', () => menu.classList.remove('open'));

  const replayIfOn = () => { if (TTS.on) { TTS.cache.clear(); ttsPlay(TTS.idx); } };
  $<HTMLSelectElement>('#ttsEng', menu)!.onchange = e => { ttsSet('tts_engine', (e.target as HTMLSelectElement).value); syncMenu(); replayIfOn(); };
  $<HTMLSelectElement>('#ttsVoice', menu)!.onchange = e => {
    const val = (e.target as HTMLSelectElement).value;
    if (ttsEng() === 'system') ttsSet('tts_sys_voice', val);
    else ttsSet(TTS.lang === 'en' ? 'tts_voice_en' : 'tts_voice', val);
    replayIfOn();
  };
  $<HTMLSelectElement>('#ttsHl', menu)!.onchange = e => { ttsSet('tts_hl', (e.target as HTMLSelectElement).value); if (TTS.cur) ttsHighlight(TTS.cur); };
  $$('[data-tr]', menu).forEach(b => (b as HTMLElement).onclick = () => {
    const v = +clamp(ttsRate() + Number(b.dataset.tr), 0.7, 2).toFixed(1);
    ttsSet('tts_rate', v);
    syncMenu();
    replayIfOn();
  });

  [['#btnTts', () => ttsCurArea()?.box], ['#bkTts', () => $('#bkView')], ['#bkSrcTts', () => $('#bkSrcText')], ['#mentorTts', () => $('#mentorMsgs')]].forEach(([sel, getBox]) => {
    const el = $(sel as string);
    if (el) el.onclick = () => { const b = (getBox as () => HTMLElement | null)(); if (b) ttsStart(b); };
  });

  ['#summaryBox', '#chatBox', '#bkView', '#bkSrcText', '#mentorMsgs'].forEach(sel => {
    const box = $(sel);
    if (!box) return;
    box.addEventListener('dblclick', e => {
      if (!TTS.on) return;
      const target = e.target as HTMLElement;
      if (target.closest('a, button, input, textarea, .sum-tools')) return;
      ttsStart(box, target);
    });
  });

  document.addEventListener('keydown', e => {
    if (!TTS.on) return;
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
    if (e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); ttsToggle(); }
    else if (e.key === 'Escape') { e.preventDefault(); ttsStop(); }
  }, true);
}
