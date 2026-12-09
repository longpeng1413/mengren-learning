export interface MrEvent {
  topic: string;
  data: any;
  ts?: number;
}

type Listener = (data: any, ev: MrEvent) => void;

const listeners = new Map<string, Set<Listener>>();
let lastPushAt = 0;

export function onEvent(topic: string, fn: Listener): () => void {
  let set = listeners.get(topic);
  if (!set) {
    set = new Set();
    listeners.set(topic, set);
  }
  set.add(fn);
  return () => {
    set?.delete(fn);
  };
}

export function emitLocal(ev: MrEvent): void {
  if (!ev || !ev.topic) return;
  lastPushAt = Date.now();
  const set = listeners.get(ev.topic);
  if (set) {
    for (const fn of [...set]) {
      try {
        fn(ev.data || {}, ev);
      } catch (e) {
        console.error('[events]', ev.topic, e);
      }
    }
  }
  const anySet = listeners.get('*');
  if (anySet) {
    for (const fn of [...anySet]) {
      try {
        fn(ev.data || {}, ev);
      } catch (e) {
        console.error('[events:*]', ev.topic, e);
      }
    }
  }
}

export function hasRecentPush(withinMs = 2500): boolean {
  return lastPushAt > 0 && (Date.now() - lastPushAt) < withinMs;
}

export function markPushReceived(): void {
  lastPushAt = Date.now();
}

export function installEventBridge(): void {
  (window as any).__mrEmit = (ev: MrEvent) => {
    emitLocal(ev);
  };
}
