/**
 * 利用者が作るテーマ（自作テーマ）の形と、保存値の読み取り・作成。
 *
 * 色の値は CSS に直接入るので、`#rgb` 系と `rgb()` / `rgba()` だけを受け入れる。
 */

import { DEFAULT_THEME, THEMES } from './definitions';
import type { ThemeTokens } from './theme-tokens';

/** 保存形式の版 */
export const CUSTOM_THEME_SCHEMA_VERSION = 1 as const;

/**
 * 自作テーマを選んだときに保存する値の頭（`custom:<id>`）。保存済みの選択を読むのに使うので変えない。
 * `scripts/contract-freeze.mjs` もこの値を見張っている。
 */
export const CUSTOM_THEME_PREFIX = 'custom:' as const;

/** 自作テーマで変えられる色（名前以外のすべて） */
export type EditableThemeTokens = Omit<ThemeTokens, 'name'>;

/** 自作テーマ 1 つ */
export interface CustomTheme {
  schemaVersion: typeof CUSTOM_THEME_SCHEMA_VERSION;
  id: string;
  name: string;
  tokens: EditableThemeTokens;
  baseTheme: string;
  createdAt: string;
  updatedAt: string;
}

/** storage に保存する自作テーマの全体 */
export interface StoredCustomThemeCollection {
  schemaVersion: typeof CUSTOM_THEME_SCHEMA_VERSION;
  themes: CustomTheme[];
}

/** 自作テーマが 1 つもないときの値 */
export const EMPTY_CUSTOM_THEMES: StoredCustomThemeCollection = {
  schemaVersion: CUSTOM_THEME_SCHEMA_VERSION,
  themes: [],
};

/** テーマの色の項目（保存や同期でもこの順に並べる） */
export const THEME_TOKEN_KEYS = [
  'bg',
  'bgSecondary',
  'bgTertiary',
  'bgHover',
  'border',
  'borderLight',
  'borderHover',
  'text',
  'textMuted',
  'textDim',
  'textDimmer',
  'textBright',
  'accent',
  'onAccent',
  'accentLight',
  'accentBg',
  'accentBorder',
  'danger',
  'dangerHover',
  'shadow',
  'shadowStrong',
] as const satisfies readonly (keyof EditableThemeTokens)[];

const SAFE_CSS_COLOR = /^(?:#[\da-f]{3,8}|rgba?\([\d\s.,/+-]+\))$/i;

/** CSS に入れてよい色の値か */
export function isSafeThemeValue(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 80 &&
    SAFE_CSS_COLOR.test(value.trim()) &&
    parseColor(value) !== null
  );
}

function safeId(value: unknown): string | null {
  if (typeof value !== 'string' || !/^[\w-]{6,80}$/.test(value)) return null;
  return value;
}

/** 自作テーマを選んだときに保存するテーマの値（`custom:<id>`） */
export function customThemeRef(id: string): `${typeof CUSTOM_THEME_PREFIX}${string}` {
  return `${CUSTOM_THEME_PREFIX}${id}`;
}

function customThemeId(ref: string): string | null {
  return ref.startsWith(CUSTOM_THEME_PREFIX) ? ref.slice(CUSTOM_THEME_PREFIX.length) || null : null;
}

/** テーマの色だけを取り出す */
export function editableTokens(tokens: ThemeTokens): EditableThemeTokens {
  const result = {} as EditableThemeTokens;
  for (const key of THEME_TOKEN_KEYS) result[key] = tokens[key];
  return result;
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function parseBaseTheme(value: unknown): string {
  return typeof value === 'string' && THEMES[value] ? value : DEFAULT_THEME;
}

function parseThemeName(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, 50) : 'Custom theme';
}

/** 安全でない値や欠けた値は、元にしたテーマの値で埋める */
function parseEditableTokens(raw: unknown, baseTheme: string): EditableThemeTokens {
  const base = THEMES[baseTheme];
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<EditableThemeTokens>;
  const tokens = {} as EditableThemeTokens;
  for (const key of THEME_TOKEN_KEYS) {
    const value = source[key];
    tokens[key] = isSafeThemeValue(value) ? value.trim() : base[key];
  }
  return tokens;
}

