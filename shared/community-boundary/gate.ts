/** 公開する入室確認の通信形式。文言・照合値はサーバーだけで管理する。 */
export const PORTAL_STUDENT_GATE_COOKIE = 'portal_student_gate' as const;
export const PORTAL_STUDENT_GATE_REQUIRED_CODE = 'PORTAL_GATE_REQUIRED' as const;
export const PORTAL_STUDENT_GATE_VERSION = 'v3' as const;
export const MAX_GATE_CANDIDATES = 128;
export const GATE_HEX = /^[0-9a-f]{64}$/;

export function normalizeGateLabel(value: unknown): string {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
}

/** 取得元を分け、入室ごとの乱数と組み合わせる。 */
export function gateHashInput(nonce: string, kind: 'link' | 'sender', label: string): string {
  return JSON.stringify([PORTAL_STUDENT_GATE_VERSION, nonce, kind, normalizeGateLabel(label)]);
}
