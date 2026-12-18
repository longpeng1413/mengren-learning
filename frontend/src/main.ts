import { S } from './core/state';
import { $, $$, clamp, esc, fmt, safeSetHtml, sleep } from './core/dom';
import { api, rawApi, bridgeReady, logToFile } from './core/api';
import { hideCtx } from './components/contextMenu';
import { installEventBridge } from './core/events';
import { bookMd, md } from './core/markdown';
import { showConfirm, showPrompt } from './components/modal';
import { pushCueUndo } from './core/undo';
import { fail, toast } from './components/toast';
import { initCommandPalette, openCommandPalette } from './components/commandPalette';
import { initTaskCenter, openTaskCenter } from './components/taskCenter';
import { TEXT_AREAS, applyLayout, applyLook, areaTextStyle, initThemeAndLayoutUi, savePrefs, setPane, taskAi } from './modules/theme';
import { applyBg, applyBgLiveSnapshot, bgAdd, bgMenu, initJobs, pollBg, reattachJobsForPath, renderBgBar, runJob, runSteps, stageOf } from './modules/jobs';
import { SE, bindShotEditor, marksKey, openShotEdit, seClose, seTextBox } from './modules/shotedit';
import { TTS, ttsInit, ttsStart, ttsStop } from './modules/tts';
import {
  bindSubtitles,
  cueAction,
  cueEl,
  ensureCueRendered,
  findIndex,
  flushSave,
  frameUrl,
  isEditing,
  markDirty,
  placeSubShots,
  recordFix,
  redo,
  renderCues,
  save,
  snapshot,
  undo,
  updateCueHighlights,
  updateSaveLabel,
  useVersion,
} from './modules/subtitles';
import { bindSubSearch, runSearch } from './modules/subSearch';
import {
  bindPlayer,
  followCue,
  openPath,
  refollowActiveCue,
  savePosition,
  seek,
  updateActive,
  updateLoopHint,
} from './modules/player';
import {
  BOOK_FILE_RE,
  bindLibrary,
  folderMenu,
  insideDir,
  itemHTML,
  kindOf,
  libFiles,
  libNode,
  libReorder,
  loadLibrary,
  patchLibDomOnly,
  renameNode,
  renderLibrary,
  revealInLibrary,
  siblings0,
  syncLibFromDoc,
} from './modules/library';
import {
  askPdfPath,
  bindSummary,
  doClip,
  isSummaryEditing,
  moveSumShot,
  openSizeMenu,
  openSumEditor,
  printDoc,
  printSubs,
  printSummary,
  renderSummary,
  renderSummaryStale,
  showLightbox,
  sizeAllShots,
  stripTs,
  sumDelete,
  sumRedo,
  sumUndo,
  systemPrint,
  toggleSummaryEdit,
} from './modules/summary';
import {
  bindChatAndActions,
  doSummary,
  findNewTerms,
  liveView,
  openPipeline,
  openTerms,
  openTranscribe,
  renderChat,
  reviewToast,
  runReview,
  startCorrect,
  startTranscribe,
  startTranslate,
  stepResult,
} from './modules/chat';
import {
  applyBookLayout,
  bindBook,
  bookClip,
  bookLayout,
  bookLive,
  bookOrganize,
  bookOverview,
  bookSrcSource,
  keepNotes,
  openBook,
  renderBook,
  saveBookLayout,
  setMode,
  setNoteMode,
  syncBookFromDisk,
} from './modules/book';
import { M, answerHTML, bindMentor, loadMentors, markLabels, mentorAsk, openDistill, openMentor, renderMentorMsgs, switchView } from './modules/mentor';
import { R, bindRound, loadRounds, openMulti, openRound, roundAction, roundAsk, roundListHTML, roundNames, renderRoundHead, renderRoundMsgs } from './modules/round';
import {
  bindSettings,
  checkUpdate,
  collectSettings,
  dbAccts,
  fillDbPickers,
  getEditingTeacher,
  loadSettings,
  openSettings,
  openTermsFile,
  refreshSettingsOnly,
  renderAiTasks,
  renderDoubaoAccounts,
  renderTeacherSelect,
  saveSettings,
  saveTeacher,
  setDocTeacher,
  setEditingTeacher,
  setTermsFile,
  showSection,
  teacherById,
  teacherFormDirty,
  teacherOptions,
  viewTermsFile,
} from './modules/settings';
import { bindHelp } from './modules/help';

