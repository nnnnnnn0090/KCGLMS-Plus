/**
 * 選べる表示言語の一覧と、言語ごとの表示名・ロケール。
 */

export const APP_LANGUAGES = ['ja', 'en', 'zh', 'zh_TW', 'ko', 'vi', 'ne', 'id', 'th'] as const;

/** 表示言語（{@link APP_LANGUAGES} のどれか） */
export type AppLanguage = (typeof APP_LANGUAGES)[number];

/** 言語が決まらないときの表示言語 */
export const DEFAULT_LANGUAGE: AppLanguage = 'ja';

/** 言語を選ぶ欄に出す名前（その言語自身での書き方） */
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

/** 日付や数の書き方に使うロケール */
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
