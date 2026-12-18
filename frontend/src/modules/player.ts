import { S } from '../core/state';
import { $, clamp, fmt } from '../core/dom';
import { api } from '../core/api';
import { fail, toast } from '../components/toast';
import { savePrefs, applyLayout } from './theme';
import { cueEl, ensureCueRendered, findIndex, isEditing, renderCues, updateSaveLabel } from './subtitles';
import { syncUndoButtons } from '../core/undo';

export interface PlayerBridge {
  setMode: (mode: string) => void;
  switchView: (view: string) => void;
  revealInLibrary: (path: string) => void;
  renderLibrary: () => void;
  patchLibDomOnly: (path: string, patch: { pos: number; duration: number }) => void;
  libFiles: () => any[];
  busyNotice: (d: any) => void;
  renderTeacherSelect: () => void;
  renderSummary: () => void;
  renderChat: () => void;
  updateButtons: () => void;
  updateLoopHint: () => void;
  flushSave: () => Promise<boolean>;
  toggleSummaryEdit: (on: boolean) => void;
  openBook: (d: any) => void;
  runJob: (id: string, label: string, opts?: any) => Promise<boolean>;
  stopTts: () => void;
  isSummaryEditing: () => boolean;
  reattachJobsForPath?: (path: string) => boolean;
  applyBgLiveSnapshot?: (path: string, snap: any) => void;
}

let bridge: PlayerBridge | null = null;
let posAt = 0;
let cueFollowFrame = 0;
let lastOverlayKey = '';

export function resetOverlayCache(): void {
  lastOverlayKey = '';
}

export function savePosition(force = false): Promise<any> {
  const v = $<HTMLVideoElement>('#video');
  if (!v || !S.path || S.resumePending || !v.getAttribute('src') || !isFinite(v.duration) || !v.duration) {
    return Promise.resolve();
  }
  const now = Date.now();
  if (!force && now - posAt < 5000) return Promise.resolve();
  posAt = now;
  const t = v.currentTime > v.duration - 3 ? 0 : v.currentTime;
  // 局部原地更新进度条与已看时间，彻底消除每 5 秒全量重绘媒体库
  bridge?.patchLibDomOnly(S.path, { pos: t, duration: v.duration });
  return api('position', { path: S.path, t, d: v.duration }).catch(() => {});
}

export function setupPlayer(d: any): void {
  const v = $<HTMLVideoElement>('#video')!;
  const audio = !d.info.has_video;
  $('#playerWrap')!.classList.toggle('audio', audio);
  $('#audioCover')!.hidden = !audio;
  $('#audioName')!.textContent = d.doc.title;
  S.srcSeq = (S.srcSeq || 0) + 1;
  v.removeAttribute('src');
  v.load();
  resetOverlayCache();
  applyLayout();
  if (d.src) setSource(d.src);
}

export function setSource(src: string): void {
  const v = $<HTMLVideoElement>('#video')!;
  const seq = (S.srcSeq = (S.srcSeq || 0) + 1);
  const path = S.path;
  S.resumePending = S.resumeAt > 3;
  v.src = src;
  v.playbackRate = +($<HTMLSelectElement>('#speed')?.value || 1);
  v.addEventListener('loadedmetadata', () => {
    if (seq !== S.srcSeq || S.path !== path) return;
    const j = S.jumpTo;
    if (j && S.path && j.path === S.path.toLowerCase()) {
      S.jumpTo = null;
      S.resumePending = false;
      v.currentTime = Math.min(j.t, Math.max(0, (v.duration || j.t) - 1));
      v.play().catch(() => {});
      return;
    }
    const t = S.resumeAt;
    if (S.resumePending && t < (v.duration || 0) - 3) {
      v.currentTime = t;
      toast(`从上次的 ${fmt(t)} 继续`, {
        action: { label: '从头播放', run: () => { v.currentTime = 0; savePosition(true); } },
        ms: 6000,
      });
    }
    S.resumePending = false;
  }, { once: true });
}

export const FOLLOW_KEEP = 3;

export function followCue(i: number): void {
  const box = $('#cues');
  if (!box) return;
  const el = ensureCueRendered(i);
  if (!el) return;
  const B = box.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const below = cueEl(Math.min(i + FOLLOW_KEEP, S.doc.segments.length - 1)) || el;
  if (r.top >= B.top && r.bottom <= B.bottom && below.getBoundingClientRect().bottom <= B.bottom) return;
  const top = cueEl(Math.max(0, i - FOLLOW_KEEP + 1)) || el;
  const preferred = top.getBoundingClientRect().top - B.top - 4;
  const ensureVisible = r.height <= B.height - 8 ? r.bottom - B.bottom + 4 : r.top - B.top - 4;
  box.scrollTo({ top: box.scrollTop + Math.max(preferred, ensureVisible), behavior: 'smooth' });
}

