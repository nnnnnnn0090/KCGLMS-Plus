/**
 * テーマの配色から、ページに当てる CSS の文字列を作る（文字列を作るだけで、ページには触らない）。
 *
 * 作った CSS をページへ当てるのは `services/appearance/theme.ts`。
 */

import { CPLAN_SURFACE_CLASS, PORTAL_DOM, PORTAL_SURFACE_CLASS } from '../../contract/dom';
import { ZINDEX } from '../../contract/zindex';
import type { ThemeTokens } from './theme-tokens';

/** 起動カバー・固定背景の重なり順（ホストページより上、拡張の画面より下） */
const PORTAL_BACKDROP_Z = ZINDEX.portalBackdrop;

/** キャンパスプランの画面の背景色（テーマによらず固定） */
const CPLAN_SURFACE_BG = '#111111';

/** アバターの縁取りの色。背景が明るければ黒、暗ければ白 */
function avatarRingColor(background: string): '#000' | '#fff' {
  const hex = background.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  if (!hex) return '#fff';
  const normalized = hex.length === 3 ? [...hex].map((value) => value + value).join('') : hex;
  const [red, green, blue] = [0, 2, 4].map((offset) =>
    Number.parseInt(normalized.slice(offset, offset + 2), 16),
  );
  const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
  return luminance > 0.55 ? '#000' : '#fff';
}

/** テーマの配色を、`#portal-overlay` に効く CSS 変数（`--p-*`）の宣言にする */
export function getThemeCss(t: ThemeTokens): string {
  return (
    `#${PORTAL_DOM.overlayRoot}{` +
    `--p-bg:${t.bg};--p-bg2:${t.bgSecondary};--p-bg3:${t.bgTertiary};--p-bg-hover:${t.bgHover};` +
    `--p-border:${t.border};--p-border-light:${t.borderLight};--p-border-hover:${t.borderHover};` +
    `--p-text:${t.text};--p-text-muted:${t.textMuted};--p-text-dim:${t.textDim};` +
    `--p-text-dimmer:${t.textDimmer};--p-text-bright:${t.textBright};` +
    `--p-accent:${t.accent};--p-accent-light:${t.accentLight};` +
    `--p-accent-bg:${t.accentBg};--p-accent-border:${t.accentBorder};` +
    `--p-on-accent:${t.onAccent};--p-avatar-ring:${avatarRingColor(t.bg)};` +
    `--p-danger:${t.danger};--p-danger-hover:${t.dangerHover};` +
    `--p-shadow:${t.shadow};--p-shadow-strong:${t.shadowStrong};background:${t.bg}}`
  );
}

/** {@link getThemeCss} に、ホストページの背景と起動カバーの背景まで足した CSS */
export function portalHeadThemeCss(t: ThemeTokens): string {
  return (
    `${getThemeCss(t)}` +
    `html.${PORTAL_SURFACE_CLASS},body.${PORTAL_SURFACE_CLASS}{background-color:${t.bg};overflow:hidden}` +
    `#${PORTAL_DOM.bootCover}{position:fixed;inset:0;z-index:${PORTAL_BACKDROP_Z};pointer-events:none;` +
    `margin:0;padding:0;border:0;width:100%;height:100%;background:${t.bg}}`
  );
}

/** キャンパスプランの画面用の背景 CSS（ホストページ・オーバーレイ・起動カバー） */
export function cplanSurfaceCss(): string {
  return (
    `html.${PORTAL_SURFACE_CLASS},body.${PORTAL_SURFACE_CLASS}{background-color:${CPLAN_SURFACE_BG};overflow:hidden}` +
    `#${PORTAL_DOM.overlayRoot}.${CPLAN_SURFACE_CLASS}{background:${CPLAN_SURFACE_BG}}` +
    `#${PORTAL_DOM.bootCover}{position:fixed;inset:0;z-index:${PORTAL_BACKDROP_Z};` +
    `pointer-events:none;margin:0;padding:0;border:0;width:100%;height:100%;background:${CPLAN_SURFACE_BG}}`
  );
}
