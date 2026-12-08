/**
 * Web 授業計画（cplan）で `document_end` に読み込み、元のページから授業計画を読み取って
 * React のオーバーレイで描き直す。表がまだ出ていなければ、少し待って読み直す。
 * 読み取れないときや設定でオフのときは、覆いを外して元のページのままにする。
 */

import { createElement } from 'react';
import '../../styles/overlay.css';
import { CplanApp } from '../../ui/cplan/CplanApp';
import { CPLAN_SURFACE_CLASS } from '../../contract/dom';
import { CPLAN_CONTENT_SCRIPT_MATCHES } from '../../contract/origins';
import { TIMING } from '../../contract/timing';
import { readCplanSnapshot } from '../../domain/cplan/read-snapshot';
import {
  appendPortalOverlayShell,
  removePortalBackdrop,
  syncCplanSurfaceRuntime,
} from '../../services/appearance/theme';
import {
  isExtensionBlocked,
  startExtensionOperationalWatch,
} from '../../services/extension/runtime';
import { storageRepo } from '../../platform/storage/repo';

async function waitForCplanSnapshot() {
  for (let attempt = 0; attempt < TIMING.cplanSnapshotMaxAttempts; attempt += 1) {
    const snapshot = readCplanSnapshot();
    if (snapshot) return snapshot;
    await new Promise((resolve) => window.setTimeout(resolve, TIMING.cplanSnapshotPollMs));
  }
  return readCplanSnapshot();
}

export default defineContentScript({
  matches: [...CPLAN_CONTENT_SCRIPT_MATCHES],
  runAt: 'document_end',
  main() {
    void (async () => {
      try {
        startExtensionOperationalWatch();
        if (isExtensionBlocked()) {
          removePortalBackdrop();
          return;
        }
        const enabled = await storageRepo.getCplanOverlay();
        if (!enabled) {
          document.documentElement.dataset.cplanOverlayDisabled = 'true';
          removePortalBackdrop();
          return;
        }
        const snapshot = await waitForCplanSnapshot();
        if (!snapshot) {
          removePortalBackdrop();
          return;
        }

        const { overlay, scroller } = appendPortalOverlayShell();
        overlay.classList.add(CPLAN_SURFACE_CLASS);
        syncCplanSurfaceRuntime();

        const { createRoot } = await import('react-dom/client');
        createRoot(scroller).render(createElement(CplanApp, { snapshot }));
      } catch {
        removePortalBackdrop();
      }
    })();
  },
});
