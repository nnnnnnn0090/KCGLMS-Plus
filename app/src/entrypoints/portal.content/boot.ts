import { createElement } from 'react';
import { PORTAL_BOOT_COVER_RAF_FRAMES } from '../../contract/dom';
import { ensureCanonicalPortalUrl } from '../../domain/portal/portal-location-url';
import { matchPortalRoute } from '../../domain/portal/router';
import {
  appendPortalOverlayShell,
  parseCustomThemeCollection,
  removePortalBackdrop,
  retainPortalBackdropAfterFrames,
  syncPortalTheme,
} from '../../domain/themes';
import { syncPortalFont } from '../../domain/ui-font';
import { resolveKingLmsMountToastMessage } from '../../services/sync-hash';
import { ensurePortalExtensionBootstrapped } from '../../services/portal-settings-sync';
import { capturePortalStudentGateMaterial } from '../../services/portal-student-key';
import {
  isExtensionBlocked,
  startExtensionOperationalWatch,
} from '../../services/extension-runtime';
import { storageRepo } from '../../platform/storage/repo';

/**
 * 学ポータルのページを React オーバーレイに置き換える。
 * 対象外のページや拡張が止められているときは何もしない。
 */
export async function bootPortalContent(): Promise<void> {
  startExtensionOperationalWatch();
  if (isExtensionBlocked()) return;

  const route = matchPortalRoute();
  if (!route) {
    removePortalBackdrop();
    return;
  }

  ensureCanonicalPortalUrl();

  try {
    await ensurePortalExtensionBootstrapped();

    const [syncToastMsg, themeName, customThemesRaw, uiFont] = await Promise.all([
      resolveKingLmsMountToastMessage(),
      storageRepo.getTheme(),
      storageRepo.getCustomThemes(),
      storageRepo.getFont(),
    ]);
    const customThemes = parseCustomThemeCollection(customThemesRaw);

    // 「みんなの活動」の入室確認に使う警告文は <head> にあるので、空にする前に控える
    capturePortalStudentGateMaterial();
    const title = document.querySelector('title')?.cloneNode(true) ?? null;
    document.head.replaceChildren();
    if (title) document.head.appendChild(title);

    const { scroller } = appendPortalOverlayShell();

    syncPortalTheme(themeName, customThemes);
    syncPortalFont(uiFont);

    document.documentElement.classList.add('kcg-portal-surface');
    document.body?.classList.add('kcg-portal-surface');

    const [{ createRoot }, { PortalApp }] = await Promise.all([
      import('react-dom/client'),
      import('../../ui/app/PortalApp'),
    ]);
    const root = createRoot(scroller);
    root.render(
      createElement(PortalApp, {
        surface: 'portal',
        route,
        syncToastMsg,
        overlayRoot: scroller,
      }),
    );

    const coverFrames = syncToastMsg
      ? PORTAL_BOOT_COVER_RAF_FRAMES.withToast
      : PORTAL_BOOT_COVER_RAF_FRAMES.default;
    retainPortalBackdropAfterFrames(coverFrames, themeName, customThemes);
  } catch {
    removePortalBackdrop();
  }
}
