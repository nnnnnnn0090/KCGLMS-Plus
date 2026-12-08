/**
 * 拡張機能のフォントをページに当てる。
 *
 * `#portal-overlay` の `--p-font` を書き換え、Google Fonts のフォントなら
 * スタイルシート（と事前接続）を head に足す。読み込み不要なフォントに変えたときは外す。
 * フォントの一覧と URL の作り方は `domain/settings/ui-font.ts`。
 */

import { PORTAL_DOM } from '../../contract/dom';
import {
  UI_FONT_GOOGLE_FAMILIES,
  UI_FONT_STACK,
  googleFontsCssHref,
  normalizeUiFont,
  uiFontGoogleFamily,
  type UiFont,
} from '../../domain/settings/ui-font';
import { upsertRuntimeCss } from '../../platform/runtime-css';

const RUNTIME_CSS_ID = 'portal-ui-font';
const GOOGLE_FONTS_LINK_ID = 'portal-ui-font-google';
const GOOGLE_FONTS_PRECONNECT_ID = 'portal-ui-font-google-preconnect';
const GOOGLE_FONTS_GSTATIC_ID = 'portal-ui-font-google-gstatic';
const PREVIEW_LINK_ID = 'portal-ui-font-preview';

/** head に link を 1 つ足す（同じ id があれば何もしない） */
function ensureHeadLink(head: Element, id: string, setup: (link: HTMLLinkElement) => void): void {
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  setup(link);
  head.appendChild(link);
}

/** Google Fonts のスタイルシートを読み込む。familyQuery が無ければ、読み込んだものを外す */
function ensureGoogleFontStylesheet(familyQuery: string | undefined): void {
  if (typeof document === 'undefined') return;
  const head = document.head ?? document.documentElement;
  if (!head) return;

  if (!familyQuery) {
    for (const id of [GOOGLE_FONTS_LINK_ID, GOOGLE_FONTS_PRECONNECT_ID, GOOGLE_FONTS_GSTATIC_ID]) {
      document.getElementById(id)?.remove();
    }
    return;
  }

  ensureHeadLink(head, GOOGLE_FONTS_PRECONNECT_ID, (link) => {
    link.rel = 'preconnect';
    link.href = 'https://fonts.googleapis.com';
  });
  ensureHeadLink(head, GOOGLE_FONTS_GSTATIC_ID, (link) => {
    link.rel = 'preconnect';
    link.href = 'https://fonts.gstatic.com';
    link.crossOrigin = 'anonymous';
  });

  const href = googleFontsCssHref([familyQuery]);
  let link = document.getElementById(GOOGLE_FONTS_LINK_ID) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.id = GOOGLE_FONTS_LINK_ID;
    link.rel = 'stylesheet';
    head.appendChild(link);
  }
  if (link.href !== href) {
    link.href = href;
  }
}

/**
 * フォントを選ぶ画面で、すべての候補を見比べられるように読み込む。
 *
 * @returns 読み込みをやめる関数
 */
export function loadUiFontPreviews(): () => void {
  if (typeof document === 'undefined') return () => undefined;
  const head = document.head ?? document.documentElement;
  if (!head || UI_FONT_GOOGLE_FAMILIES.length === 0 || document.getElementById(PREVIEW_LINK_ID)) {
    return () => undefined;
  }
  const link = document.createElement('link');
  link.id = PREVIEW_LINK_ID;
  link.rel = 'stylesheet';
  link.href = googleFontsCssHref(UI_FONT_GOOGLE_FAMILIES);
  head.appendChild(link);
  return () => link.remove();
}

/**
 * `#portal-overlay` の `--p-font` を更新し、必要なら Google Fonts を読み込む。
 * React の描画前後どちらからでも呼べる。
 */
export function syncPortalFont(font: UiFont | unknown): void {
  if (typeof document === 'undefined') return;
  const resolved = normalizeUiFont(font);
  const stack = UI_FONT_STACK[resolved];
  upsertRuntimeCss(RUNTIME_CSS_ID, `#${PORTAL_DOM.overlayRoot}{--p-font:${stack}}`);
  const overlay = document.getElementById(PORTAL_DOM.overlayRoot) as HTMLElement | null;
  if (overlay) {
    overlay.style.setProperty('--p-font', stack);
  }
  ensureGoogleFontStylesheet(uiFontGoogleFamily(resolved));
}
