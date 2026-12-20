/**
 * 設定パネルで変えられる項目の表。
 *
 * 項目を足すときは {@link Settings} に型を、{@link SETTING_SPECS} に保存先と読み方を足す
 * （どちらかが欠けると型エラーになる）。既定値・storage キーとの対応・保存済みの値の読み方は、
 * すべてこの表から作る。マイリンクで同期するかどうかは、
 * `contract/portal-synced-storage.ts` の表で決める。
 */

import { SK } from '../../contract/storage-keys';
import { parseCalendarWeekStart, type CalendarWeekStart } from '../calendar/dates';
import { DEFAULT_LANGUAGE, type AppLanguage } from '../i18n/languages';
import { normalizeLanguage } from '../i18n/messages';
import {
  parseCustomThemeCollection,
  type StoredCustomThemeCollection,
} from '../themes/custom-themes';
import { DEFAULT_THEME } from '../themes/definitions';
import { DEFAULT_UI_FONT, normalizeUiFont, type UiFont } from './ui-font';

/** 設定パネルの項目 */
export interface Settings {
  /** 色のテーマ（組み込みテーマの名前か、自作テーマの ID） */
  theme: string;
  /** ヘッダーの氏名を隠す */
  hideProfileName: boolean;
  /** 授業カレンダーにマスコットを出す */
  showKogiCalMascot: boolean;
  /** ホームの右下にキャラクターを出す */
  showHomeCornerCharacter: boolean;
  /** ホームの King LMS 課題カレンダーを出さない */
  hideAssignmentCalendar: boolean;
  /** ホームの King LMS メッセージのパネルを出さない */
  hideKingLmsMessages: boolean;
  /** ポータルを開いたとき、裏のタブで課題を取り込む */
  autoSyncKingLmsAssignments: boolean;
  /** ポータルを開いたとき、裏のタブでメッセージを取り込む */
  autoSyncKingLmsMessages: boolean;
  /** Web メール（home2）を拡張機能の画面で開く */
  home2WebMailOverlay: boolean;
  /** キャンパスプラン（cplan）を拡張機能の画面で開く */
  cplanOverlay: boolean;
  /** カレンダーの週の始まり */
  calendarWeekStart: CalendarWeekStart;
  /** 拡張機能の表示言語 */
  language: AppLanguage;
  /** 拡張機能のフォント */
  font: UiFont;
}

/** 1 項目の保存先と読み方 */
interface SettingSpec<T> {
  /** 保存先の storage キー */
  key: string;
  /** 保存されていないときの値（`read(undefined)` と同じになる） */
  fallback: T;
  /** 保存されている値を読む。未設定・壊れた値は既定に寄せる */
  read: (raw: unknown) => T;
}

/** 既定でオフのスイッチ。値が入っていればその真偽で読む */
function readSwitchDefaultOff(raw: unknown): boolean {
  return Boolean(raw);
}

/** 既定でオンのスイッチ。false が保存されているときだけオフ */
function readSwitchDefaultOn(raw: unknown): boolean {
  return raw !== false;
}

/** テーマの参照（組み込みテーマ名か自作テーマの ID）。空・文字列でない値は既定のテーマ */
function readThemeRef(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return DEFAULT_THEME;
  return raw.trim();
}

/** 設定項目ごとの保存先と読み方 */
export const SETTING_SPECS = {
  theme: { key: SK.theme, fallback: DEFAULT_THEME, read: readThemeRef },
  hideProfileName: { key: SK.hideProfileName, fallback: false, read: readSwitchDefaultOff },
  showKogiCalMascot: { key: SK.showKogiCalMascot, fallback: false, read: readSwitchDefaultOff },
  showHomeCornerCharacter: {
    key: SK.showHomeCornerCharacter,
    fallback: false,
    read: readSwitchDefaultOff,
  },
  hideAssignmentCalendar: {
    key: SK.hideAssignmentCalendar,
    fallback: false,
    read: readSwitchDefaultOff,
  },
  hideKingLmsMessages: { key: SK.hideKingLmsMessages, fallback: false, read: readSwitchDefaultOff },
  autoSyncKingLmsAssignments: {
    key: SK.autoSyncKingLmsAssignments,
    fallback: false,
    read: readSwitchDefaultOff,
  },
  autoSyncKingLmsMessages: {
    key: SK.autoSyncKingLmsMessages,
    fallback: false,
    read: readSwitchDefaultOff,
  },
  home2WebMailOverlay: { key: SK.home2WebMailOverlay, fallback: true, read: readSwitchDefaultOn },
  cplanOverlay: { key: SK.cplanOverlay, fallback: true, read: readSwitchDefaultOn },
  calendarWeekStart: {
    key: SK.calendarWeekStart,
    fallback: 'monday',
    read: parseCalendarWeekStart,
  },
  language: {
    key: SK.language,
    fallback: DEFAULT_LANGUAGE,
    read: (raw) => normalizeLanguage(raw ?? DEFAULT_LANGUAGE),
  },
  font: { key: SK.font, fallback: DEFAULT_UI_FONT, read: normalizeUiFont },
} satisfies { [K in keyof Settings]: SettingSpec<Settings[K]> };

/** 設定項目の名前（表の並び順） */
export const SETTING_NAMES = Object.keys(SETTING_SPECS) as (keyof Settings)[];

/** 設定項目ごとの storage キー */
export const SETTING_STORAGE_KEYS = Object.fromEntries(
  SETTING_NAMES.map((name) => [name, SETTING_SPECS[name].key]),
) as { readonly [K in keyof Settings]: string };

/** 既定の設定（何も保存されていないとき） */
export const DEFAULT_SETTINGS: Settings = Object.fromEntries(
  SETTING_NAMES.map((name) => [name, SETTING_SPECS[name].fallback]),
) as unknown as Settings;

/** storage の内容（キー → 値）から設定を読む */
export function settingsFromStorage(storage: Record<string, unknown>): Settings {
  return Object.fromEntries(
    SETTING_NAMES.map((name) => [name, SETTING_SPECS[name].read(storage[SETTING_SPECS[name].key])]),
  ) as unknown as Settings;
}

/** 設定を storage の形（キー → 値）にする */
export function settingsToStorage(settings: Settings): Record<string, unknown> {
  return Object.fromEntries(SETTING_NAMES.map((name) => [SETTING_SPECS[name].key, settings[name]]));
}

/** 選んでいるテーマと、利用者が作ったテーマ */
export interface ThemeChoice {
  /** 組み込みテーマ名か自作テーマの ID */
  theme: string;
  /** 利用者が作ったテーマ */
  customThemes: StoredCustomThemeCollection;
}

/** {@link themeChoiceFromStorage} が読む storage キー（storage.get にまとめて渡す） */
export const THEME_CHOICE_KEYS = [SK.theme, SK.customThemes] as const;

/** storage の内容から、選んでいるテーマと自作テーマを読む */
export function themeChoiceFromStorage(storage: Record<string, unknown>): ThemeChoice {
  return {
    theme: SETTING_SPECS.theme.read(storage[SK.theme]),
    customThemes: parseCustomThemeCollection(storage[SK.customThemes]),
  };
}
