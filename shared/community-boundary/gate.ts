/**
 * 拡張・アプリ↔サーバー共有: ポータルゲート契約。
 *
 * 鍵の元はログイン後のポータル HTML にあるインラインスクリプトの警告文（`browsermesg = '…'`）。
 * 値そのものはリポジトリにもビルドにも置かない。クライアントは実行時にページから切り出して
 * ハッシュ（pv）だけを送り、サーバーは pv の SHA-256 を環境変数の値と照合する。
 */

export const PORTAL_STUDENT_GATE_HEADER = 'pv' as const;
export const PORTAL_STUDENT_GATE_COOKIE = 'portal_student_gate' as const;

/** pv を作るときに鍵の元の前に付ける文字列（v1 はフッター文言を使っていた旧方式） */
export const PORTAL_STUDENT_GATE_PEPPER = 'kcg-portal-community-gate-v2' as const;

const GATE_MESSAGE_RE = /browsermesg\s*=\s*(['"])((?:(?!\1)[^\\]|\\.)*)\1/g;

/** インラインスクリプトの本文から警告文を出現順に取り出して連結する。見つからなければ null */
export function extractPortalStudentGateMaterial(scriptTexts: readonly string[]): string | null {
  const messages = scriptTexts
    .flatMap((text) => [...text.matchAll(GATE_MESSAGE_RE)].map((m) => (m[2] ?? '').trim()))
    .filter((message) => message.length > 0);
  return messages.length > 0 ? messages.join('\n') : null;
}

export function portalStudentGateHashMaterial(material: string): string {
  return `${PORTAL_STUDENT_GATE_PEPPER}|${material}`;
}

/** 入口の証（cookie）がない・期限切れで API を断ったときの problem.code。画面はこれを見て再接続をやめる */
export const PORTAL_STUDENT_GATE_REQUIRED_CODE = 'PORTAL_GATE_REQUIRED' as const;
