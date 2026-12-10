export interface CachedModel {
  id: string;
  name?: string;
  tag?: string;
}

const STORAGE_KEY = 'mr-model-cache-v1';

export const GEMINI_PLAN_A: Record<string, { provider: string; model: string; effort: string }> = {
  correct: { provider: 'gemini', model: 'gemini-4-hydrogen', effort: 'low' },
  translate: { provider: 'gemini', model: 'gemini-3.8-flash', effort: 'low' },
  summary: { provider: 'gemini', model: 'gemini-4-carbon', effort: 'high' },
  review: { provider: 'gemini', model: 'gemini-4-carbon', effort: 'high' },
  terms: { provider: 'gemini', model: 'gemini-4-hydrogen', effort: 'medium' },
  chat: { provider: 'gemini', model: 'gemini-4-neon', effort: 'high' },
  book: { provider: 'gemini', model: 'gemini-4-carbon', effort: 'high' },
  book_chat: { provider: 'gemini', model: 'gemini-4-neon', effort: 'high' },
  mentor: { provider: 'gemini', model: 'gemini-4-neon', effort: 'high' },
  distill: { provider: 'gemini', model: 'gemini-4-carbon', effort: 'high' },
};

export const BUILTIN_MODELS: Record<string, CachedModel[]> = {
  gemini: [
    { id: 'gemini-4-carbon', name: 'Gemini 4 Carbon', tag: '旗舰深度' },
    { id: 'gemini-4-neon', name: 'Gemini 4 Neon', tag: '均衡主力' },
    { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', tag: '高速高性价比' },
    { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', tag: '极速翻译' },
    { id: 'gemini-flash-latest', name: 'Gemini Flash Latest', tag: '官方别名' },
    { id: 'gemini-pro-latest', name: 'Gemini Pro Latest', tag: '官方别名' },
    { id: 'gemini-flash-lite-latest', name: 'Gemini Flash Lite Latest', tag: '轻量别名' },
  ],
  claude: [
    { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', tag: '最强深度' },
    { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', tag: '均衡推荐' },
    { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', tag: '快速经济' },
  ],
  deepseek: [
    { id: 'deepseek-flash', name: 'DeepSeek Flash', tag: '快速' },
    { id: 'deepseek-v4-pro', name: 'DeepSeek V4 Pro', tag: '深度' },
  ],
  openai: [
    { id: 'gpt-5-mini', name: 'GPT-5 Mini', tag: '快速' },
    { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra', tag: '推荐' },
  ],
};

export const ASR_BUILTIN_MODELS: Record<string, CachedModel[]> = {
  siliconflow_asr: [
    { id: 'Qwen/Qwen3-ASR-1.7B', name: 'Qwen3-ASR-1.7B', tag: '推荐' },
    { id: 'FunAudioLLM/SenseVoiceSmall', name: 'SenseVoiceSmall', tag: '多语' },
    { id: 'XingChenAGI/XingChenASR-V3.2', name: 'XingChenASR-V3.2', tag: '中文' },
  ],
  openai_asr: [
    { id: 'whisper-1', name: 'Whisper-1', tag: '带逐句时间戳' },
    { id: 'gpt-4o-transcribe', name: 'GPT-4o Transcribe', tag: '高精度' },
    { id: 'gpt-4o-mini-transcribe', name: 'GPT-4o Mini Transcribe', tag: '轻量' },
  ],
};

interface CacheEntry {
  models: CachedModel[];
  updatedAt: number;
}

function readAll(): Record<string, CacheEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {
    return {};
  }
}

function writeAll(data: Record<string, CacheEntry>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (_) {
    /* ignore */
  }
}

export function getCachedModels(provider: string): CachedModel[] {
  const all = readAll();
  const entry = all[provider];
  const cached = Array.isArray(entry?.models) ? entry.models : [];
  const builtins = BUILTIN_MODELS[provider] || ASR_BUILTIN_MODELS[provider] || [];
  if (!cached.length) return builtins.slice();
  const seen = new Set(cached.map(m => m.id));
  const merged = cached.slice();
  for (const b of builtins) {
    if (!seen.has(b.id)) merged.push(b);
  }
  return merged;
}

export function setCachedModels(provider: string, models: CachedModel[]): void {
  if (!provider || !Array.isArray(models)) return;
  const all = readAll();
  all[provider] = {
    models: models.map(m => ({ id: String(m.id || ''), name: m.name ? String(m.name) : undefined, tag: m.tag ? String(m.tag) : undefined })).filter(m => m.id),
    updatedAt: Date.now(),
  };
  writeAll(all);
}

export function geminiSupportsXHigh(model: string): boolean {
  const m = (model || '').trim().toLowerCase();
  return m.includes('gemini-4-neon') || m.includes('gemini-4-hydrogen');
}

const GEMINI_NON_CHAT_RE = /(?:^|[-_])(tts|image|audio|embedding|robotics|computer-use|live|veo|imagen|learnlm|aqa|deep-research)(?:$|[-_])/i;

export function geminiSupportsThinking(model: string): boolean {
  const m = (model || '').trim().toLowerCase().replace(/^models\//, '');
  if (!m) return true;
  if (GEMINI_NON_CHAT_RE.test(m)) return false;
  return m.startsWith('gemini-4-') || m.startsWith('gemini-4.') || m.startsWith('gemini-3.') || m.startsWith('gemini-3-')
    || m === 'gemini-pro-latest' || m === 'gemini-flash-latest' || m === 'gemini-flash-lite-latest';
}
