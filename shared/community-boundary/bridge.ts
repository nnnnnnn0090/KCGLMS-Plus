/** 拡張（親フレーム）↔ /app iframe の postMessage 契約 */

export const BRIDGE_MESSAGE = {
  /** iframe → 親: UIの初期化完了（テーマ送信の合図） */
  ready: 'kcg-community:ready',
  /** iframe → 親: ドロワーを閉じる */
  close: 'kcg-community:close',
  /** iframe → 親: コミュニティURLパラメータの同期（ディープリンク維持） */
  url: 'kcg-community:url',
  /** 親 → iframe: テーマCSS変数（--p-*）の適用 */
  theme: 'kcg-community:theme',
} as const;

export type BridgeMessageType = (typeof BRIDGE_MESSAGE)[keyof typeof BRIDGE_MESSAGE];

/** iframe が埋め込まれる親フレームの許可オリジン */
export const COMMUNITY_PARENT_FRAME_ORIGINS = [
  'https://home.kcg.ac.jp',
  'http://127.0.0.1:8787',
  'http://localhost:8787',
] as const;
