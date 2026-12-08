/** King LMS のどのページにいるかの判定と、ポータルへ戻る URL に結果のハッシュを付ける処理。 */

import { KING_LMS_HOSTNAME } from '../../contract/origins';
import { isKingLmsSamlLoginUrl } from '../../domain/king-lms/navigation-urls';
import { isKingLmsMessagesPage } from '../../domain/king-lms/api-urls';

/** 学校のアカウントでのログイン（SAML）のページか */
export function isSamlLoginPage(): boolean {
  return isKingLmsSamlLoginUrl(location.href);
}

/** ログインへ送られる途中のトップページ（`?new_loc=`）か */
export function isLoginRedirectPage(): boolean {
  try {
    if (location.hostname !== KING_LMS_HOSTNAME) return false;
    const path = location.pathname ?? '';
    if (path !== '/' && path !== '') return false;
    return new URLSearchParams(location.search).has('new_loc');
  } catch {
    return false;
  }
}

/** コース一覧のページか */
export function isCoursePage(): boolean {
  try {
    return location.hostname === KING_LMS_HOSTNAME && /\/ultra\/course/.test(location.pathname);
  } catch {
    return false;
  }
}

/** 課題を取り込むカレンダーのページか */
export function isAssignmentSyncPage(): boolean {
  try {
    return location.hostname === KING_LMS_HOSTNAME && /\/ultra\/calendar/.test(location.pathname);
  } catch {
    return false;
  }
}

/** メッセージを取り込むページか */
export function isMessagesSyncPage(): boolean {
  try {
    return location.hostname === KING_LMS_HOSTNAME && isKingLmsMessagesPage(location.pathname);
  } catch {
    return false;
  }
}

/** `base` のハッシュを `hash` に置き換えた URL */
export function buildRedirectUrl(base: string, hash: string): string {
  try {
    const u = new URL(base);
    u.hash = hash;
    return u.href;
  } catch {
    return base.split('#')[0] + '#' + hash;
  }
}