function closeMenus(): void {
  $$('.menu.open').forEach(m => m.classList.remove('open'));
  hideCtx();
}

function releaseMedia(): void {
  const v = $<HTMLVideoElement>('#video');
  try {
    v?.pause();
    v?.removeAttribute('src');
    v?.load();
  } catch (_) {}
  const pdf = $<HTMLIFrameElement>('#bookPdf');
  if (pdf && pdf.getAttribute('src')) pdf.src = 'about:blank';
}

function busyNotice(d: any): void {
  if (d.busy) toast(`后台正在自动整理这节课（${d.busy.since} 开始）。整理完之前在这里改的内容，保存时会先问你。`, { ms: 9000 });
}

function updateButtons(): void {
  if (S.mode === 'book') {
    const btnSumShot = $('#btnSumShot');
    if (btnSumShot) btnSumShot.hidden = true;
    const busy = !!S.job;
    const done = S.doc && (S.doc.chapters || []).some((c: any) => (c.md || '').trim());
    $<HTMLButtonElement>('#btnSave')!.disabled = !S.doc;
    $<HTMLButtonElement>('#btnClip')!.disabled = !done || busy;
    ['#bkRun', '#bkRunAll', '#bkAiToc', '#bkAddCh'].forEach(s => { $<HTMLButtonElement>(s)!.disabled = busy; });
    $<HTMLButtonElement>('#bkOverview')!.disabled = busy || !done;
    return;
  }
  const has = S.doc && S.doc.segments.length > 0;
  const busy = !!S.job;
  $<HTMLButtonElement>('#btnTranscribe')!.disabled = !S.doc || busy;
  $<HTMLButtonElement>('#btnPipeline')!.disabled = !S.doc || busy;
  $<HTMLButtonElement>('#btnCorrect')!.disabled = !has || busy;
  $<HTMLButtonElement>('#btnTranslate')!.disabled = !has || busy;
  $<HTMLButtonElement>('#btnSave')!.disabled = !S.doc;
  $<HTMLButtonElement>('#btnExport')!.disabled = !has;
  $<HTMLButtonElement>('#btnClip')!.disabled = !has;
  $<HTMLButtonElement>('#btnSummary')!.disabled = !has;
  const vid = !!(S.info && S.info.has_video);
  const subShot = $<HTMLButtonElement>('#btnSubShot')!;
  subShot.hidden = !vid;
  subShot.disabled = !has || busy;
  $<HTMLButtonElement>('#btnSubPrint')!.disabled = $<HTMLButtonElement>('#btnSubPdf')!.disabled = !has;
  $<HTMLButtonElement>('#btnReview')!.disabled = !has || busy || !(S.doc && (S.doc.summary || '').trim()) || !!S.chatAbort;
  const isSumTab = !!$('.ai-tabs .tab[data-tab="summary"]')?.classList.contains('active');
  const sumShot = $<HTMLButtonElement>('#btnSumShot')!;
  sumShot.hidden = !vid || !isSumTab;
  sumShot.disabled = !(S.doc && (S.doc.summary || '').trim()) || busy || !!S.chatAbort;
  const btnPrint = $<HTMLButtonElement>('#btnPrint')!;
  const btnPdf = $<HTMLButtonElement>('#btnPdf')!;
  btnPrint.hidden = !isSumTab;
  btnPdf.hidden = !isSumTab;
  const printTsWrap = $('#optPrintTsSumWrap');
  if (printTsWrap) printTsWrap.hidden = !isSumTab;
  btnPrint.disabled = btnPdf.disabled = !(S.doc && (S.doc.summary || '').trim()) || !!S.chatAbort;
  const btnTerms = $<HTMLButtonElement>('#btnTerms')!;
  btnTerms.disabled = !has || busy;
  const pend = S.doc && S.doc.terms_pending;
  const nPend = pend ? pend.terms.length + pend.errors.length : 0;
  btnTerms.textContent = nPend ? `新术语 ${nPend}` : '新术语';
  btnTerms.classList.toggle('primary', !!nPend);
  $<HTMLButtonElement>('#btnSend')!.disabled = !has;
}

