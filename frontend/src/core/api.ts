export async function rawApi(name: string, body: Record<string, any> = {}): Promise<any> {
  const bridge = (window as any).pywebview && (window as any).pywebview.api;
  if (!bridge) throw new Error('请从「猛人学习」程序里打开这个界面');
  let d: any;
  try {
    d = await bridge.call(name, body);
  } catch (e: any) {
    throw new Error('后台出错：' + (e?.message || e));
  }
  if (!d || !d.ok) throw new Error((d && d.error) || '出错了');
  return d;
}

/**
 * 统一通过 window.api 调用后端，确保测试脚本替换 window.api 时所有模块同步生效。
 */
let routingToWindow = false;

export async function api(name: string, body: Record<string, any> = {}): Promise<any> {
  const fn = (window as any).api;
  if (!routingToWindow && typeof fn === 'function' && fn !== api) {
    routingToWindow = true;
    try {
      return await fn(name, body);
    } finally {
      routingToWindow = false;
    }
  }
  return rawApi(name, body);
}

export function bridgeReady(): Promise<void> {
  const w = window as any;
  if (w.pywebview && w.pywebview.api && w.pywebview.api.call) return Promise.resolve();
  return new Promise(r => window.addEventListener('pywebviewready', () => r(), { once: true }));
}

export function logToFile(level: string, message: string): void {
  try {
    const w = window as any;
    if (w.pywebview && w.pywebview.api) {
      w.pywebview.api.call('log', { level, message });
    }
  } catch (_) {
    /* 记日志失败不影响使用 */
  }
}
