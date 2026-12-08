/**
 * 学生ポータルの画面を React のオーバーレイへ置き換える起動処理。
 * 設定の初回準備、テーマとフォントの反映、元のページの `<head>` の片付け、描画までを順に行う。
 */

import { createElement } from 'react';
import { PORTAL_BOOT_COVER_RAF_FRAMES } from '../../contract/dom';
import { ensureCanonicalPortalUrl } from '../../domain/portal/portal-location-url';
import { matchPortalRoute } from '../../domain/portal/router';
import {
  appendPortalOverlayShell,
  removePortalBackdrop,
  retainPortalBackdropAfterFrames,
  syncPortalTheme,
} from '../../services/appearance/theme';
import { syncPortalFont } from '../../services/appearance/font';
import { resolveKingLmsMountToastMessage } from '../../services/king-lms/sync-hash';
import { ensurePortalExtensionBootstrapped } from '../../services/sync/settings-sync';
import { capturePortalStudentGateMaterial } from '../../services/community/student-key';
import {
  isExtensionBlocked,
  startExtensionOperationalWatch,
} from '../../services/extension/runtime';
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

    const [syncToastMsg, { theme, customThemes }, uiFont] = await Promise.all([
      resolveKingLmsMountToastMessage(),
      storageRepo.getThemeChoice(),
      storageRepo.getFont(),
    ]);

    // 「みんなの活動」の入室確認に使う警告文は <head> にあるので、空にする前に控える
    capturePortalStudentGateMaterial();
    const title = document.querySelector('title')?.cloneNode(true) ?? null;
    document.head.replaceChildren();
    if (title) document.head.appendChild(title);

    const { scroller } = appendPortalOverlayShell();

    syncPortalTheme(theme, customThemes);
    syncPortalFont(uiFont);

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
    retainPortalBackdropAfterFrames(coverFrames, theme, customThemes);
  } catch {
    removePortalBackdrop();
  }
}
