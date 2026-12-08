/**
 * ログイン後のポータル HTML にある警告文から、みんなの活動の入室確認（gate）に使う pv を作る。
 * 鍵の元の値は拡張に持たず、実行時にページから切り出す。認証情報（Cookie / X-CPAuthorize 等）は読み取らない。
 */

import { extractPortalStudentGateMaterial } from '../../contract/portal-student-key';
import { hashPortalStudentGateMaterial } from '../../domain/community/student-key-hash';
import { PORTAL_DOM } from '../../contract/dom';

/** ポータル本体のインラインスクリプト（拡張オーバーレイ内は除く） */
function hostInlineScriptTexts(): string[] {
  const out: string[] = [];
  for (const node of document.querySelectorAll('script:not([src])')) {
    if (node.closest(`#${PORTAL_DOM.overlayRoot}`)) continue;
    out.push(node.textContent ?? '');
  }
  return out;
}

function readGateMaterialFromDocument(): string | null {
  return extractPortalStudentGateMaterial(hostInlineScriptTexts());
}

/** 起動時に控えた警告文。控えていないとき・見つからなかったときは null */
let capturedMaterial: string | null = null;

/**
 * 警告文を今のうちに控えておく。警告文は <head> のインラインスクリプトにあり、
 * 起動処理が <head> を空にした後では読めないので、空にする前に呼ぶ。
 */
export function capturePortalStudentGateMaterial(): void {
  capturedMaterial = readGateMaterialFromDocument();
}

/** iframe へ渡すゲート証明（SHA-256 ハッシュ）。警告文が見つからないときは null */
export async function readPortalStudentKeyProof(): Promise<string | null> {
  const material = capturedMaterial ?? readGateMaterialFromDocument();
  if (!material) return null;
  return hashPortalStudentGateMaterial(material);
}
