/**
 * storage のキーごとのパーサ。壊れた値や古い形式の値を既定値に寄せる。
 * パース失敗時は既定値を返し、storage へ書き戻さない。
 */

import { APP_LANGUAGES, DEFAULT_LANGUAGE, type AppLanguage } from '../../domain/i18n/messages';
import type { DueItem } from '../../domain/calendar';
import {
  EMPTY_CUSTOM_THEMES,
  parseCustomThemeCollection,
  type StoredCustomThemeCollection,
} from '../../domain/themes/custom-themes';
import { normalizeUiFont, type UiFont } from '../../domain/ui-font';
import { INSTALL_OPEN_PENDING_KEY, SK } from '../../contract/storage-keys';
import { isRecord, parseStringArray } from '../../contract/validation-core';
import { DEFAULT_THEME } from '../../domain/themes/definitions';

export type CalendarWeekStart = 'monday' | 'sunday';

export interface ShortcutCustomLink {
  id: string;
  midashi: string;
  url: string;
}

export interface ShortcutConfig {
  order: string[];
  hidden: string[];
  custom: ShortcutCustomLink[];
}

export interface KingLmsCourseEntry {
  displayName: string | null;
  externalAccessUrl: string | null;
}

export interface KingLmsAssignmentDuePayload {
  items: DueItem[];
  /** 取得した時刻（Date.now() のミリ秒）。King LMS の bridge がこの形で保存する */
  capturedAt: number;
}

const BOOL_DEFAULTS = {
  [SK.hideProfileName]: false,
  [SK.showKogiCalMascot]: true,
  [SK.showHomeCornerCharacter]: true,
  [SK.hideAssignmentCalendar]: false,
  [SK.kingLmsSyncPending]: false,
  [SK.kingLmsSyncAwaitCourse]: false,
  [SK.kingLmsCourseSyncToastQuiet]: false,
  [SK.kingLmsAssignmentSyncPending]: false,
  [SK.kingLmsAssignmentSyncAwaitCalendar]: false,
  [SK.portalScrollToAssignmentOnce]: false,
  [SK.portalGuidedTourDone]: false,
  [SK.portalLanguagePickerDone]: false,
  [SK.home2WebMailOverlay]: true,
  [SK.cplanOverlay]: true,
  [SK.communityDisclaimerAccepted]: false,
  [INSTALL_OPEN_PENDING_KEY]: false,
} as const;

export function parseStorageBool(key: keyof typeof BOOL_DEFAULTS, raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  return BOOL_DEFAULTS[key];
}

export function parseThemeId(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return DEFAULT_THEME;
  return raw.trim();
}

export function parseCustomThemes(raw: unknown): StoredCustomThemeCollection {
  return parseCustomThemeCollection(raw);
}

export function parseCalendarWeekStart(raw: unknown): CalendarWeekStart {
  return raw === 'sunday' ? 'sunday' : 'monday';
}

export function parseLanguage(raw: unknown): AppLanguage {
  return typeof raw === 'string' && (APP_LANGUAGES as readonly string[]).includes(raw)
    ? (raw as AppLanguage)
    : DEFAULT_LANGUAGE;
}

export function parseUiFont(raw: unknown): UiFont {
  return normalizeUiFont(raw);
}

/** 未設定・不正値は true（既存ユーザー互換） */
/** 同期は、利用者が最初のチュートリアルか設定画面でオンにしたときだけ有効（未設定はオフ） */
export function parseSyncViaMyLinks(raw: unknown): boolean {
  return raw === true;
}

export function parseDeveloperNoticeLang(raw: unknown, languageFallback: AppLanguage): AppLanguage {
  if (typeof raw === 'string' && (APP_LANGUAGES as readonly string[]).includes(raw)) {
    return raw as AppLanguage;
  }
  return languageFallback;
}

export function parseDeveloperSurveyAnswered(raw: unknown): string[] {
  return parseStringArray(raw);
}

export function parseOptionalString(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed || undefined;
}

export function parseKingLmsCourses(raw: unknown): KingLmsCourseEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: KingLmsCourseEntry[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    out.push({
      displayName: entry.displayName != null ? String(entry.displayName) : null,
      externalAccessUrl: entry.externalAccessUrl != null ? String(entry.externalAccessUrl) : null,
    });
  }
  return out.length > 0 ? out : undefined;
}

export function parseKingLmsAssignmentDue(raw: unknown): KingLmsAssignmentDuePayload | undefined {
  if (!isRecord(raw) || !Array.isArray(raw.items)) return undefined;
  const capturedAt = typeof raw.capturedAt === 'number' ? raw.capturedAt : undefined;
  if (capturedAt === undefined) return undefined;
  const items: DueItem[] = [];
  for (const item of raw.items) {
    if (!isRecord(item)) continue;
    items.push({
      courseId: item.courseId as string | number | undefined,
      courseName: typeof item.courseName === 'string' ? item.courseName : undefined,
      title: typeof item.title === 'string' ? item.title : undefined,
      dueDate: typeof item.dueDate === 'string' ? item.dueDate : undefined,
      sourceId: typeof item.sourceId === 'string' ? item.sourceId : undefined,
      submitted: typeof item.submitted === 'boolean' ? item.submitted : undefined,
    });
  }
  return { items, capturedAt };
}

function stringIds(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
}

function parseShortcutCustomLink(entry: unknown): ShortcutCustomLink | null {
  if (!isRecord(entry)) return null;
  const { id, midashi, url } = entry;
  if (typeof id !== 'string' || typeof midashi !== 'string' || typeof url !== 'string') return null;
  return id && midashi && url ? { id, midashi, url } : null;
}

export function parseShortcutConfig(raw: unknown): ShortcutConfig | undefined {
  if (!isRecord(raw)) return undefined;
  const order = stringIds(raw.order);
  const hidden = stringIds(raw.hidden);
  const custom = (Array.isArray(raw.custom) ? raw.custom : [])
    .map(parseShortcutCustomLink)
    .filter((link): link is ShortcutCustomLink => link !== null);
  if (order.length === 0 && hidden.length === 0 && custom.length === 0) return undefined;
  return { order, hidden, custom };
}

export { EMPTY_CUSTOM_THEMES };
