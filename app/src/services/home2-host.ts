import { SK } from '../contract/storage-keys';
import {
  ensurePortalBackdrop,
  parseCustomThemeCollection,
  removePortalBackdrop,
} from '../domain/themes';
import { matchHome2MailRoute } from '../domain/home2/router';
import { storageRepo } from '../platform/storage/repo';
import { DEFAULT_THEME } from '../domain/themes/definitions';

/** home2-early: 描画前のカバーを出し、オーバーレイを使うかを決める */
export async function applyHome2EarlyBootCover(): Promise<void> {
  const enabled = await storageRepo.getHome2WebMailOverlay();
  if (!enabled) return;

  const [themeName, customThemesRaw] = await Promise.all([
    storageRepo.getTheme(),
    storageRepo.getCustomThemes(),
  ]);
  const customThemes = parseCustomThemeCollection(customThemesRaw);
  ensurePortalBackdrop(themeName || DEFAULT_THEME, customThemes);
}

/** home2.content: どの画面かを判定する */
export function resolveHome2MailRoute() {
  return matchHome2MailRoute();
}

export async function isHome2OverlayEnabled(): Promise<boolean> {
  return storageRepo.getHome2WebMailOverlay();
}

export function teardownHome2Overlay(): void {
  removePortalBackdrop();
}

export { SK };
