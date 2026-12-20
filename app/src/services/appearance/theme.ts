/**
 * テーマをページに当てる。
 *
 * - テーマの CSS 変数を runtime CSS に書く（React の描画前後どちらからでも呼べる）
 * - 起動カバー（`#kcg-portal-boot-cover`）を出し、描画後も固定背景として残す
 *   （オーバースクロールで跳ねたときにホストページが見えないように）
 * - 拡張の画面の外枠 `#portal-overlay` とスクロール容器を作る
 *
 * CSS の文字列は `domain/themes/theme-css.ts` が作る。
 */

import { CPLAN_RUNTIME_STYLE_KEY, PORTAL_DOM, PORTAL_SURFACE_CLASS } from '../../contract/dom';
import {
  EMPTY_CUSTOM_THEMES,
  resolveThemeTokens,
  type StoredCustomThemeCollection,
} from '../../domain/themes/custom-themes';
import { cplanSurfaceCss, portalHeadThemeCss } from '../../domain/themes/theme-css';
import type { ThemeTokens } from '../../domain/themes/theme-tokens';
import { upsertRuntimeCss } from '../../platform/runtime-css';

/** ホストページの html と body に、拡張の画面で覆っている印のクラスを付ける */
export function markPortalSurface(): void {
  document.documentElement.classList.add(PORTAL_SURFACE_CLASS);
  document.body?.classList.add(PORTAL_SURFACE_CLASS);
}

/**
 * 起動カバーを出す（あればそのまま使う）。テーマを渡したときは、その配色の CSS も書く。
 * `#portal-overlay` があればその直前に、なければ body の末尾に置く。
 */
export function ensurePortalBackdrop(
  themeName?: string,
  customThemes: StoredCustomThemeCollection = EMPTY_CUSTOM_THEMES,
): void {
  const overlay = document.getElementById(PORTAL_DOM.overlayRoot);
  let el = document.getElementById(PORTAL_DOM.bootCover) as HTMLElement | null;
  if (!el) {
    el = document.createElement('div');
    el.id = PORTAL_DOM.bootCover;
    el.setAttribute('aria-hidden', 'true');
  }
  if (themeName != null) {
    upsertRuntimeCss(
      PORTAL_DOM.headThemeStyle,
      portalHeadThemeCss(resolveThemeTokens(themeName, customThemes)),
    );
  }

  const parent = document.body ?? document.documentElement;
  if (overlay?.parentElement === parent) {
    parent.insertBefore(el, overlay);
  } else if (!el.parentElement) {
    parent.appendChild(el);
  }
}

/**
 * React の初回描画が落ち着くまで数フレーム待ってから、起動カバーを固定背景として残す。
 * すぐに差し替えると、描画前の一瞬だけホストページが見えるため。
 */
export function retainPortalBackdropAfterFrames(
  frameCount: number,
  themeName: string,
  customThemes: StoredCustomThemeCollection,
): void {
  if (frameCount <= 0) {
    ensurePortalBackdrop(themeName, customThemes);
    return;
  }
  requestAnimationFrame(() =>
    retainPortalBackdropAfterFrames(frameCount - 1, themeName, customThemes),
  );
}

/** 起動カバーを外す（拡張の画面を出さないページ・停止中など） */
export function removePortalBackdrop(): void {
  document.getElementById(PORTAL_DOM.bootCover)?.remove();
}

/** 外枠 `#portal-overlay` と、その内側のスクロール容器を body の末尾に足す */
export function appendPortalOverlayShell(): { overlay: HTMLElement; scroller: HTMLElement } {
  const overlay = document.createElement('div');
  overlay.id = PORTAL_DOM.overlayRoot;
  const scroller = document.createElement('div');
  scroller.className = 'p-overlay-scroller';
  overlay.appendChild(scroller);
  document.body.appendChild(overlay);
  return { overlay, scroller };
}

/** テーマ名（組み込みか自作テーマの参照）でテーマを当てる */
export function syncPortalTheme(
  name: string,
  customThemes: StoredCustomThemeCollection = EMPTY_CUSTOM_THEMES,
): void {
  syncPortalThemeTokens(resolveThemeTokens(name, customThemes));
}

/** 配色そのものでテーマを当てる（テーマを作る画面のプレビューなど） */
export function syncPortalThemeTokens(t: ThemeTokens): void {
  upsertRuntimeCss(PORTAL_DOM.headThemeStyle, portalHeadThemeCss(t));
  markPortalSurface();
  ensurePortalBackdrop();
}

/** キャンパスプランの画面の背景を当てる（テーマによらず固定色） */
export function syncCplanSurfaceRuntime(): void {
  upsertRuntimeCss(CPLAN_RUNTIME_STYLE_KEY, cplanSurfaceCss());
  markPortalSurface();
}
