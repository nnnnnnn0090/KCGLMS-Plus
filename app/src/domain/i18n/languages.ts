/**
 * 対応している表示言語の一覧と、言語ごとの表示名・ロケールです。
 */

export const APP_LANGUAGES = ['ja', 'en', 'zh', 'zh_TW', 'ko', 'vi', 'ne', 'id', 'th'] as const;

export type AppLanguage = (typeof APP_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: AppLanguage = 'ja';

export const APP_LANGUAGE_LABELS: Record<AppLanguage, string> = {
  ja: '日本語',
  en: 'English',
  zh: '简体中文',
  zh_TW: '繁體中文',
  ko: '한국어',
  vi: 'Tiếng Việt',
  ne: 'नेपाली',
  id: 'Bahasa Indonesia',
  th: 'ไทย',
};

export const APP_LANGUAGE_LOCALES: Record<AppLanguage, string> = {
  ja: 'ja-JP',
  en: 'en-US',
  zh: 'zh-CN',
  zh_TW: 'zh-TW',
  ko: 'ko-KR',
  vi: 'vi-VN',
  ne: 'ne-NP',
  id: 'id-ID',
  th: 'th-TH',
};
