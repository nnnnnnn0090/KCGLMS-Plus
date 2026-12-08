/** 拡張ドロワー ↔ サーバー接続のタイミング契約 */

export const COMMUNITY_BOUNDARY_TIMING = {
  drawerCloseMs: 260,
  healthTimeoutMs: 8_000,
  gateTimeoutMs: 8_000,
  readyTimeoutMs: 15_000,
  reconnectIntervalMs: 5_000,
  accessTimeoutMs: 8_000,
} as const;