async function reloadDoc(): Promise<void> {
  if (S.dirty) await save();
  const r = await api('doc', { path: S.path });
  S.doc = r.doc;
  S.rev = r.doc.rev || 0;
  S.lastSaved = r.doc.updated || S.lastSaved;
  S.dirty = false;
  S.docStale = !!r.stale;
  S.summaryChanges = r.summary_changes || 0;
  S.summaryOutdated = !!r.summary_outdated;
  S.pending = r.pending || [];
  syncLibFromDoc();
}

function renderDoc(): void {
  if (S.mode === 'book') {
    renderBook();
    updateButtons();
    updateSaveLabel();
    return;
  }
  renderTeacherSelect();
  renderCues();
  renderSummary();
  updateButtons();
  updateSaveLabel();
  $<HTMLInputElement>('#optReviewed')!.checked = !!S.doc.reviewed;
}

async function pickAndOpen(): Promise<void> {
  try {
    const { path } = await api('pick_media');
    if (path) openPath(path);
  } catch (e) { fail(e); }
}

function renderVersions(): void {
  const m = $('#menuVersions');
  if (!m) return;
  const vs = (S.doc && S.doc.versions) || [];
  m.innerHTML = `<div class="menu-label">历史版本</div>`
    + (vs.length ? vs.map((v: any, i: number) => `<button class="menu-item" data-ver="${i}">恢复：${esc(v.at)}（${v.count} 句）</button>`).join('')
      : '<div class="menu-label">还没有保存过历史版本</div>')
    + `<div class="menu-sep"></div><button class="menu-item danger" data-ver="clear" ${S.doc && S.doc.segments.length ? '' : 'disabled'}>清空当前字幕</button>`;
}

async function showRecent(target: HTMLElement): Promise<void> {
  try {
    const { items } = await api('recent');
    target.innerHTML = items.length
      ? '<div class="menu-label">最近打开</div>' + items.slice(0, 6).map((r: any) => `<button class="menu-item" data-open="${esc(r.path)}" title="${esc(r.path)}">${esc(r.title)}<small>${esc(r.path)}</small></button>`).join('')
      : '';
  } catch (e) { fail(e); }
}

