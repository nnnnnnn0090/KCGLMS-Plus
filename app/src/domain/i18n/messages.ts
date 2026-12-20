/** 表示言語ごとの文言を引く入口。 */

import { enMessages, enPopupMessages } from './locales/en';
import { idMessages, idPopupMessages } from './locales/id';
import { jaMessages, jaPopupMessages } from './locales/ja';
import { koMessages, koPopupMessages } from './locales/ko';
import { neMessages, nePopupMessages } from './locales/ne';
import { thMessages, thPopupMessages } from './locales/th';
import { viMessages, viPopupMessages } from './locales/vi';
import { zhMessages, zhPopupMessages } from './locales/zh';
import { zhTWMessages, zhTWPopupMessages } from './locales/zh-TW';
import {
  APP_LANGUAGES,
  APP_LANGUAGE_LOCALES,
  DEFAULT_LANGUAGE,
  type AppLanguage,
} from './languages';

const messagesByLanguage: Record<AppLanguage, typeof jaMessages> = {
  ja: jaMessages,
  en: enMessages,
  zh: zhMessages,
  zh_TW: zhTWMessages,
  ko: koMessages,
  vi: viMessages,
  ne: neMessages,
  id: idMessages,
  th: thMessages,
};

// ポップアップのビルドからポータル用の文言を除けるよう、言語ごとの対応表も別にする。
const popupMessagesByLanguage: Record<AppLanguage, typeof jaPopupMessages> = {
  ja: jaPopupMessages,
  en: enPopupMessages,
  zh: zhPopupMessages,
  zh_TW: zhTWPopupMessages,
  ko: koPopupMessages,
  vi: viPopupMessages,
  ne: nePopupMessages,
  id: idPopupMessages,
  th: thPopupMessages,
};

/** 画面の文言の一式（日本語の文言と同じ形） */
export type I18nMessages = typeof jaMessages;

/** 保存された値などを表示言語として読む。知らない値は既定の言語 */
export function normalizeLanguage(value: unknown): AppLanguage {
  return typeof value === 'string' && (APP_LANGUAGES as readonly string[]).includes(value)
    ? (value as AppLanguage)
    : DEFAULT_LANGUAGE;
}

/** その言語の文言の一式 */
export function messagesForLanguage(language: unknown): I18nMessages {
  return messagesByLanguage[normalizeLanguage(language)];
}

/** ツールバーのポップアップで使う文言 */
export function popupMessagesForLanguage(language: unknown): typeof jaPopupMessages {
  return popupMessagesByLanguage[normalizeLanguage(language)];
}

/** その言語のロケール（`Intl` に渡す） */
export function localeForLanguage(language: unknown): string {
  return APP_LANGUAGE_LOCALES[normalizeLanguage(language)];
}

/** テーマの表示名。日本語、または翻訳がないときは fallback（日本語の名前） */
export function themeDisplayName(themeKey: string, fallback: string, language: unknown): string {
  const lang = normalizeLanguage(language);
  if (lang === 'ja') return fallback;
  return messagesByLanguage[lang].themeNames[themeKey] ?? fallback;
}
