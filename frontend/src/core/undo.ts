import { S } from './state';
import { $ } from './dom';

export interface CueSnapshot {
  segments: any[];
  sub_shots?: any[];
  doubts?: any[];
  fixes?: any[];
}

export const MAX_UNDO = 60;

export function makeSnapshot(): CueSnapshot {
  return {
    segments: JSON.parse(JSON.stringify((S.doc && S.doc.segments) || [])),
    sub_shots: JSON.parse(JSON.stringify((S.doc && S.doc.sub_shots) || [])),
    doubts: JSON.parse(JSON.stringify((S.doc && S.doc.doubts) || [])),
    fixes: JSON.parse(JSON.stringify((S.doc && S.doc.fixes) || [])),
  };
}

export function pushCueUndo(): void {
  if (!S.doc) return;
  S.undo.push(makeSnapshot());
  if (S.undo.length > MAX_UNDO) S.undo.shift();
  S.redo = [];
  S.undoTarget = 'cues';
  syncUndoButtons();
}

export function applyCueSnapshot(raw: any): void {
  if (!S.doc || !raw) return;
  // 兼容旧测试或旧快照格式（JSON 字符串或 { segs } 或 CueSnapshot）
  const snap = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (Array.isArray(snap)) {
    S.doc.segments = snap;
  } else if (Array.isArray(snap.segs)) {
    S.doc.segments = snap.segs;
  } else if (Array.isArray(snap.segments)) {
    S.doc.segments = snap.segments;
    if (Array.isArray(snap.sub_shots)) {
      if (Array.isArray(S.doc.sub_shots) && S.doc.sub_shots.length === snap.sub_shots.length) {
        for (let k = 0; k < snap.sub_shots.length; k++) {
          const cur = S.doc.sub_shots[k], next = snap.sub_shots[k];
          for (const key of Object.keys(cur)) { if (!(key in next)) delete cur[key]; }
          Object.assign(cur, next);
        }
      } else {
        S.doc.sub_shots = snap.sub_shots;
      }
    }
    if (Array.isArray(snap.doubts)) S.doc.doubts = snap.doubts;
    if (Array.isArray(snap.fixes)) S.doc.fixes = snap.fixes;
  }
}

export function syncUndoButtons(): void {
  const btnUndo = $<HTMLButtonElement>('#btnUndo');
  const btnRedo = $<HTMLButtonElement>('#btnRedo');
  if (btnUndo) btnUndo.disabled = !S.undo.length;
  if (btnRedo) btnRedo.disabled = !S.redo.length;
}
