/**
 * Home2 の Web メールにオーバーレイを載せる。テーマ、元のページへ足す CSS、
 * オーバーレイの土台、React の描画までを順に行う。
 */

import { createElement } from 'react';
import '../../styles/overlay.css';
import {
  appendPortalOverlayShell,
  markPortalSurface,
  removePortalBackdrop,
  retainPortalBackdropAfterFrames,
  syncPortalTheme,
} from '../../services/appearance/theme';
import { THEME_CHOICE_KEYS, themeChoiceFromStorage } from '../../domain/settings/settings';
import storage from '../../services/storage';
import { upsertRuntimeCss } from '../../platform/runtime-css';
import type { Home2MailRoute } from '../../domain/home2/router';
import {
  HOME2_MAIL_OVERLAY_HEADER_ONLY_CLASS,
  HOME2_MAIL_OVERLAY_SURFACE_CLASS,
  PORTAL_BOOT_COVER_RAF_FRAMES,
  PORTAL_DOM,
} from '../../contract/dom';
import { SK } from '../../contract/storage-keys';
import { hostTweakCssForHome2MailLayout } from './host-tweak-css';

/** 開いている画面に合わせてオーバーレイを載せる。設定でオフなら覆いを外して何もしない。 */
export async function mountHome2MailOverlay(route: Home2MailRoute): Promise<void> {
  try {
    const themeSnap = await storage.get([...THEME_CHOICE_KEYS, SK.home2WebMailOverlay]);
    if (themeSnap[SK.home2WebMailOverlay] === false) {
      removePortalBackdrop();
      return;
    }
    const { theme, customThemes } = themeChoiceFromStorage(themeSnap);

    const hostTweakCss = hostTweakCssForHome2MailLayout(route.layout);
    if (hostTweakCss) {
      upsertRuntimeCss(PORTAL_DOM.home2HostTweak, hostTweakCss);
      markPortalSurface();
    }

    const { overlay, scroller } = appendPortalOverlayShell();
    overlay.classList.add(HOME2_MAIL_OVERLAY_SURFACE_CLASS);
    if (route.layout === 'headerOnly') overlay.classList.add(HOME2_MAIL_OVERLAY_HEADER_ONLY_CLASS);

    syncPortalTheme(theme, customThemes);

    const [{ createRoot }, { PortalApp }] = await Promise.all([
      import('react-dom/client'),
      import('../../ui/app/PortalApp'),
    ]);
    const root = createRoot(scroller);
    root.render(
      createElement(PortalApp, {
        surface: 'home2-mail',
        route,
        syncToastMsg: '',
        overlayRoot: scroller,
      }),
    );

    retainPortalBackdropAfterFrames(PORTAL_BOOT_COVER_RAF_FRAMES.default, theme, customThemes);
  } catch {
    removePortalBackdrop();
  }
}