export function refollowActiveCue(): void {
  const v = $<HTMLVideoElement>('#video');
  const box = $('#cues');
  if (!v || !box || v.paused || !S.settings?.follow || isEditing() || Date.now() - S.userScrollAt < 2500 || cueFollowFrame) return;
  cueFollowFrame = requestAnimationFrame(() => {
    cueFollowFrame = 0;
    if (v.paused || !S.settings?.follow || isEditing()) return;
    const behavior = box.style.scrollBehavior;
    box.style.scrollBehavior = 'auto';
    updateActive(true);
    box.style.scrollBehavior = behavior;
  });
}

export function updateLoopHint(): void {
  const on = $<HTMLInputElement>('#optLoop')?.checked;
  const seg = on && S.doc && S.loopIdx != null ? S.doc.segments[S.loopIdx] : null;
  const text = !on ? '' : seg ? `正在循环 ${fmt(seg.start)} 这一句` : '单句循环已打开';
  const h = $('#loopHint');
  if (!h) return;
  if (h.textContent !== text) h.textContent = text;
  h.hidden = !on;
}

export function updateActive(force = false, preservePlayback = false): void {
  if (!S.doc) return;
  const v = $<HTMLVideoElement>('#video')!;
  const t = v.currentTime || 0;
  const segs = S.doc.segments || [];
  let i = findIndex(t);

  if ($<HTMLInputElement>('#optLoop')?.checked && S.loopIdx != null && segs[S.loopIdx] && !v.paused) {
    const seg = segs[S.loopIdx];
    if (t >= seg.end - 0.03 || t < seg.start - 0.5) {
      v.currentTime = seg.start;
      return;
    }
    i = S.loopIdx;
  }

  if (i !== S.active || force) {
    const old = cueEl(S.active);
    if (old) old.classList.remove('active');
    S.active = i;
    const el = cueEl(i) || (!preservePlayback && S.settings?.follow && !v.paused ? ensureCueRendered(i) : null);
    if (el) {
      el.classList.add('active');
      const recentlyScrolled = Date.now() - S.userScrollAt < 2500;
      if (S.settings?.follow && !isEditing() && !recentlyScrolled && !v.paused && !preservePlayback) {
        followCue(i);
      }
    }
  }
  updateLoopHint();

  // 性能黑洞 #1 修复：只在字幕内容或显示状态实际变化时才更新 #overlay（使用 textContent，零 innerHTML 重绘）
  if (S.settings?.overlay) {
    const seg = segs[i];
    const show = !!(seg && t <= seg.end + 0.6);
    const srcText = show ? (seg.text || '') : '';
    const trText = show && S.settings.show_tr && seg.tr ? seg.tr : '';
    const key = `${i}|${show ? 1 : 0}|${srcText}|${trText}`;
    if (key !== lastOverlayKey) {
      lastOverlayKey = key;
      const ov = $('#overlay')!;
      ov.textContent = '';
      if (show) {
        ov.appendChild(document.createTextNode(srcText));
        if (trText) {
          const sp = document.createElement('span');
          sp.className = 'o-tr';
          sp.textContent = trText;
          ov.appendChild(sp);
        }
      }
    }
  } else if (lastOverlayKey) {
    lastOverlayKey = '';
    const ov = $('#overlay');
    if (ov) ov.textContent = '';
  }
}

export function seek(t: number, play = false): void {
  const v = $<HTMLVideoElement>('#video');
  if (!v || !v.getAttribute('src')) return;
  v.currentTime = Math.max(0, t + 0.01);
  if (play) v.play().catch(() => {});
  setTimeout(() => updateActive(true), 30);
}

