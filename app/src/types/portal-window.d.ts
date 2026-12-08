/**
 * `portal-hooks` が控えた API のヘッダーを、ページの `window` に載せるための型の宣言。
 * オーバーレイから頼まれて API を呼び直すときに使う。
 */

declare global {
  interface Window {
    __portalCapturedApiHeaders?: Record<string, string>;
  }
}

export {};