function bindGlobal(): void {
  const v = $<HTMLVideoElement>('#video')!;
  $('#btnOpen')!.onclick = pickAndOpen;
  $('#btnOpen2')!.onclick = pickAndOpen;
  $('#btnSave')!.onclick = () => { if (S.doc) { S.dirty = true; save(false); } };
  $('#btnClip')!.onclick = () => { if (S.doc) { if (S.mode === 'book') bookClip(); else doClip(); } };

  $('#btnExport')!.onclick = e => {
    e.stopPropagation();
    const m = $('#menuExport')!;
    const o = !m.classList.contains('open');
    closeMenus();
    if (o) m.classList.add('open');
  };
  $$('#menuExport [data-export]').forEach(b => (b as HTMLElement).onclick = async () => {
    closeMenus();
    if (!S.doc) return;
    const fmtKind = (b as HTMLElement).dataset.export!;
    const mode = $<HTMLInputElement>('input[name=exMode]:checked')?.value || 'both';
    const stamps = $<HTMLInputElement>('#exStamps')?.checked ?? true;
    try {
      const r = await api('export', { path: S.path, doc: S.doc, format: fmtKind, mode, stamps });
      if (r.path) toast('已下载：' + r.path);
    } catch (e) { fail(e); }
  });

  $('#btnVersions')!.onclick = e => {
    e.stopPropagation();
    const m = $('#menuVersions')!;
    const o = !m.classList.contains('open');
    closeMenus();
    if (o) { renderVersions(); m.classList.add('open'); }
  };
  $('#menuVersions')!.addEventListener('click', e => {
    e.stopPropagation();
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ver]');
    if (b && !(b as HTMLButtonElement).disabled) { closeMenus(); useVersion(b.dataset.ver!); }
  });

  document.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    const recentItem = target.closest<HTMLElement>('#recentList [data-open]');
    if (recentItem) { closeMenus(); openPath(recentItem.dataset.open!); return; }
    if (!target.closest('.menu, #ctxMenu, [data-area-text], #areaTextMenu')) closeMenus();
  });

  // 拖放打开
  const dz = $('#dropZone')!;
  const hasFiles = (e: DragEvent) => !!e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
  document.addEventListener('dragover', e => { e.preventDefault(); if (hasFiles(e)) dz.classList.add('drag'); });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) dz.classList.remove('drag'); });
  document.addEventListener('drop', e => {
    e.preventDefault();
    dz.classList.remove('drag');
    const files = e.dataTransfer && e.dataTransfer.files;
    const w = window as any;
    if (!files || !files.length || !(w.chrome && w.chrome.webview && w.chrome.webview.postMessageWithAdditionalObjects)) return;
    w.chrome.webview.postMessageWithAdditionalObjects('FilesDropped', files);
    api('dropped', { names: [...files].map(f => f.name) }).then(r => { if (r.path) openPath(r.path); }).catch(fail);
  });

  // 全局快捷键
  document.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]')) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    // 全局快搜 & 命令面板 Ctrl+P / Ctrl+Shift+K
    if (ctrl && (key === 'p' || (key === 'k' && e.shiftKey))) {
      e.preventDefault();
      openCommandPalette();
      return;
    }

    if (S.view === 'mentor') return;
    const inField = (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]');
    if (ctrl && key === 's') { e.preventDefault(); if (S.doc) { S.dirty = true; save(false); } return; }
    if (ctrl && key === 'o') { e.preventDefault(); pickAndOpen(); return; }
    if (!S.doc || S.mode === 'book') return;

    if (ctrl && key === 'k' && !e.shiftKey) {
      e.preventDefault();
      v.paused ? v.play() : v.pause();
      return;
    }

    if (ctrl && e.key === 'ArrowLeft') { e.preventDefault(); v.currentTime = Math.max(0, v.currentTime - 3); return; }
    if (ctrl && e.key === 'ArrowRight') { e.preventDefault(); v.currentTime += 3; return; }
    if (ctrl && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const segs = Array.isArray(S.doc.segments) ? S.doc.segments : [];
      if (!segs.length) return;
      const i = clamp(S.active + (e.key === 'ArrowUp' ? -1 : 1), 0, segs.length - 1);
      if (segs[i]) {
        seek(segs[i].start, !v.paused);
        S.loopIdx = i;
        ensureCueRendered(i)?.scrollIntoView({ block: 'center' });
      }
      return;
    }
    if (ctrl && key === 'z' && !e.shiftKey && !inField) {
      e.preventDefault();
      if (S.undoTarget === 'sum') { if (!sumUndo()) undo(); }
      else if (S.undo.length) undo();
      else sumUndo();
      return;
    }
    if (ctrl && (key === 'y' || (key === 'z' && e.shiftKey)) && !inField) {
      e.preventDefault();
      if (S.undoTarget === 'sum') { if (!sumRedo()) redo(); }
      else if (S.redo.length) redo();
      else sumRedo();
      return;
    }
    if (ctrl && key === 'f') { e.preventDefault(); $('#search')?.focus(); return; }
    if (e.key === ' ' && !inField && !(e.target as HTMLElement).closest('button')) {
      e.preventDefault();
      v.paused ? v.play() : v.pause();
    }
  });

  window.addEventListener('resize', () => applyLayout());
}

// 绑定全局错误日志
window.addEventListener('error', e => logToFile('error', `${e.message} @ ${e.filename}:${e.lineno}:${e.colno}\n${e.error && e.error.stack || ''}`));
window.addEventListener('unhandledrejection', e => logToFile('error', '未处理的异步错误：' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));

// 安装事件总线
installEventBridge();

// 绑定各业务模块
initThemeAndLayoutUi();
ttsInit();
bindShotEditor();
bindHelp();

