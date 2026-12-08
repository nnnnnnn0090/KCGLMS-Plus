import { PORTAL_CONTENT_SCRIPT_MATCHES } from '../contract/origins';
import { DEFAULT_THEME, ensurePortalBackdrop } from '../domain/themes';
import { storageRepo } from '../platform/storage/repo';

/** portal-early: React の描画前にテーマ色のカバーを出して、元のページが見えないようにする */
export function isPortalEarlyTarget(): boolean {
  try {
    const pattern = PORTAL_CONTENT_SCRIPT_MATCHES.replace('*', '');
    return location.href.startsWith(pattern);
  } catch {
    return false;
  }
}

export function applyPortalEarlyBootCover(): void {
  if (!isPortalEarlyTarget()) return;

  ensurePortalBackdrop('dark');

  void storageRepo
    .getTheme()
    .then(async (themeName) => {
      const customThemes = await storageRepo.getCustomThemes();
      ensurePortalBackdrop(themeName || DEFAULT_THEME, customThemes);
    })
    .catch(() => {});
}
