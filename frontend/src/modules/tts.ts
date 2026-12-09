import { S } from '../core/state';
import { $, $$, esc, sleep } from '../core/dom';
import { api } from '../core/api';
import { showCtx } from '../components/contextMenu';
import { toast } from '../components/toast';
import { savePrefs } from './theme';

export const TTS: any = (() => {
  const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];
  const ENGINES: Record<string, string> = { edge: 'Edge 在线朗读（推荐，声音自然）', baidu: '百度朗读（联网）', system: '系统声音（离线）' };
  const HL: Record<string, [string, string]> = {
    yellow: ['黄色', 'rgba(255, 208, 0, .45)'],
    green: ['绿色', 'rgba(46, 204, 113, .42)'],
    blue: ['蓝色', 'rgba(64, 156, 255, .42)'],
    orange: ['橙色', 'rgba(255, 140, 0, .45)'],
    purple: ['紫色', 'rgba(170, 102, 255, .45)'],
  };
  const ENDERS = /[。！？!?；;…]/;
  const CLOSERS = /[”’」』）)】》〉"'\]]/;
  const SOFT = /[，,、：:—]/;
  const SPEAKABLE = /[\p{L}\p{N}]/u;
  const MAX = 80;
  const CACHE_LIMIT = 8;
  const PREFETCH = 4;
  const RESUME_FOLLOW = 6000;
  const RETRY = [600, 1500];
  const BOTTOM_GAP = 60;
  const PROGRESS_KEY = 'tts-progress';
  const PROGRESS_LIMIT = 200;
  const PROGRESS_DAYS = 180;
  const BLOCK = /^(P|LI|H[1-6]|TD|TH|BLOCKQUOTE|DIV|DT|DD|TR|UL|OL|TABLE|SECTION|BR|HR)$/;
  const SKIP = 'a.tslink, a.cite, a.pglink, pre, img, svg, figure.shot-fig, button, script, style, .msg.user, .mentor-intro, .doubt-tag, .msg-actions, .tts-skip';
  const ICON: Record<string, string> = {
    prev: '<path d="M19 20L9 12l10-8z"/><path d="M5 19V5"/>',
    next: '<path d="M5 4l10 8-10 8z"/><path d="M19 5v14"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    pause: '<path d="M7 4h4v16H7zM14 4h4v16h-4z"/>',
    again: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    voice: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    locate: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="8"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
  };
  const svg = (k: string) => `<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;
  const cache = new Map<string, Promise<string>>();
  let s: any = null;
  let token = 0;

  const pref = (k: string, d: any) => (S.settings && S.settings[k] != null && S.settings[k] !== '' ? S.settings[k] : d);
  const engine = () => (ENGINES[pref('tts_engine', 'edge')] ? pref('tts_engine', 'edge') : 'edge');
  const rate = () => +pref('tts_rate', 1) || 1;
  const hasHighlight = () => !!(window.CSS && (CSS as any).highlights && (window as any).Highlight);

  const isTs = (n: Node | null) => !!n && n.nodeType === 1 && (n as Element).matches('a.tslink, a.cite, a.pglink');

  function segments(root: HTMLElement): any[] {
    const out: any[] = [];
    let chars: Array<[string, Node, number]> = [];
    const flush = () => { if (chars.length) out.push(...split(chars)); chars = []; };
    const walk = (node: Node) => {
      if (node.nodeType === 3) {
        const t = node.nodeValue || '';
        for (let k = 0; k < t.length; k++) chars.push([t[k], node, k]);
        return;
      }
      if (node.nodeType !== 1 || (node as Element).matches(SKIP) || (node as HTMLElement).hidden) return;
      const block = BLOCK.test((node as Element).tagName);
      if (block) flush();
      for (const c of node.childNodes) {
        if (c.nodeType === 3 && /^\s*[-–—~～至到]\s*$/.test(c.nodeValue || '') && isTs(c.previousSibling) && isTs(c.nextSibling)) continue;
        walk(c);
      }
      if (block) flush();
    };
    walk(root);
    flush();
    return out;
  }

  function limit(piece: Array<[string, Node, number]>) {
    const parts: Array<Array<[string, Node, number]>> = [];
    while (piece.length > MAX) {
      let cut = -1;
      for (let k = MAX - 1; k >= MAX / 3; k--) {
        if (SOFT.test(piece[k][0]) || piece[k][0] === ' ') { cut = k + 1; break; }
      }
      if (cut < 0) cut = MAX;
      parts.push(piece.slice(0, cut));
      piece = piece.slice(cut);
    }
    if (piece.length) parts.push(piece);
    return parts;
  }

  function split(chars: Array<[string, Node, number]>) {
    const pieces: Array<Array<[string, Node, number]>> = [];
    let cur: Array<[string, Node, number]> = [];
    const close = () => { if (cur.length) pieces.push(cur); cur = []; };
    for (let k = 0; k < chars.length; k++) {
      cur.push(chars[k]);
      const ch = chars[k][0];
      const english = ch === '.' && (k + 1 === chars.length || /\s/.test(chars[k + 1][0])) && /[A-Za-z]/.test((chars[k - 1] || [''])[0]);
      if (ENDERS.test(ch) || english) {
        while (k + 1 < chars.length && (CLOSERS.test(chars[k + 1][0]) || ENDERS.test(chars[k + 1][0]))) cur.push(chars[++k]);
        close();
      }
    }
    close();
    const res: any[] = [];
    for (const piece of pieces) {
      for (const part of limit(piece)) {
        let a = 0;
        let b = part.length;
        while (a < b && /[\s，]/.test(part[a][0])) a++;
        while (b > a && /[\s，]/.test(part[b - 1][0])) b--;
        const kept = part.slice(a, b);
        const text = kept.map(c => c[0]).join('').replace(/\s+/g, ' ');
        if (!SPEAKABLE.test(text)) continue;
        res.push({ text, a: [kept[0][1], kept[0][2]], b: [kept[kept.length - 1][1], kept[kept.length - 1][2] + 1] });
      }
    }
    return res;
  }

  function rangeOf(seg: any): Range | null {
    if (!seg || !seg.a[0].isConnected || !seg.b[0].isConnected) return null;
    const r = document.createRange();
    try { r.setStart(seg.a[0], seg.a[1]); r.setEnd(seg.b[0], seg.b[1]); } catch (_) { return null; }
    return r;
  }

  function source(): any {
    const w = window as any;
    if (S.view === 'mentor') {
      if (w.R && w.R.mode === 'round' && w.R.round) {
        return { root: $('#mentorMsgs'), pane: 'round:' + w.R.round.id, name: '圆桌讨论', anchor: $('.mentor-head') };
      }
      if (w.R && w.R.mode === 'topic' && w.R.topic) {
        return { root: $('#mentorMsgs'), pane: 'topic:' + w.R.topic.topic.id, name: '主题蒸馏', anchor: $('.mentor-head') };
      }
      const cid = w.M && w.M.chat ? w.M.chat.id : 'new';
      return { root: $('#mentorMsgs'), pane: 'mentor:' + cid, name: '老师的回答', anchor: $('.mentor-head') };
    }
    if (S.mode === 'book') {
      const i = S.bookSel ? S.bookSel.i : -1;
      return { root: $('#bkView'), pane: 'book:' + i, name: i === -2 ? '全书总览' : '这一章', anchor: $('#bkView')?.previousElementSibling };
    }
    const tab = ($('.ai-tabs .tab.active') as HTMLElement | null)?.dataset || {};
    if (tab.tab === 'chat') return { root: $('#chatBox'), pane: 'chat', name: 'AI 对话' };
    return { root: $('#summaryBox'), pane: 'summary', name: '课程重点' };
  }

  function loadProgress(): Record<string, any> {
    try {
      const all = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
      const cut = Date.now() - PROGRESS_DAYS * 86400000;
      const kept = Object.entries(all).filter(([, v]: any) => v && v.at > cut).sort((x: any, y: any) => y[1].at - x[1].at).slice(0, PROGRESS_LIMIT);
      return Object.fromEntries(kept);
    } catch (_) { return {}; }
  }

  function saveProgress(done = false): void {
    if (!s) return;
    try {
      const all = loadProgress();
      const seg = s.segs[s.i];
      all[s.key] = { i: s.i, t: seg ? seg.text.slice(0, 30) : '', d: !!done, at: Date.now() };
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
    } catch (_) {}
  }

  function resumeIndex(key: string, segs: any[]): number {
    const p = loadProgress()[key];
    if (!p || p.d) return 0;
    let best = -1;
    segs.forEach((x, k) => { if (x.text.startsWith(p.t) && (best < 0 || Math.abs(k - p.i) < Math.abs(best - p.i))) best = k; });
    return best >= 0 ? best : Math.min(p.i, segs.length - 1);
  }

  function sourceFor(root: HTMLElement): any {
    const w = window as any;
    if (root === $('#bkSrcText') && typeof w.bookSrcSource === 'function') return w.bookSrcSource();
    const src = source();
    return src.root === root ? src : null;
  }

  function start(mode?: any, src: any = source()): void {
    if (!src.root || (!S.path && S.view !== 'mentor')) { toast('先打开一节课'); return; }
    const segs = segments(src.root);
    if (!segs.length) { toast(`${src.name}里还没有可以朗读的文字`); return; }
    stop(true);
    const key = (S.view === 'mentor' ? '' : S.path) + '|' + src.pane;
    let i = 0;
    if (typeof mode === 'number') i = Math.max(0, Math.min(segs.length - 1, mode));
    else if (mode === 'here') i = firstVisible(segs);
    else if (mode !== 'start') i = resumeIndex(key, segs);
    s = { root: src.root, anchor: src.anchor, key, name: src.name, segs, i, state: 'playing', follow: true, handScroll: 0, programmatic: 0, cleanup: [], onClose: src.onClose, src };
    const v = $<HTMLVideoElement>('#video');
    if (v && !v.paused) v.pause();
    mount();
    listen();
    speak();
  }

  function firstVisible(segs: any[]): number {
    const sc = scrollParent(segs[0].a[0].parentElement);
    const top = sc ? sc.getBoundingClientRect().top : 0;
    const k = segs.findIndex(x => { const r = rangeOf(x); return r && r.getBoundingClientRect().bottom > top + 4; });
    return k < 0 ? 0 : k;
  }

  function toggle(): void {
    if (!s) { start(); return; }
    if (s.state === 'playing') {
      s.state = 'paused';
      if (engine() === 'system') { token++; speechSynthesis.cancel(); }
      else if (s.audio) s.audio.pause();
      saveProgress();
      render();
    } else if (s.state === 'ended') {
      s.i = 0;
      speak();
    } else if (s.pendingNext) {
      s.pendingNext = false;
      speak();
    } else if (engine() !== 'system' && s.audio && s.audioI === s.i) {
      s.state = 'playing';
      s.audio.play().catch(() => speak());
      render();
    } else {
      speak();
    }
  }

  function step(d: number): void {
    if (!s) return;
    s.pendingNext = false;
    s.i = Math.max(0, Math.min(s.segs.length - 1, s.i + d));
    speak();
  }

  function stop(quiet = false): void {
    token++;
    if (s) {
      saveProgress(s.state === 'ended');
      s.cleanup.forEach((f: () => void) => f());
      if (s.bar) s.bar.remove();
    }
    stopAudio();
    try { speechSynthesis.cancel(); } catch (_) {}
    if (hasHighlight()) (CSS as any).highlights.delete('tts-speaking');
    for (const p of cache.values()) p.then(u => URL.revokeObjectURL(u)).catch(() => {});
    cache.clear();
    s = null;
    if (!quiet) updateBtn();
  }

  function stopAudio(): void {
    if (s && s.audio) {
      s.audio.onended = s.audio.onerror = null;
      s.audio.pause();
      s.audio = null;
    }
  }

  function finish(): void {
    s.state = 'ended';
    saveProgress(true);
    if (hasHighlight()) (CSS as any).highlights.delete('tts-speaking');
    render();
  }

  function speak(): void {
    if (!s) return;
    const seg = s.segs[s.i];
    if (!seg) return finish();
    if (!rangeOf(seg)) { stop(); toast('内容已经更新，朗读停止了'); return; }
    const my = ++token;
    s.state = 'playing';
    stopAudio();
    highlight();
    render();
    saveProgress();
    if (engine() === 'system') speakSystem(seg, my);
    else { speakOnline(seg, my); prefetch(); }
  }

  function next(): void {
    if (!s) return;
    if (!s.pendingNext) s.i++;
    s.pendingNext = false;
    speak();
  }

  async function speakOnline(seg: any, my: number): Promise<void> {
    const key = cacheKey(seg.text);
    let url: string;
    try {
      url = await fetchAudio(seg.text);
    } catch (e: any) {
      if (my !== token || !s) return;
      s.state = 'paused';
      render();
      toast(`${engine() === 'edge' ? 'Edge 在线朗读' : '百度朗读'}这一句没取到声音（已自动重试 2 次），已暂停在这一句。（${e.message}）`, { error: true, ms: 12000 });
      return;
    }
    if (my !== token || !s) return;
    s.playingKey = key;
    const a = new Audio(url);
    a.playbackRate = rate();
    s.audio = a;
    s.audioI = s.i;
    a.onended = () => { if (my === token) next(); };
    a.onerror = () => { if (my === token) next(); };
    a.play().catch(err => {
      if (my !== token || !s) return;
      s.state = 'paused';
      render();
      toast('朗读播放失败：' + ((err && err.message) || err || '未知错误'), { error: true, ms: 8000 });
    });
  }

  function cacheKey(text: string): string {
    const voice = engine() === 'edge' ? pref('tts_voice', '') : '';
    const voiceEn = engine() === 'edge' ? pref('tts_voice_en', '') : '';
    return engine() + '|' + voice + '|' + voiceEn + '|' + text;
  }

  function fetchAudio(text: string): Promise<string> {
    const voice = engine() === 'edge' ? pref('tts_voice', '') : '';
    const voiceEn = engine() === 'edge' ? pref('tts_voice_en', '') : '';
    const key = engine() + '|' + voice + '|' + voiceEn + '|' + text;
    if (cache.has(key)) {
      const hit = cache.get(key)!;
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }
    const eng = engine();
    const job = (async () => {
      let last: any;
      for (let k = 0; k <= RETRY.length; k++) {
        if (k) await sleep(RETRY[k - 1]);
        try {
          const r = await api('tts', { engine: eng, text, voice, voice_en: voiceEn });
          const bin = atob(r.audio);
          const u8 = new Uint8Array(bin.length);
          for (let j = 0; j < bin.length; j++) u8[j] = bin.charCodeAt(j);
          return URL.createObjectURL(new Blob([u8], { type: r.mime || 'audio/mpeg' }));
        } catch (e) { last = e; }
      }
      throw last;
    })();
    cache.set(key, job);
    job.catch(() => cache.delete(key));
    while (cache.size > CACHE_LIMIT) {
      let victim: string | null = null;
      for (const k of cache.keys()) {
        if (!s || s.playingKey !== k) { victim = k; break; }
      }
      if (!victim) break;
      const p = cache.get(victim)!;
      cache.delete(victim);
      p.then(u => URL.revokeObjectURL(u)).catch(() => {});
    }
    return job;
  }

  function prefetch(): void {
    for (let k = 1; k <= PREFETCH; k++) {
      const x = s.segs[s.i + k];
      if (x) fetchAudio(x.text).catch(() => {});
    }
  }

  function sysVoice(english: boolean): SpeechSynthesisVoice | null {
    const all = speechSynthesis.getVoices();
    const want = pref('tts_sys_voice', '');
    if (english) return all.find(v => /^en-US/i.test(v.lang)) || all.find(v => /^en/i.test(v.lang)) || null;
    return all.find(v => v.name === want) || all.find(v => /^zh/i.test(v.lang)) || null;
  }

  const isEnglish = (t: string) => !/[\u3400-\u9fff]/.test(t) && /[A-Za-z]{2,}/.test(t);

  function speakSystem(seg: any, my: number): void {
    if (!window.speechSynthesis) {
      s.state = 'paused';
      render();
      toast('这台电脑没有系统朗读，请在「声音」里改用 Edge 在线朗读', { error: true });
      return;
    }
    const go = () => {
      if (my !== token || !s) return;
      const u = new SpeechSynthesisUtterance(seg.text);
      const en = isEnglish(seg.text);
      u.lang = en ? 'en-US' : 'zh-CN';
      u.rate = rate();
      const v = sysVoice(en);
      if (v) u.voice = v;
      u.onend = () => { if (my === token && s && s.state === 'playing') next(); };
      speechSynthesis.speak(u);
    };
    if (speechSynthesis.speaking || speechSynthesis.pending) {
      speechSynthesis.cancel();
      setTimeout(go, 60);
    } else go();
  }

  function scrollParent(el: HTMLElement | null): HTMLElement | null {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const st = getComputedStyle(n);
      if (/(auto|scroll)/.test(st.overflowY) && n.scrollHeight > n.clientHeight + 1) return n;
    }
    return null;
  }

  function highlight(): void {
    if (!s) return;
    if (!s.follow && s.handScroll && Date.now() - s.handScroll > RESUME_FOLLOW) s.follow = true;
    const r = rangeOf(s.segs[s.i]);
    if (!r) return;
    document.documentElement.style.setProperty('--tts-hl', (HL[pref('tts_hl', 'yellow')] || HL.yellow)[1]);
    if (hasHighlight()) {
      const H = (window as any).Highlight;
      (CSS as any).highlights.set('tts-speaking', new H(r));
    }
    if (s.follow) reveal(r);
  }

  function reveal(r: Range): void {
    const sc = scrollParent(r.startContainer.parentElement);
    if (!sc) return;
    const rect = r.getBoundingClientRect();
    const box = sc.getBoundingClientRect();
    if (s.src.pane === 'summary' && sc === s.root) {
      const below = rangeOf(s.segs[Math.min(s.i + 3, s.segs.length - 1)]);
      if (rect.top >= box.top && below && below.getBoundingClientRect().bottom <= box.bottom) return;
      const top = rangeOf(s.segs[Math.max(0, s.i - 2)]) || r;
      s.programmatic = Date.now();
      sc.scrollTo({ top: sc.scrollTop + top.getBoundingClientRect().top - box.top - 4, behavior: 'smooth' });
      return;
    }
    if (rect.top >= box.top + 40 && rect.bottom <= box.bottom - BOTTOM_GAP) return;
    s.programmatic = Date.now();
    sc.scrollBy({ top: rect.top - box.top - box.height / 3, behavior: 'smooth' });
  }

  function beforeSummaryRender(root: HTMLElement): any {
    if (!s || s.root !== root) return null;
    const seg = s.segs[s.i];
    const range = rangeOf(seg);
    const sc = range && scrollParent(range.startContainer.parentElement);
    return {
      key: s.key,
      root,
      segs: s.segs,
      index: s.i,
      text: seg && seg.text,
      sc: sc || root,
      top: range && !root.hidden ? range.getBoundingClientRect().top : null,
      scrollTop: (sc || root).scrollTop,
      follow: s.follow,
      state: s.state,
      pendingNext: s.pendingNext,
    };
  }

  function pauseSummaryEdit(root: HTMLElement): void {
    if (!s || s.root !== root) return;
    if (s.summaryEditResume == null) s.summaryEditResume = s.state === 'playing';
    if (s.state !== 'playing') return;
    s.state = 'paused';
    token++;
    stopAudio();
    try { speechSynthesis.cancel(); } catch (_) {}
    render();
  }

  function resumeSummaryEdit(): void {
    if (!s || s.root !== $('#summaryBox') || s.summaryEditResume == null) return;
    const resume = s.summaryEditResume;
    s.summaryEditResume = null;
    if (resume && s.state !== 'ended') { s.pendingNext = false; speak(); }
  }

  function afterSummaryRender(snapshot: any): void {
    if (!snapshot || !s || s.key !== snapshot.key || s.root !== snapshot.root) return;
    const old = snapshot.segs;
    const fresh = segments(s.root);
    const find = (text: string, near: number) => {
      let best = -1;
      let distance = Infinity;
      fresh.forEach((seg, i) => {
        const d = Math.abs(i - near);
        if (seg.text === text && d < distance) { best = i; distance = d; }
      });
      return best;
    };
    let index = snapshot.text ? find(snapshot.text, snapshot.index) : -1;
    const removed = index < 0;
    if (removed) {
      for (let i = snapshot.index + 1; i < old.length && index < 0; i++) index = find(old[i].text, i);
      if (index < 0) index = fresh.length;
    }
    s.segs = fresh;
    s.i = index;
    s.pendingNext = snapshot.pendingNext || (removed && snapshot.state === 'playing');
    const range = rangeOf(s.segs[s.i]);
    if (hasHighlight()) {
      const H = (window as any).Highlight;
      if (range && !s.pendingNext) (CSS as any).highlights.set('tts-speaking', new H(range));
      else (CSS as any).highlights.delete('tts-speaking');
    }
    if (snapshot.sc && snapshot.scrollTop != null) {
      const behavior = snapshot.sc.style.scrollBehavior;
      snapshot.sc.style.scrollBehavior = 'auto';
      if (snapshot.follow && range && snapshot.top != null) {
        snapshot.sc.scrollTop += range.getBoundingClientRect().top - snapshot.top;
      } else snapshot.sc.scrollTop = snapshot.scrollTop;
      snapshot.sc.style.scrollBehavior = behavior;
    }
  }

  function listen(): void {
    const on = (el: HTMLElement, type: string, fn: any, opt?: any) => {
      el.addEventListener(type, fn, opt);
      s.cleanup.push(() => el.removeEventListener(type, fn, opt));
    };
    on(s.root, 'wheel', () => {
      if (Date.now() - s.programmatic < 500) return;
      s.handScroll = Date.now();
      if (s.follow) { s.follow = false; render(); }
    }, { passive: true });
  }

  function mount(): void {
    const bar = (s.bar = document.createElement('div'));
    bar.className = 'tts-bar';
    bar.innerHTML = `<span class="tts-name">朗读${esc(s.name)}</span>
      <button class="btn icon-only small" data-t="prev" title="上一句">${svg('prev')}</button>
      <button class="btn icon-only small tts-main" data-t="play" title="暂停"></button>
      <button class="btn icon-only small" data-t="next" title="下一句">${svg('next')}</button>
      <button class="btn small tts-rate" data-t="rate" title="语速"></button>
      <button class="btn icon-only small" data-t="voice" title="声音">${svg('voice')}</button>
      <button class="btn icon-only small tts-locate" data-t="locate" title="回到朗读位置">${svg('locate')}</button>
      <button class="btn icon-only small" data-t="more" title="更多">${svg('more')}</button>
      <button class="btn icon-only small" data-t="close" title="关闭朗读">${svg('close')}</button>
      <div class="tts-progress"><i></i></div>`;
    (s.anchor || $('.ai-tabs'))!.after(bar);
    bar.onclick = (e: MouseEvent) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-t]');
      if (!b) return;
      e.stopPropagation();
      const t = b.dataset.t!;
      const r = b.getBoundingClientRect();
      if (t === 'prev') step(-1);
      else if (t === 'next') step(1);
      else if (t === 'play') toggle();
      else if (t === 'close') { const f = s.onClose; stop(); if (f) f(); }
      else if (t === 'locate') { s.follow = true; s.handScroll = 0; highlight(); render(); }
      else if (t === 'rate') rateMenu(r);
      else if (t === 'voice') voiceMenu(r);
      else if (t === 'more') moreMenu(r);
    };
  }

  function render(): void {
    updateBtn();
    if (!s || !s.bar) return;
    const play = $('[data-t=play]', s.bar)!;
    const icon = s.state === 'playing' ? 'pause' : s.state === 'ended' ? 'again' : 'play';
    if (play.dataset.icon !== icon) { play.innerHTML = svg(icon); play.dataset.icon = icon; }
    play.title = s.state === 'playing' ? '暂停' : s.state === 'ended' ? '重新朗读' : '继续';
    $('[data-t=rate]', s.bar)!.textContent = rate() + '×';
    s.bar.dataset.follow = String(s.follow);
    const total = s.segs.reduce((n: number, x: any) => n + x.text.length, 0) || 1;
    const read = s.state === 'ended' ? total : s.segs.slice(0, s.i).reduce((n: number, x: any) => n + x.text.length, 0);
    $('.tts-progress i', s.bar)!.style.width = (Math.round(read / total * 1000) / 10) + '%';
  }

  function updateBtn(): void {
    const b = $('#btnTts');
    if (b) {
      b.classList.toggle('primary', !!s && s.state === 'playing');
      b.title = s && s.state === 'playing' ? '暂停朗读' : '朗读课程重点或 AI 回答';
    }
    const bk = $('#bkTts');
    if (bk) {
      bk.classList.toggle('primary', !!s && s.state === 'playing' && s.root === $('#bkView'));
      bk.title = s && s.state === 'playing' ? '暂停朗读' : '朗读这一章笔记';
    }
    const bs = $('#bkSrcTts');
    if (bs) bs.classList.toggle('primary', !!s && s.state === 'playing' && s.root === $('#bkSrcText'));
    const bm = $('#mentorTts');
    if (bm) {
      const reading = !!s && s.root === $('#mentorMsgs');
      bm.classList.toggle('primary', reading && s.state === 'playing');
      bm.title = reading ? (s.state === 'playing' ? '暂停朗读' : s.state === 'ended' ? '重新朗读' : '继续朗读') : '朗读老师的回答';
    }
  }

  const menuItem = (label: string, on: boolean, attr: string) =>
    `<button class="menu-item" ${attr}>${on ? '✓ ' : '<span class="tts-pad"></span>'}${esc(label)}</button>`;

  function rateMenu(r: DOMRect): void {
    showCtx(r.left, r.bottom + 4, RATES.map(x => menuItem(x + '×', x === rate(), `data-rate="${x}"`)).join(''), m => {
      $$('[data-rate]', m).forEach(el => (el as HTMLElement).onclick = () => { m.hidden = true; setRate(+el.dataset.rate!); });
    });
  }

  async function voiceMenu(r: DOMRect): Promise<void> {
    let edge: any[] = [];
    let edgeEn: any[] = [];
    try { ({ edge, edge_en: edgeEn = [] } = await api('tts_voices')); } catch (_) {}
    const eng = engine();
    let html = '<div class="menu-label">朗读来源</div>' + Object.entries(ENGINES).map(([k, v]) => menuItem(v, k === eng, `data-eng="${k}"`)).join('');
    if (eng === 'edge') {
      const cur = pref('tts_voice', (edge[0] || {}).id);
      const curEn = pref('tts_voice_en', (edgeEn[0] || {}).id);
      html += '<div class="menu-label">声音</div>' + edge.map(v => menuItem(v.name, v.id === cur, `data-voice="${esc(v.id)}"`)).join('')
        + (edgeEn.length ? '<div class="menu-label">英文句子用的声音（自动切换）</div>' + edgeEn.map(v => menuItem(v.name, v.id === curEn, `data-voice-en="${esc(v.id)}"`)).join('') : '');
    } else if (eng === 'system' && window.speechSynthesis) {
      const all = speechSynthesis.getVoices();
      const zh = all.filter(v => /^zh/i.test(v.lang));
      const cur = pref('tts_sys_voice', '');
      html += '<div class="menu-label">声音（英文句子自动用系统里的英文声音）</div>' + menuItem('自动选中文声音', !cur, 'data-sys=""')
        + (zh.length ? zh : all).map(v => menuItem(v.name.replace(/^Microsoft /, '').replace(/ - .*$/, ''), v.name === cur, `data-sys="${esc(v.name)}"`)).join('');
    } else if (eng === 'baidu') {
      html += '<div class="menu-label">百度朗读只有一种声音（英文句子自动用英文读）；正在读的句子会发给百度翻译</div>';
    }
    showCtx(r.left, r.bottom + 4, html, m => {
      $$('[data-eng]', m).forEach(el => (el as HTMLElement).onclick = () => { m.hidden = true; change({ tts_engine: el.dataset.eng }); });
      $$('[data-voice]', m).forEach(el => (el as HTMLElement).onclick = () => { m.hidden = true; change({ tts_voice: el.dataset.voice }); });
      $$('[data-voice-en]', m).forEach(el => (el as HTMLElement).onclick = () => { m.hidden = true; change({ tts_voice_en: el.dataset.voiceEn }); });
      $$('[data-sys]', m).forEach(el => (el as HTMLElement).onclick = () => { m.hidden = true; change({ tts_sys_voice: el.dataset.sys }); });
    });
  }

  function moreMenu(r: DOMRect): void {
    const cur = pref('tts_hl', 'yellow');
    showCtx(
      r.left,
      r.bottom + 4,
      menuItem('从头朗读', false, 'data-from="start"') + menuItem('从当前屏幕开始朗读', false, 'data-from="here"')
      + '<div class="menu-label">高亮颜色</div>' + Object.entries(HL).map(([k, v]) => menuItem(v[0], k === cur, `data-hl="${k}"`)).join(''),
      m => {
        $$('[data-from]', m).forEach(el => (el as HTMLElement).onclick = () => { m.hidden = true; start(el.dataset.from, (s && s.src) || source()); });
        $$('[data-hl]', m).forEach(el => (el as HTMLElement).onclick = () => {
          m.hidden = true;
          S.settings.tts_hl = el.dataset.hl;
          savePrefs();
          highlight();
        });
      }
    );
  }

  function setRate(x: number): void {
    S.settings.tts_rate = x;
    savePrefs();
    if (!s) return;
    if (s.audio) s.audio.playbackRate = x;
    else if (engine() === 'system' && s.state === 'playing') speak();
    render();
  }

  function change(patch: Record<string, any>): void {
    Object.assign(S.settings, patch);
    savePrefs();
    if (!s) return;
    for (const p of cache.values()) p.then(u => URL.revokeObjectURL(u)).catch(() => {});
    cache.clear();
    if (s.state === 'playing') speak();
    else render();
  }

  function button(src: any = source()): void {
    if (s && s.root === src.root && s.key.endsWith('|' + src.pane)) toggle();
    else start(undefined, src);
  }

  function sentenceAt(segs: any[], x: number, y: number): number {
    const p = (document as any).caretRangeFromPoint && (document as any).caretRangeFromPoint(x, y);
    if (p) {
      const k = segs.findIndex(seg => {
        const r = rangeOf(seg);
        try { return !!r && r.comparePoint(p.startContainer, p.startOffset) === 0; } catch (_) { return false; }
      });
      if (k >= 0) return k;
    }
    return segs.findIndex(seg => {
      const r = rangeOf(seg);
      return !!r && [...r.getClientRects()].some(b => x >= b.left - 2 && x <= b.right + 2 && y >= b.top - 2 && y <= b.bottom + 2);
    });
  }

  function init(): void {
    const btnTts = $('#btnTts');
    const bkTts = $('#bkTts');
    if (btnTts) btnTts.onclick = () => button();
    if (bkTts) bkTts.onclick = () => button();
    for (const id of ['#summaryBox', '#chatBox', '#bkView', '#bkSrcText', '#mentorMsgs']) {
      const root = $(id);
      if (!root) continue;
      root.addEventListener('dblclick', (e: MouseEvent) => {
        if ((e.target as HTMLElement).closest('a.tslink, a.pglink, button, img, svg, pre, .msg.user, .tts-skip')) return;
        const src = sourceFor(root);
        if (!src) return;
        const live = s && s.root === root;
        const segs = live ? s.segs : segments(root);
        const k = sentenceAt(segs, e.clientX, e.clientY);
        if (k < 0) return;
        setTimeout(() => { try { getSelection()?.removeAllRanges(); } catch (_) {} }, 30);
        if (!live) { start(k, src); return; }
        if (k === s.i && s.state !== 'ended') { toggle(); return; }
        s.i = k;
        s.follow = true;
        s.handScroll = 0;
        speak();
      });
    }
    if (window.speechSynthesis) speechSynthesis.getVoices();
  }

  return {
    init,
    start,
    toggle,
    stop,
    button,
    segments,
    isEnglish,
    beforeSummaryRender,
    afterSummaryRender,
    pauseSummaryEdit,
    resumeSummaryEdit,
    active: () => s,
    _state: () => s && { i: s.i, state: s.state, follow: s.follow, n: s.segs.length },
  };
})();

export function ttsInit(): void { TTS.init(); }
export function ttsStop(quiet = false): void { TTS.stop(quiet); }
export function ttsStart(box: HTMLElement, mode?: any): void {
  TTS.start(mode, { root: box, pane: box.id, name: '' });
}