function parseCustomThemeEntry(candidate: unknown, id: string): CustomTheme {
  const item = candidate as Partial<CustomTheme>;
  const baseTheme = parseBaseTheme(item.baseTheme);
  const now = new Date().toISOString();
  return {
    schemaVersion: CUSTOM_THEME_SCHEMA_VERSION,
    id,
    name: parseThemeName(item.name),
    tokens: parseEditableTokens(item.tokens, baseTheme),
    baseTheme,
    createdAt: stringOr(item.createdAt, now),
    updatedAt: stringOr(item.updatedAt, now),
  };
}

/** 保存された値を読む。壊れたテーマは除き、形が違えば空として扱う */
export function parseCustomThemeCollection(raw: unknown): StoredCustomThemeCollection {
  if (!raw || typeof raw !== 'object') return EMPTY_CUSTOM_THEMES;
  const input = raw as { schemaVersion?: unknown; themes?: unknown };
  if (input.schemaVersion !== CUSTOM_THEME_SCHEMA_VERSION || !Array.isArray(input.themes)) {
    return EMPTY_CUSTOM_THEMES;
  }
  const themes: CustomTheme[] = [];
  const seen = new Set<string>();
  for (const candidate of input.themes) {
    if (!candidate || typeof candidate !== 'object') continue;
    const id = safeId((candidate as Partial<CustomTheme>).id);
    if (!id || seen.has(id)) continue;
    themes.push(parseCustomThemeEntry(candidate, id));
    seen.add(id);
  }
  return { schemaVersion: CUSTOM_THEME_SCHEMA_VERSION, themes };
}

/** テーマの値（組み込みのキーか `custom:<id>`）から色を引く。見つからなければ既定のテーマ */
export function resolveThemeTokens(
  ref: string,
  collection: StoredCustomThemeCollection = EMPTY_CUSTOM_THEMES,
): ThemeTokens {
  const id = customThemeId(ref);
  if (id) {
    const custom = collection.themes.find((theme) => theme.id === id);
    if (custom) return { name: custom.name, ...custom.tokens };
  }
  return THEMES[ref] ?? THEMES[DEFAULT_THEME];
}

/** source の色をもとに、新しい自作テーマを作る */
export function createCustomTheme(
  name: string,
  baseTheme: string,
  source: ThemeTokens,
): CustomTheme {
  const now = new Date().toISOString();
  const id =
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return {
    schemaVersion: CUSTOM_THEME_SCHEMA_VERSION,
    id,
    name: name.trim().slice(0, 50) || 'Custom theme',
    tokens: editableTokens(source),
    baseTheme: THEMES[baseTheme] ? baseTheme : DEFAULT_THEME,
    createdAt: now,
    updatedAt: now,
  };
}

type Rgb = { r: number; g: number; b: number; a: number };

function parseHexColor(value: string): Rgb | null | undefined {
  const hex = value.match(/^#([\da-f]{3,8})$/i)?.[1];
  if (!hex) return undefined;
  const expanded = hex.length === 3 || hex.length === 4 ? [...hex].map((c) => c + c).join('') : hex;
  if (expanded.length !== 6 && expanded.length !== 8) return null;
  return {
    r: parseInt(expanded.slice(0, 2), 16),
    g: parseInt(expanded.slice(2, 4), 16),
    b: parseInt(expanded.slice(4, 6), 16),
    a: expanded.length === 8 ? parseInt(expanded.slice(6, 8), 16) / 255 : 1,
  };
}

function isValidRgbParts(parts: number[]): boolean {
  if (parts.length < 3 || parts.some((part) => !Number.isFinite(part))) return false;
  if (parts.slice(0, 3).some((part) => part < 0 || part > 255)) return false;
  return parts.length <= 3 || (parts[3] >= 0 && parts[3] <= 1);
}

function parseRgbColor(value: string): Rgb | null {
  const rgb = value.match(/^rgba?\((.+)\)$/i)?.[1];
  if (!rgb) return null;
  const parts = rgb
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map(Number);
  if (!isValidRgbParts(parts)) return null;
  return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
}

/** 色の値を RGBA として読む。読めなければ null */
export function parseColor(value: string): Rgb | null {
  const trimmed = value.trim();
  const hex = parseHexColor(trimmed);
  return hex === undefined ? parseRgbColor(trimmed) : hex;
}
