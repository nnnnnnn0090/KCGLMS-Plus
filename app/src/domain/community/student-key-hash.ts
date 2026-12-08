/**
 * 「みんなの活動」へ学生であることを示す値（pv）を作る。
 *
 * ポータルの画面から取った材料そのものは送らず、決まった作り方でハッシュにしてから送る。
 */

import { portalStudentGateHashMaterial } from '../../contract/portal-student-key';

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** 鍵の元（ポータルの警告文）を HTTP ヘッダーに載せないための pv 値 */
export async function hashPortalStudentGateMaterial(material: string): Promise<string> {
  return sha256Hex(portalStudentGateHashMaterial(material));
}
