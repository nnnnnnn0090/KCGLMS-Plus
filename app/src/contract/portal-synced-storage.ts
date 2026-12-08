/**
 * ポータル「マイリンク」で端末間同期する storage キーの表。
 *
 * 同期するキーを足すときは、ここに 1 行足すだけでよい。同期対象の一覧・同期 JSON の短い名前・
 * 値の縮め方・「拡張機能が管理する記録」かどうかは、すべてこの表から作る。
 *
 * 並び順は同期データの並び順になる。並びを変えると、内容が同じでも同期データの文字列が変わり、
 * 全端末が一度ずつ保存し直すので、新しいキーは末尾に足す。
 */

import { SK } from './storage-keys';

/**
 * 同期 JSON で値をどう縮めるか。
 *
 * - `raw`: そのまま
 * - `bool`: true / false を 1 / 0 にする
 * - `week`: `monday` / `sunday` を `m` / `s` にする
 * - `font`: フォント ID を短い記号にする
 * - `uuid`: UUID のハイフンを取る
 * - `customThemes` / `customCalEvents`: オブジェクトを配列にする
 */
export type PortalSyncCodec =
  'raw' | 'bool' | 'week' | 'font' | 'uuid' | 'customThemes' | 'customCalEvents';

/** 同期する 1 キーの決まりごと */
export interface PortalSyncedKeySpec {
  /** storage キー */
  key: string;
  /** 同期 JSON での名前（1〜3 文字）。旧版と読み合うので、一度決めたら変えない */
  short: string;
  /** 値の縮め方 */
  codec: PortalSyncCodec;
  /**
   * 利用者が作った内容ではなく、拡張機能が管理する記録（ID・既読・折りたたみなど）。
   * 「同期で値が置き換わる」確認やバックアップの復元の対象にしない。
   */
  housekeeping?: true;
}

/** 同期するキーの一覧（この並びが同期データの並び） */
export const PORTAL_SYNC_TABLE = [
  { key: SK.hideProfileName, short: 'h', codec: 'bool' },
  { key: SK.theme, short: 't', codec: 'raw' },
  { key: SK.customThemes, short: 'ct', codec: 'customThemes' },
  { key: SK.customCalEvents, short: 'ce', codec: 'customCalEvents' },
  { key: SK.customCalBandCollapsed, short: 'ceb', codec: 'bool', housekeeping: true },
  { key: SK.showKogiCalMascot, short: 'k', codec: 'bool' },
  { key: SK.showHomeCornerCharacter, short: 'c', codec: 'bool' },
  { key: SK.hideAssignmentCalendar, short: 'a', codec: 'bool' },
  { key: SK.hideKingLmsMessages, short: 'lm', codec: 'bool' },
  { key: SK.autoSyncKingLmsAssignments, short: 'aa', codec: 'bool' },
  { key: SK.autoSyncKingLmsMessages, short: 'am', codec: 'bool' },
  { key: SK.shortcutConfig, short: 'sc', codec: 'raw' },
  { key: SK.portalGuidedTourDone, short: 'g', codec: 'bool', housekeeping: true },
  { key: SK.portalLanguagePickerDone, short: 'lp', codec: 'bool', housekeeping: true },
  { key: SK.home2WebMailOverlay, short: 'w2', codec: 'bool' },
  { key: SK.cplanOverlay, short: 'cp', codec: 'bool' },
  { key: SK.calendarWeekStart, short: 'w', codec: 'week' },
  { key: SK.language, short: 'ln', codec: 'raw' },
  { key: SK.font, short: 'fn', codec: 'font' },
  { key: SK.extensionVersionSeen, short: 'ev', codec: 'raw', housekeeping: true },
  { key: SK.developerNoticeLang, short: 'dn', codec: 'raw', housekeeping: true },
  { key: SK.developerNoticeCollapsed, short: 'dc', codec: 'raw', housekeeping: true },
  { key: SK.developerSurveyAnswered, short: 'ds', codec: 'raw', housekeeping: true },
  { key: SK.clientUserId, short: 'id', codec: 'uuid', housekeeping: true },
  { key: SK.communityDisclaimerAccepted, short: 'cd', codec: 'bool', housekeeping: true },
] as const satisfies readonly PortalSyncedKeySpec[];

/** 同期するキーの型 */
export type PortalSyncedStorageKey = (typeof PORTAL_SYNC_TABLE)[number]['key'];

/** 同期するキー（同期データの並び順） */
export const PORTAL_SYNCED_STORAGE_KEYS: readonly PortalSyncedStorageKey[] = PORTAL_SYNC_TABLE.map(
  (spec) => spec.key,
);

const SPEC_BY_KEY: ReadonlyMap<string, PortalSyncedKeySpec> = new Map(
  PORTAL_SYNC_TABLE.map((spec) => [spec.key, spec]),
);

/** storage キー → 同期 JSON での短い名前 */
export const PORTAL_SYNC_SHORT_KEY: Readonly<Record<string, string>> = Object.fromEntries(
  PORTAL_SYNC_TABLE.map((spec) => [spec.key, spec.short]),
);

/** 同期 JSON での短い名前 → storage キー */
export const PORTAL_SYNC_LONG_KEY: Readonly<Record<string, string>> = Object.fromEntries(
  PORTAL_SYNC_TABLE.map((spec) => [spec.short, spec.key]),
);

/** 拡張機能が管理する記録のキー（{@link PortalSyncedKeySpec.housekeeping}） */
export const PORTAL_SYNC_HOUSEKEEPING_KEYS: ReadonlySet<string> = new Set(
  PORTAL_SYNC_TABLE.filter((spec: PortalSyncedKeySpec) => spec.housekeeping).map(
    (spec) => spec.key,
  ),
);

/** マイリンクで同期するキーか */
export function isPortalSyncedStorageKey(key: string): key is PortalSyncedStorageKey {
  return SPEC_BY_KEY.has(key);
}

/** 同期 JSON での値の縮め方。同期しないキーは undefined */
export function portalSyncCodecOf(key: string): PortalSyncCodec | undefined {
  return SPEC_BY_KEY.get(key)?.codec;
}

/** storage の内容から、同期するキーだけを表の並び順で取り出す（値が undefined のキーは除く） */
export function pickPortalSyncedStorage(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of PORTAL_SYNCED_STORAGE_KEYS) {
    if (data[key] !== undefined) out[key] = data[key];
  }
  return out;
}
