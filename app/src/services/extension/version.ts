/** 拡張自身の版を読む。 */

/**
 * 拡張の manifest の version（content script など、拡張の中で動く所で使う）。
 * 読めない所では空文字。
 */
export function readExtensionVersion(): string {
  try {
    const g = globalThis as typeof globalThis & {
      browser?: { runtime?: { getManifest?: () => chrome.runtime.Manifest | false | undefined } };
    };
    const m =
      (typeof g.browser !== 'undefined' && g.browser?.runtime?.getManifest?.()) ||
      (typeof chrome !== 'undefined' && chrome.runtime?.getManifest?.());
    const v = m && typeof m === 'object' ? m.version : undefined;
    return typeof v === 'string' ? v.trim() : '';
  } catch {
    return '';
  }
}