initJobs({
  updateButtons,
  loadLibrary,
  reloadDoc,
  renderDoc,
  openPath,
  doClip,
  openTerms,
  renderSummary,
  renderSummaryStale,
  renderCues,
});

bindSubtitles({
  syncLibFromDoc,
  updateButtons,
  renderSummaryStale,
  savePosition,
  openPath,
  seek,
  updateActive,
  runSearch,
  refollowActiveCue,
  followCue,
  showLightbox,
  sumUndo,
  openSizeMenu,
  sizeAllShots,
});

bindSubSearch({
  ensureCueRendered,
  cueEl,
  updateCueHighlights,
  snapshot,
  recordFix,
  markDirty,
  renderCues,
});

bindPlayer({
  setMode,
  switchView,
  revealInLibrary,
  renderLibrary,
  patchLibDomOnly,
  libFiles,
  busyNotice,
  renderTeacherSelect,
  renderSummary,
  renderChat,
  updateButtons,
  updateLoopHint,
  flushSave,
  toggleSummaryEdit,
  openBook,
  runJob,
  stopTts: ttsStop,
  isSummaryEditing,
  reattachJobsForPath,
  applyBgLiveSnapshot,
});

bindLibrary({
  openPath,
  flushSave,
  switchView,
  openDistill,
  teacherOptions,
  teacherById,
  fillDbPickers,
  releaseMedia,
});

bindSummary({
  syncLibFromDoc,
  updateButtons,
  loadLibrary,
  seek,
  runSteps,
  renderDoc,
  stepResult,
  stageOf,
  reviewToast,
  liveView,
  ttsPauseSummaryEdit: box => TTS.pauseSummaryEdit(box),
  ttsResumeSummaryEdit: () => TTS.resumeSummaryEdit(),
  ttsBeforeSummaryRender: box => TTS.beforeSummaryRender(box),
  ttsAfterSummaryRender: pb => TTS.afterSummaryRender(pb),
});

bindChatAndActions({
  teacherById,
  teacherOptions,
  renderTeacherSelect,
  fillDbPickers,
  updateButtons,
  renderDoc,
  loadLibrary,
  refreshSettingsOnly,
  openSettings,
});

bindBook({
  revealInLibrary,
  renderTeacherSelect,
  updateButtons,
  updateSaveLabel,
  renderLibrary,
  syncLibFromDoc,
  busyNotice,
  renderDoc,
  runJob,
  stopTts: ttsStop,
});

bindMentor({
  renderLibrary,
  openPath,
  seek,
  closeMenus,
  stopTts: ttsStop,
  roundOn: () => !!R.mode,
  loadRounds,
  roundListHTML,
  renderRoundHead,
  renderRoundMsgs,
  roundAsk,
  openMulti,
});

bindRound();

bindSettings({
  renderLibrary,
  updateButtons,
});

initTaskCenter({
  applyBg,
  openPath,
  pollBg,
});

initCommandPalette({
  libFiles,
  kindOf,
  openPath,
  openSettings,
  openTaskCenter,
  switchView,
  openMentor,
  toggleTheme: () => $('#btnTheme')?.click(),
  saveDoc: () => { if (S.doc) { S.dirty = true; save(false); } },
  openPipeline,
  doClip: () => { if (S.doc) { if (S.mode === 'book') bookClip(); else doClip(); } },
  getMentors: () => M.list || [],
});

bindGlobal();

// 关闭窗口前保存钩子
(window as any).flushSave = flushSave;
(window as any).prepareClose = async function () {
  S.closing = true;
  try {
    await Promise.race([flushSave(), sleep(3000)]);
  } catch (e: any) {
    logToFile('error', '关闭前保存失败：' + (e.message || e));
  } finally {
    try {
      await (window as any).pywebview.api.call('quit', {});
    } catch (_) {}
  }
};
window.addEventListener('beforeunload', () => { if (S.dirty) save(); });

