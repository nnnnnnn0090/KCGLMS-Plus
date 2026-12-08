/**
 * ポータルを開いた直後（document_start）に、元のページが一瞬見えないようにテーマ色のカバーを出す。
 */

import { PORTAL_CONTENT_SCRIPT_MATCHES } from '../../contract/origins';
import { ensurePortalBackdrop } from './theme';
import { storageRepo } from '../../platform/storage/repo';

/** 拡張が描き直すポータルのページか */
function isPortalEarlyTarget(): boolean {
  try {
    const pattern = PORTAL_CONTENT_SCRIPT_MATCHES.replace('*', '');
    return location.href.startsWith(pattern);
  } catch {
    return false;
  }
}

/**
 * 描画が終わるまで元のページをカバーで隠す。テーマを読むまでは暗い色で覆い、
 * 読めたら利用者のテーマの色に差し替える。
 */
export function applyPortalEarlyBootCover(): void {
  if (!isPortalEarlyTarget()) return;

  ensurePortalBackdrop('dark');

  void storageRepo
    .getThemeChoice()
    .then(({ theme, customThemes }) => ensurePortalBackdrop(theme, customThemes))
    .catch(() => {});
}
