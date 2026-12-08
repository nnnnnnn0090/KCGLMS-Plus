/**
 * 拡張機能に同梱したファイル（`public/` 以下）の URL。
 *
 * ui は `browser` を直接使わない決まりなので、画像などの URL はここから受け取る。
 */

/** 同梱する画像のパス */
export const EXTENSION_ASSETS = {
  /** 「みんなの活動」とようこそ画面のアイコン */
  activityIcon: '/community/activity-icon.png',
} as const;

/** 同梱ファイルの URL。拡張機能の外（テストなど）で取れないときは null */
export function extensionAssetUrl(
  path: (typeof EXTENSION_ASSETS)[keyof typeof EXTENSION_ASSETS],
): string | null {
  try {
    return typeof browser !== 'undefined' ? browser.runtime.getURL(path) : null;
  } catch {
    return null;
  }
}