// 暴露测试与外部契约到 window
Object.assign(window as any, {
  $,
  $$,
  S,
  M,
  R,
  SE,
  TTS,
  TEXT_AREAS,
  BOOK_FILE_RE,
  api: rawApi,
  safeSetHtml,
  md,
  bookMd,
  fmt,
  areaTextStyle,
  taskAi,
  openPath,
  reloadDoc,
  flushSave,
  save,
  markDirty,
  updateButtons,
  renderCues,
  cueEl,
  ensureCueRendered,
  pushCueUndo,
  placeSubShots,
  renderSummary,
  toggleSummaryEdit,
  sumDelete,
  sumUndo,
  sumRedo,
  refollowActiveCue,
  renderAiTasks,
  renderDoubaoAccounts,
  renderTeacherSelect,
  renderLibrary,
  libNode,
  libReorder,
  siblings0,
  renameNode,
  applyLayout,
  loadSettings,
  saveSettings,
  refreshSettingsOnly,
  showSection,
  openSettings,
  useVersion,
  moveSumShot,
  openSumEditor,
  startCorrect,
  doClip,
  bookClip,
  bookSrcSource,
  doSummary,
  runReview,
  findNewTerms,
  openTerms,
  openTranscribe,
  openPipeline,
  liveView,
  openShotEdit,
  seClose,
  seTextBox,
  marksKey,
  frameUrl,
  systemPrint,
  askPdfPath,
  openSizeMenu,
  sizeAllShots,
  applyBg,
  bgAdd,
  renderBgBar,
  pollBg,
  loadMentors,
  openMentor,
  openRound,
  openDistill,
  switchView,
  ttsStart,
  ttsStop,
  showConfirm,
  showPrompt,
  openCommandPalette,
  openTaskCenter,
  setPane,
  stripTs,
  printDoc,
  printSummary,
  printSubs,
  loadLibrary,
  insideDir,
  sleep,
  closeMenus,
  savePrefs,
  cueAction,
  undo,
  findIndex,
  followCue,
  bgMenu,
  stepResult,
  startTranscribe,
  startTranslate,
  folderMenu,
  applyBookLayout,
  bookLayout,
  saveBookLayout,
  renderBook,
  bookLive,
  bookOrganize,
  bookOverview,
  syncBookFromDisk,
  setNoteMode,
  keepNotes,
  renderMentorMsgs,
  mentorAsk,
  answerHTML,
  markLabels,
  roundAction,
  roundAsk,
  roundNames,
  collectSettings,
  dbAccts,
  fillDbPickers,
  saveTeacher,
  teacherById,
  teacherFormDirty,
  setTermsFile,
  viewTermsFile,
  openTermsFile,
  setDocTeacher,
  findTerms: findNewTerms,
  isEditing,
  itemHTML,
});
Object.defineProperty(window, 'editingTeacher', {
  get: getEditingTeacher,
  set: setEditingTeacher,
  configurable: true,
});
Object.defineProperty(window, 'summaryEditing', {
  get: isSummaryEditing,
  configurable: true,
});

// 应用启动
(async function init() {
  await bridgeReady();
  try { await loadSettings(); } catch (e) { fail(e); }
  showRecent($('#recentList')!);
  loadLibrary();
  api('bg_list').then(r => {
    applyBg(r.items, r.paused);
    if (S.bg.some((x: any) => x.status === 'running') || (S.bg.some((x: any) => x.status === 'waiting') && !S.bgPaused)) pollBg();
  }).catch(() => {});
  api('about').then(a => {
    if (a.bundled) toast('已自动导入软件文件夹里附带的设置（建议删掉旧设置文件）。', { ms: 12000 });
  }).catch(() => {});
  $('#stageMain')!.hidden = true;
  $('#empty')!.hidden = false;
  updateButtons();
  api('update_result').then(({ result: u }) => {
    if (u) toast(u.ok ? `已经更新到新版本 ${u.version}` : `${u.text}${u.detail ? '（' + u.detail + '）' : ''}`, { ms: 10000, error: !u.ok });
  }).catch(() => {});
  const today = new Date().toLocaleDateString('sv');
  if (S.settings && S.settings.update_auto !== false && S.settings.update_checked !== today) {
    setTimeout(() => checkUpdate(true), 8000);
  }
})();
