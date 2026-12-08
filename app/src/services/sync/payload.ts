/**
 * ポータル設定同期ペイロードの変換と旧形式の互換読み込み。
 *
 * API との入出力制御から純粋なデータ変換を分離し、旧版を読みつつ
 * 新規保存はコンパクト形式へ統一する。
 */

import { pickPortalSyncedStorage } from '../../contract/portal-synced-storage';
import { SK } from '../../contract/storage-keys';
import { DEFAULT_SETTINGS, settingsToStorage, type Settings } from '../../domain/settings/settings';
import {
  EMPTY_CUSTOM_THEMES,
  parseCustomThemeCollection,
  type StoredCustomThemeCollection,
} from '../../domain/themes/custom-themes';
import { LEGACY_DEFAULT_UI_FONT, normalizeUiFont } from '../../domain/settings/ui-font';
import { DEFAULT_LANGUAGE, type AppLanguage } from '../../domain/i18n/languages';
import { normalizeLanguage } from '../../domain/i18n/messages';
import { parseCalendarWeekStart, type CalendarWeekStart } from '../../domain/calendar/dates';
import {
  decodePortalSyncCompactPayload,
  encodePortalSyncCompactPayload,
} from '../../domain/sync/compact';
import { encryptPortalSyncPayload } from './crypto';

const PORTAL_EXTENSION_PAYLOAD_VERSION = 3 as const;
const PORTAL_SETTINGS_PAYLOAD_VERSION = 2 as const;

interface PortalExtensionSnapshot {
  updatedAt: number;
  storage: Record<string, unknown>;
}

interface PortalExtensionPayloadV3 {
  version: typeof PORTAL_EXTENSION_PAYLOAD_VERSION;
  updatedAt: number;
  storage: Record<string, unknown>;
}

/** 2 番目の形式。当時の設定項目だけを持つ（あとから足した項目は入っていない） */
interface PortalSettingsPayloadV2 {
  version: typeof PORTAL_SETTINGS_PAYLOAD_VERSION;
  updatedAt: number;
  settings: {
    theme?: unknown;
    hideProfileName?: unknown;
    showKogiCalMascot?: unknown;
    showHomeCornerCharacter?: unknown;
    hideAssignmentCalendar?: unknown;
    home2WebMailOverlay?: unknown;
    cplanOverlay?: unknown;
    calendarWeekStart?: unknown;
    language?: unknown;
    font?: unknown;
  };
  customThemes?: StoredCustomThemeCollection;
}

interface PortalSettingsPayloadLegacyV1 {
  v: 1;
  u: number;
  s: {
    t: string;
    h: 0 | 1;
    k: 0 | 1;
    c: 0 | 1;
    a: 0 | 1;
    w2: 0 | 1;
    cp: 0 | 1;
    w: CalendarWeekStart;
    l: AppLanguage;
  };
  ct: StoredCustomThemeCollection;
}

/** 旧形式のビット（1 / 0）を真偽にする。どちらでもなければ fallback */
function fromBit(value: unknown, fallback: boolean): boolean {
  if (value === 1) return true;
  if (value === 0) return false;
  return fallback;
}

/** 設定と自作テーマを storage の形にする */
function settingsSnapshotToStorage(
  settings: Settings,
  customThemes: StoredCustomThemeCollection,
): Record<string, unknown> {
  return { ...settingsToStorage(settings), [SK.customThemes]: customThemes };
}

/**
 * 旧形式の設定を読む。旧形式にない項目は既定値にする。
 * テーマが読めないときは、当時の既定の `dark` にする。
 */
function legacySettings(known: Partial<Settings>): Settings {
  return { ...DEFAULT_SETTINGS, ...known };
}

