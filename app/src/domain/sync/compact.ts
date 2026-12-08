/**
 * マイリンク同期 JSON 用の短縮キー・値エンコード（v4）。
 */

import { compactUiFont, expandUiFont } from '../settings/ui-font';
import {
  PORTAL_SYNC_LONG_KEY,
  PORTAL_SYNC_SHORT_KEY,
  portalSyncCodecOf,
} from '../../contract/portal-synced-storage';
import {
  EMPTY_CUSTOM_THEMES,
  parseCustomThemeCollection,
  THEME_TOKEN_KEYS,
  type CustomTheme,
  type StoredCustomThemeCollection,
} from '../themes/custom-themes';
import {
  EMPTY_CUSTOM_CAL_EVENTS,
  parseCustomCalEventCollection,
  type CustomCalEvent,
  type StoredCustomCalEventCollection,
} from '../calendar/custom-events';

/** マイリンクに保存する同期データの形式の版 */
export const PORTAL_SYNC_PAYLOAD_VERSION = 4 as const;

function compactBool(value: unknown): 0 | 1 | undefined {
  if (value === true) return 1;
  if (value === false) return 0;
  return undefined;
}

function expandBool(value: unknown): boolean | undefined {
  if (value === 1 || value === true) return true;
  if (value === 0 || value === false) return false;
  return undefined;
}

function compactWeek(value: unknown): 'm' | 's' | undefined {
  if (value === 'monday') return 'm';
  if (value === 'sunday') return 's';
  return undefined;
}

function expandWeek(value: unknown): 'monday' | 'sunday' | undefined {
  if (value === 'm' || value === 'monday') return 'monday';
  if (value === 's' || value === 'sunday') return 'sunday';
  return undefined;
}

function compactUuid(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const s = value.trim();
  if (!s) return undefined;
  return s.replace(/-/g, '');
}

function expandUuid(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const s = value.trim();
  if (!s) return undefined;
  if (s.includes('-')) return s;
  if (s.length !== 32) return s;
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}

function compactCustomTheme(theme: CustomTheme): unknown[] {
  return [
    theme.id,
    theme.name,
    theme.baseTheme,
    THEME_TOKEN_KEYS.map((key) => theme.tokens[key]),
    Math.floor(Date.parse(theme.createdAt) / 1000) || 0,
    Math.floor(Date.parse(theme.updatedAt) / 1000) || 0,
  ];
}

function expandCustomTheme(raw: unknown): CustomTheme | null {
  if (!Array.isArray(raw) || raw.length < 6) return null;
  const [id, name, baseTheme, tokenValues, createdAtSec, updatedAtSec] = raw;
  if (typeof id !== 'string' || typeof name !== 'string' || typeof baseTheme !== 'string')
    return null;
  if (!Array.isArray(tokenValues) || tokenValues.length !== THEME_TOKEN_KEYS.length) return null;
  const tokens = {} as CustomTheme['tokens'];
  for (let i = 0; i < THEME_TOKEN_KEYS.length; i += 1) {
    const v = tokenValues[i];
    if (typeof v !== 'string') return null;
    tokens[THEME_TOKEN_KEYS[i]] = v;
  }
  const createdAt =
    typeof createdAtSec === 'number' && createdAtSec > 0
      ? new Date(createdAtSec * 1000).toISOString()
      : new Date(0).toISOString();
  const updatedAt =
    typeof updatedAtSec === 'number' && updatedAtSec > 0
      ? new Date(updatedAtSec * 1000).toISOString()
      : createdAt;
  return {
    schemaVersion: 1,
    id,
    name,
    baseTheme,
    tokens,
    createdAt,
    updatedAt,
  };
}

function compactCustomThemes(value: unknown): unknown[] | undefined {
  const parsed = parseCustomThemeCollection(value);
  if (parsed.themes.length === 0) return undefined;
  return parsed.themes.map(compactCustomTheme);
}

function expandCustomThemes(value: unknown): StoredCustomThemeCollection {
  if (!Array.isArray(value)) return EMPTY_CUSTOM_THEMES;
  const themes = value
    .map(expandCustomTheme)
    .filter((theme): theme is CustomTheme => theme !== null);
  return themes.length > 0 ? { schemaVersion: 1, themes } : EMPTY_CUSTOM_THEMES;
}

function timestampSeconds(value: string): number {
  return Math.floor(Date.parse(value) / 1000) || 0;
}

function compactCustomCalEvent(event: CustomCalEvent): unknown[] {
  return [
    event.id,
    event.title,
    event.kind === 'recurring' ? event.weekday : event.date,
    event.timeStart ?? 0,
    event.timeEnd ?? 0,
    event.note ?? 0,
    event.urls ?? 0,
    timestampSeconds(event.createdAt),
    timestampSeconds(event.updatedAt),
  ];
}

function compactCustomCalEvents(value: unknown): unknown[] | undefined {
  const parsed = parseCustomCalEventCollection(value);
  if (parsed.events.length === 0) return undefined;
  return parsed.events.map(compactCustomCalEvent);
}

