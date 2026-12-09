export const SUMMARY_STALE_AT = 3;

export const LAYOUT_KEYS = [
  'font_size', 'line_height', 'cue_gap', 'cue_width', 'font_family', 'cue_tools',
  'split', 'sidebar', 'lib_w', 'ai_dock', 'ai_hidden', 'ai_w', 'video_h',
  'video_hidden', 'subs_hidden', 'text_styles',
];

export interface AppState {
  settings: any;
  doubaoModels: Record<string, any>;
  chatProviders: string[];
  providerNames: Record<string, string>;
  teachers: any[];
  defaultTemplate: string;
  aiTasks: Array<{ id: string; name: string; slot: string }>;
  efforts: string[];
  effortProviders: string[];
  geminiPlanA: Record<string, { provider: string; model: string; effort: string }>;
  path: string | null;
  doc: any;
  info: any;
  mode: 'course' | 'book';
  view: 'course' | 'book' | 'mentor';
  rev: number;
  docStale: boolean;
  summaryChanges: number;
  summaryOutdated: boolean;
  pending: string[];
  dirty: boolean;
  saving: Promise<void> | null;
  saveTimer: any;
  lastSaved: string | null;
  active: number;
  editing: HTMLElement | null;
  userScrollAt: number;
  undo: any[];
  redo: any[];
  sumUndo: any[];
  sumRedo: any[];
  undoTarget: string;
  job: string | null;
  jobInfo: any;
  detached: Map<string, any>;
  activeJobs: Map<string, any>;
  hits: number[];
  hitPos: number;
  searchQuery: string;
  chatAbort: AbortController | null;
  lib: any[];
  libError: string;
  libFilter: string;
  libSelectMode: boolean;
  libSelected: Set<string>;
  resumeAt: number;
  resumePending: boolean;
  loopIdx: number | null;
  frameUrls: Record<string, string>;
  bg: any[];
  bgPaused: boolean;
  bgWant: Record<string, any>;
  closing: boolean;
  conflictAsking: boolean;
  cancelPipeline: boolean;
  update: any;
  updateJob: string | null;
  bookPage: number;
  bookZoomed: boolean;
  bkSrc: string;
  bkNoteTab: string;
  bkChatScope: string;
  bkReadingChapter: number | null;
  bkChapterEditing: boolean;
  bkDirty: boolean;
  bkSaveTimer: any;
  [k: string]: any;
}

export const S: AppState = {
  settings: null,
  doubaoModels: {},
  chatProviders: [],
  providerNames: {},
  teachers: [],
  defaultTemplate: '',
  aiTasks: [],
  efforts: [''],
  effortProviders: [],
  geminiPlanA: {},
  path: null,
  doc: null,
  info: null,
  mode: 'course',
  view: 'course',
  rev: 0,
  docStale: false,
  summaryChanges: 0,
  summaryOutdated: false,
  pending: [],
  dirty: false,
  saving: null,
  saveTimer: null,
  lastSaved: null,
  active: -1,
  editing: null,
  userScrollAt: 0,
  undo: [],
  redo: [],
  sumUndo: [],
  sumRedo: [],
  undoTarget: 'cues',
  job: null,
  jobInfo: null,
  detached: new Map(),
  activeJobs: new Map(),
  hits: [],
  hitPos: -1,
  searchQuery: '',
  chatAbort: null,
  lib: [],
  libError: '',
  libFilter: 'all',
  libSelectMode: false,
  libSelected: new Set(),
  resumeAt: 0,
  resumePending: false,
  loopIdx: null,
  frameUrls: {},
  bg: [],
  bgPaused: false,
  bgWant: {},
  closing: false,
  conflictAsking: false,
  cancelPipeline: false,
  update: null,
  updateJob: null,
  bookPage: 1,
  bookZoomed: false,
  bkSrc: 'orig',
  bkNoteTab: 'note',
  bkChatScope: 'chapter',
  bkReadingChapter: null,
  bkChapterEditing: false,
  bkDirty: false,
  bkSaveTimer: null,
};

type StateListener = (key: string) => void;
const stateListeners = new Set<StateListener>();

export function onStateChange(fn: StateListener): () => void {
  stateListeners.add(fn);
  return () => stateListeners.delete(fn);
}

export function notifyState(key: string): void {
  for (const fn of [...stateListeners]) {
    try {
      fn(key);
    } catch (_) {
      /* ignore */
    }
  }
}