export async function openPath(path: string): Promise<void> {
  if (S.job && !(S.jobInfo && S.jobInfo.id === S.job && S.jobInfo.detachable)) {
    toast('这个任务做完前不能切换（只要几十秒），请稍等或点上方的「取消」', { error: true });
    return;
  }
  const seq = (S.openSeq = (S.openSeq || 0) + 1);
  if (S.chatAbort && (S.chatAbort as any).isChat) {
    try { S.chatAbort.abort(); } catch (_) {}
    S.chatAbort = null;
  }
  const BOOK_RE = (window as any).BOOK_FILE_RE as RegExp;
  const want = BOOK_RE.test(path) ? 'book' : 'course';
  if (S.view !== want) bridge?.switchView(want);
  try {
    await bridge?.flushSave();
    if (seq !== S.openSeq) return;
    const d = await api('open', { path });
    if (seq !== S.openSeq) return;
    if (S.job && S.jobInfo && S.jobInfo.path.toLowerCase() !== d.path.toLowerCase()) {
      S.detached.set(S.job, S.jobInfo);
      if (S.jobInfo.label !== '正在准备播放…') {
        toast(`《${S.jobInfo.title}》的「${S.jobInfo.label.replace(/[…\s]+$/, '').replace(/中$/, '')}」会在后台接着做，做完会提示你`, { ms: 7000 });
      }
      S.job = null;
      S.chatAbort = null;
      bridge?.updateButtons();
    }
    bridge?.stopTts();
    if (d.kind === 'book') { bridge?.openBook(d); return; }
    bridge?.setMode('media');
    S.resumeAt = d.position || 0;
    S.path = d.path;
    S.doc = d.doc;
    S.info = d.info;
    S.undo = [];
    S.redo = [];
    S.sumUndo = [];
    S.sumRedo = [];
    S.searchQuery = '';
    S.hits = [];
    S.hitPos = -1;
    const searchEl = $<HTMLInputElement>('#search');
    if (searchEl) searchEl.value = '';
    const searchCnt = $('#searchCount');
    if (searchCnt) searchCnt.textContent = '';
    syncUndoButtons();
    S.active = -1;
    S.dirty = false;
    bridge?.revealInLibrary(d.path);
    $<HTMLInputElement>('#optLoop')!.checked = false;
    S.loopIdx = null;
    updateLoopHint();
    S.docStale = (bridge?.libFiles() || []).some(it => it.stale && it.path.toLowerCase() === d.path.toLowerCase());
    S.lastSaved = d.doc.updated || null;
    S.rev = d.doc.rev || 0;
    S.summaryChanges = d.summary_changes || 0;
    S.summaryOutdated = !!d.summary_outdated;
    S.pending = d.pending || [];
    S.noSummary = !!d.no_summary;
    S.folderAsr = d.folder_asr || '';
    S.folderAsrModel = d.folder_asr_model || '';
    $<HTMLButtonElement>('#btnUndo')!.disabled = true;
    $('#empty')!.hidden = true;
    $('#stageMain')!.hidden = false;
    $('#fileTitle')!.textContent = d.doc.title;
    $('#fileTitle')!.title = d.path;
    document.title = `${d.doc.title} - 猛人学习`;
    if (bridge?.isSummaryEditing()) bridge.toggleSummaryEdit(false);
    setupPlayer(d);
    bridge?.renderTeacherSelect();
    renderCues();
    bridge?.renderSummary();
    bridge?.renderChat();
    bridge?.updateButtons();
    const reattached = bridge?.reattachJobsForPath?.(d.path);
    if (!reattached) bridge?.applyBgLiveSnapshot?.(d.path, d.bg_live);
    updateSaveLabel();
    $<HTMLInputElement>('#optReviewed')!.checked = !!S.doc.reviewed;
    bridge?.renderLibrary();
    bridge?.busyNotice(d);
    if (d.convert_job) {
      bridge?.runJob(d.convert_job, '正在准备播放…', {
        onDone: (job: any) => setSource(job.result.src),
        detachable: true,
        quiet: true,
      });
    }
  } catch (e) {
    if (seq === S.openSeq) fail(e);
  }
}

export function bindPlayer(b: PlayerBridge): void {
  bridge = b;
  const v = $<HTMLVideoElement>('#video');
  if (!v) return;
  v.addEventListener('timeupdate', () => { updateActive(); savePosition(); });
  v.addEventListener('pause', () => savePosition(true));
  v.addEventListener('ended', () => { savePosition(true); });
  v.addEventListener('seeked', () => updateActive(true));
  $<HTMLSelectElement>('#speed')!.onchange = e => { v.playbackRate = +(e.target as HTMLSelectElement).value; };
  $<HTMLInputElement>('#optFollow')!.onchange = e => { S.settings.follow = (e.target as HTMLInputElement).checked; savePrefs(); };
  $<HTMLInputElement>('#optTr')!.onchange = e => { S.settings.show_tr = (e.target as HTMLInputElement).checked; applyLayout(); savePrefs(); };
  $<HTMLInputElement>('#optOverlay')!.onchange = e => { S.settings.overlay = (e.target as HTMLInputElement).checked; resetOverlayCache(); applyLayout(); savePrefs(); updateActive(true); };
  $<HTMLInputElement>('#optLoop')!.onchange = e => {
    const on = (e.target as HTMLInputElement).checked;
    S.loopIdx = on ? (S.active >= 0 ? S.active : Math.max(0, findIndex(v.currentTime || 0))) : null;
    updateLoopHint();
  };
  $('#loopHint')!.onclick = () => {
    $<HTMLInputElement>('#optLoop')!.checked = false;
    S.loopIdx = null;
    updateLoopHint();
  };
}
