/**
 * 拡張機能の中（content script ↔ background）で送る `runtime.sendMessage` の薄い包み。
 * 相手がいない・応答がないときは null にする。
 */

export function sendRuntimeMessage(message: unknown, timeoutMs = 5000): Promise<unknown> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    try {
      if (typeof browser === 'undefined' || !browser.runtime?.sendMessage) {
        finish(null);
        return;
      }
      void Promise.resolve(browser.runtime.sendMessage(message)).then(
        (response: unknown) => finish(response ?? null),
        () => finish(null),
      );
    } catch {
      finish(null);
    }
  });
}
