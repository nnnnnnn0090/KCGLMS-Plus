/**
 * 開発時のみのログ。本番ビルドでは no-op に近い（import.meta.env.DEV が false）。
 */

export function devWarn(...args: unknown[]): void {
  if (import.meta.env?.DEV) console.warn('[kcg-portal]', ...args);
}