function timestampFromSeconds(value: unknown): string | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const timestamp = value * 1000;
  if (!Number.isFinite(timestamp)) return undefined;
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function expandCustomCalEvent(value: unknown): unknown {
  if (!Array.isArray(value) || value.length < 9) return null;
  const [id, title, schedule, timeStart, timeEnd, note, urls, createdAtSec, updatedAtSec] = value;
  const createdAt = timestampFromSeconds(createdAtSec);
  const updatedAt = timestampFromSeconds(updatedAtSec) ?? createdAt;
  const common = {
    id,
    title,
    timeStart: timeStart || undefined,
    timeEnd: timeEnd || undefined,
    note: note || undefined,
    urls: urls || undefined,
    createdAt,
    updatedAt,
  };
  return typeof schedule === 'number'
    ? { ...common, kind: 'recurring', weekday: schedule }
    : { ...common, kind: 'once', date: schedule };
}

function expandCustomCalEvents(value: unknown): StoredCustomCalEventCollection {
  if (!Array.isArray(value)) {
    // v4 の初期実装が保存した非短縮オブジェクトも読み続ける。
    return parseCustomCalEventCollection(value);
  }
  if (value.length === 0) return EMPTY_CUSTOM_CAL_EVENTS;
  return parseCustomCalEventCollection({
    schemaVersion: 1,
    events: value.map(expandCustomCalEvent),
  });
}

/** 値を同期 JSON 用に縮める。縮められない値（bool のキーに文字列など）は undefined にして載せない */
function compactPortalSyncValue(longKey: string, value: unknown): unknown {
  switch (portalSyncCodecOf(longKey)) {
    case 'bool':
      return compactBool(value);
    case 'week':
      return compactWeek(value) ?? value;
    case 'font':
      return compactUiFont(value);
    case 'uuid':
      return compactUuid(value);
    case 'customThemes':
      return compactCustomThemes(value);
    case 'customCalEvents':
      return compactCustomCalEvents(value);
    default:
      return value;
  }
}

/** {@link compactPortalSyncValue} の逆 */
function expandPortalSyncValue(longKey: string, value: unknown): unknown {
  switch (portalSyncCodecOf(longKey)) {
    case 'bool':
      return expandBool(value);
    case 'week':
      return expandWeek(value) ?? value;
    case 'font':
      return expandUiFont(value);
    case 'uuid':
      return expandUuid(value);
    case 'customThemes':
      return expandCustomThemes(value);
    case 'customCalEvents':
      return expandCustomCalEvents(value);
    default:
      return value;
  }
}

/** storage の値を、短いキーと短い値の形にする（同期の対象でないキーは除く） */
export function compactPortalSyncStorage(
  storage: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [longKey, value] of Object.entries(storage)) {
    const shortKey = PORTAL_SYNC_SHORT_KEY[longKey];
    if (!shortKey || value === undefined) continue;
    const compact = compactPortalSyncValue(longKey, value);
    if (compact !== undefined) out[shortKey] = compact;
  }
  return out;
}

/** 短い形を storage の値に戻す（知らないキーは除く） */
export function expandPortalSyncStorage(compact: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [shortKey, value] of Object.entries(compact)) {
    const longKey = PORTAL_SYNC_LONG_KEY[shortKey];
    if (!longKey || value === undefined) continue;
    out[longKey] = expandPortalSyncValue(longKey, value);
  }
  return out;
}

interface PortalSyncCompactPayload {
  v: typeof PORTAL_SYNC_PAYLOAD_VERSION;
  u: number;
  s: Record<string, unknown>;
}

/** 同期データを JSON にする（時刻は秒単位で持つ） */
export function encodePortalSyncCompactPayload(
  updatedAt: number,
  storage: Record<string, unknown>,
): string {
  const payload: PortalSyncCompactPayload = {
    v: PORTAL_SYNC_PAYLOAD_VERSION,
    u: Math.floor(updatedAt / 1000),
    s: compactPortalSyncStorage(storage),
  };
  return JSON.stringify(payload);
}

/** 同期データの JSON を読む。この形式でなければ null */
export function decodePortalSyncCompactPayload(json: string): PortalExtensionSnapshotLike | null {
  try {
    const raw = JSON.parse(json) as PortalSyncCompactPayload;
    if (
      !raw ||
      raw.v !== PORTAL_SYNC_PAYLOAD_VERSION ||
      typeof raw.u !== 'number' ||
      !Number.isFinite(raw.u) ||
      raw.u < 0 ||
      !raw.s ||
      typeof raw.s !== 'object' ||
      Array.isArray(raw.s)
    ) {
      return null;
    }
    const updatedAt = raw.u < 1_000_000_000_000 ? raw.u * 1000 : raw.u;
    return {
      updatedAt,
      storage: expandPortalSyncStorage(raw.s),
    };
  } catch {
    return null;
  }
}

interface PortalExtensionSnapshotLike {
  updatedAt: number;
  storage: Record<string, unknown>;
}