/** いちばん古い形式（v1。1 文字のキーとビット）を読む */
function decodeLegacyV1(raw: PortalSettingsPayloadLegacyV1): PortalExtensionSnapshot | null {
  if (!raw?.s || typeof raw.u !== 'number') return null;
  const s = raw.s;
  const settings = legacySettings({
    theme: typeof s.t === 'string' ? s.t : 'dark',
    hideProfileName: fromBit(s.h, false),
    showKogiCalMascot: fromBit(s.k, false),
    showHomeCornerCharacter: fromBit(s.c, false),
    hideAssignmentCalendar: fromBit(s.a, false),
    home2WebMailOverlay: fromBit(s.w2, true),
    cplanOverlay: fromBit(s.cp, true),
    calendarWeekStart: parseCalendarWeekStart(s.w),
    language: normalizeLanguage(s.l ?? DEFAULT_LANGUAGE),
    // v1 にフォントの項目はない（当時の既定のフォントだった）。
    font: LEGACY_DEFAULT_UI_FONT,
  });
  return {
    updatedAt: raw.u,
    storage: settingsSnapshotToStorage(
      settings,
      parseCustomThemeCollection(raw.ct ?? EMPTY_CUSTOM_THEMES),
    ),
  };
}

/** 2 番目の形式（v2。設定をそのままの名前で持つ）を読む */
function decodeSettingsPayloadV2(raw: PortalSettingsPayloadV2): PortalExtensionSnapshot | null {
  if (raw.version !== PORTAL_SETTINGS_PAYLOAD_VERSION) return null;
  if (typeof raw.updatedAt !== 'number' || !raw.settings) return null;
  const s = raw.settings;
  const settings = legacySettings({
    theme: typeof s.theme === 'string' ? s.theme : 'dark',
    hideProfileName: Boolean(s.hideProfileName),
    showKogiCalMascot: Boolean(s.showKogiCalMascot),
    showHomeCornerCharacter: Boolean(s.showHomeCornerCharacter),
    hideAssignmentCalendar: Boolean(s.hideAssignmentCalendar),
    home2WebMailOverlay: s.home2WebMailOverlay !== false,
    cplanOverlay: s.cplanOverlay !== false,
    calendarWeekStart: parseCalendarWeekStart(s.calendarWeekStart),
    language: normalizeLanguage(s.language ?? DEFAULT_LANGUAGE),
    // フォントの項目ができる前の v2 には入っていない（当時の既定のフォントだった）。
    font: s.font === undefined ? LEGACY_DEFAULT_UI_FONT : normalizeUiFont(s.font),
  });
  return {
    updatedAt: raw.updatedAt,
    storage: settingsSnapshotToStorage(
      settings,
      parseCustomThemeCollection(raw.customThemes ?? EMPTY_CUSTOM_THEMES),
    ),
  };
}

/** 復号済み JSON（旧形式を含む）をスナップショットとして読む。 */
export function decodePortalSettingsPayloadJson(json: string): PortalExtensionSnapshot | null {
  const compact = decodePortalSyncCompactPayload(json);
  if (compact) {
    return {
      updatedAt: compact.updatedAt,
      storage: pickPortalSyncedStorage(compact.storage),
    };
  }

  try {
    const raw = JSON.parse(json) as
      PortalExtensionPayloadV3 | PortalSettingsPayloadV2 | PortalSettingsPayloadLegacyV1;
    if (!raw || typeof raw !== 'object') return null;

    if ('version' in raw && raw.version === PORTAL_EXTENSION_PAYLOAD_VERSION) {
      if (typeof raw.updatedAt !== 'number' || !raw.storage || typeof raw.storage !== 'object') {
        return null;
      }
      return {
        updatedAt: raw.updatedAt,
        storage: pickPortalSyncedStorage(raw.storage as Record<string, unknown>),
      };
    }

    if ('version' in raw && raw.version === PORTAL_SETTINGS_PAYLOAD_VERSION) {
      return decodeSettingsPayloadV2(raw as PortalSettingsPayloadV2);
    }

    if ('v' in raw && raw.v === 1) {
      return decodeLegacyV1(raw as PortalSettingsPayloadLegacyV1);
    }
  } catch {
    // 壊れたデータは同期元として扱わない。
  }
  return null;
}

/** 旧形式（スタンプのない v4）の同期データを作る（暗号化した文字列）。旧版からの移行のテストで使う */
export async function encodePortalSettingsPayloadWire(
  snapshot: PortalExtensionSnapshot,
): Promise<string> {
  const json = encodePortalSyncCompactPayload(
    snapshot.updatedAt,
    pickPortalSyncedStorage(snapshot.storage),
  );
  const encrypted = await encryptPortalSyncPayload(json);
  return encrypted ?? json;
}
