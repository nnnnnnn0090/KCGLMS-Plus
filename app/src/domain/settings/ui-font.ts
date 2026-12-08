/**
 * 拡張 UI フォント設定（設定パネル・マイリンク同期・オーバーレイ適用）。
 * Google Fonts 由来の日本語向け UI フォントを選択可能。
 */

const JP_FALLBACK =
  "'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', Meiryo, sans-serif";

const UI_FONT_DEF_LIST = [
  {
    id: 'default',
    label: 'Default',
    stack: `'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,
    // 既定のフォントではなくなったので、同期でも省略せず明示する（旧版は未知の値を default として読む）。
    compact: 'd',
    googleFamily: undefined,
  },
  {
    id: 'zen-maru-gothic',
    label: 'Zen Maru Gothic',
    stack: `'Zen Maru Gothic', ${JP_FALLBACK}`,
    compact: 'z',
    googleFamily: 'Zen+Maru+Gothic:wght@400;500;700',
  },
  {
    id: 'noto-sans-jp',
    label: 'Noto Sans JP',
    stack: `'Noto Sans JP', ${JP_FALLBACK}`,
    compact: 'n',
    googleFamily: 'Noto+Sans+JP:wght@400;500;700',
  },
  {
    id: 'mplus-rounded-1c',
    label: 'M PLUS Rounded 1c',
    stack: `'M PLUS Rounded 1c', ${JP_FALLBACK}`,
    compact: 'r',
    googleFamily: 'M+PLUS+Rounded+1c:wght@400;500;700',
  },
  {
    id: 'zen-kaku-gothic-new',
    label: 'Zen Kaku Gothic New',
    stack: `'Zen Kaku Gothic New', ${JP_FALLBACK}`,
    compact: 'k',
    googleFamily: 'Zen+Kaku+Gothic+New:wght@400;500;700',
  },
  {
    id: 'biz-udpgothic',
    label: 'BIZ UDPGothic',
    stack: `'BIZ UDPGothic', ${JP_FALLBACK}`,
    compact: 'b',
    googleFamily: 'BIZ+UDPGothic:wght@400;700',
  },
  {
    id: 'ibm-plex-sans-jp',
    label: 'IBM Plex Sans JP',
    stack: `'IBM Plex Sans JP', ${JP_FALLBACK}`,
    compact: 'p',
    googleFamily: 'IBM+Plex+Sans+JP:wght@400;500;700',
  },
] as const satisfies ReadonlyArray<{
  id: string;
  label: string;
  stack: string;
  compact: string | undefined;
  googleFamily: string | undefined;
}>;
/** 選べるフォントの id */
export type UiFont = (typeof UI_FONT_DEF_LIST)[number]['id'];

/** 新規インストールの既定フォント */
export const DEFAULT_UI_FONT: UiFont = 'ibm-plex-sans-jp';

/**
 * 既定が IBM Plex Sans JP に変わる前の既定フォント。
 * そのころから使っていて、フォントを選んだことのない人はこのフォントのままにする。
 */
export const PREVIOUS_DEFAULT_UI_FONT: UiFont = 'mplus-rounded-1c';

/** 既定が変わる前（〜7.1）の既定フォント。旧形式のデータや既存の利用者に使う */
export const LEGACY_DEFAULT_UI_FONT: UiFont = 'default';

const DEF_BY_ID = Object.fromEntries(UI_FONT_DEF_LIST.map((d) => [d.id, d])) as Record<
  UiFont,
  (typeof UI_FONT_DEF_LIST)[number]
>;

const ID_BY_COMPACT = Object.fromEntries(
  UI_FONT_DEF_LIST.filter((d) => d.compact).map((d) => [d.compact as string, d.id]),
) as Record<string, UiFont>;

/** フォントの id → CSS の font-family */
export const UI_FONT_STACK: Record<UiFont, string> = Object.fromEntries(
  UI_FONT_DEF_LIST.map((d) => [d.id, d.stack]),
) as Record<UiFont, string>;

/** 設定セレクト用（default 以外は Google Font の正式名） */
export const UI_FONT_OPTIONS: ReadonlyArray<{ id: UiFont; label: string }> = UI_FONT_DEF_LIST.map(
  (d) => ({ id: d.id, label: d.label }),
);

/** 保存された値をフォントの id として読む。知らない値は既定のフォント */
export function normalizeUiFont(value: unknown): UiFont {
  return typeof value === 'string' && value in DEF_BY_ID ? (value as UiFont) : DEFAULT_UI_FONT;
}

function isUiFont(value: unknown): value is UiFont {
  return typeof value === 'string' && value in DEF_BY_ID;
}

/**
 * 拡張機能を更新したとき、フォントを選んだことのない人の見た目を変えないために保存するフォント。
 * 保存しなくてよいときは null。
 * - storedFont: 保存済みのフォント（選んだことがなければ undefined）
 * - livedDefault: この端末で既定として使ってきたフォント（記録がなければ、記録を始める前の既定）
 * - hasSyncLedger: 同期の台帳があるか。ない端末（〜7.1 から更新した人など）は、台帳を作るときの移行に任せる
 */
export function uiFontToKeepOnUpdate(input: {
  storedFont: unknown;
  livedDefault: unknown;
  hasSyncLedger: boolean;
}): UiFont | null {
  if (input.storedFont !== undefined || !input.hasSyncLedger) return null;
  const lived = isUiFont(input.livedDefault) ? input.livedDefault : PREVIOUS_DEFAULT_UI_FONT;
  return lived === DEFAULT_UI_FONT ? null : lived;
}

/** マイリンク短縮値 */
export function compactUiFont(value: unknown): string | undefined {
  const id = normalizeUiFont(value);
  return DEF_BY_ID[id].compact;
}

/** 短縮値またはフル id から復元 */
export function expandUiFont(value: unknown): UiFont {
  if (typeof value !== 'string' || !value) return DEFAULT_UI_FONT;
  if (value in DEF_BY_ID) return value as UiFont;
  return ID_BY_COMPACT[value] ?? DEFAULT_UI_FONT;
}

/** Google Fonts の CSS の URL（`family=` の値を並べる） */
export function googleFontsCssHref(familyQueries: readonly string[]): string {
  return `https://fonts.googleapis.com/css2?${familyQueries.map((f) => `family=${f}`).join('&')}&display=swap`;
}

/** そのフォントの Google Fonts の `family=` の値（読み込み不要なフォントは undefined） */
export function uiFontGoogleFamily(font: UiFont | unknown): string | undefined {
  return DEF_BY_ID[normalizeUiFont(font)].googleFamily;
}

/** Google Fonts から読み込むフォントの `family=` の値すべて（フォントを選ぶ画面の見本用） */
export const UI_FONT_GOOGLE_FAMILIES: readonly string[] = UI_FONT_DEF_LIST.flatMap((d) =>
  d.googleFamily ? [d.googleFamily] : [],
);

/** そのフォントの Google Fonts スタイルシート URL（読み込み不要なフォントは null）。拡張のページ用 */
export function uiFontStylesheetHref(font: UiFont | unknown): string | null {
  const family = uiFontGoogleFamily(font);
  return family ? googleFontsCssHref([family]) : null;
}
