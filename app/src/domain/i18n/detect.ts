import { APP_LANGUAGES, DEFAULT_LANGUAGE, type AppLanguage } from './languages';

/** 前方一致で判定する言語タグ。上から順に見る（繁体字は zh より先に完全一致で拾う）。 */
const LANGUAGE_TAG_PREFIXES: ReadonlyArray<readonly [string, AppLanguage]> = [
  ['ja', 'ja'],
  ['en', 'en'],
  ['zh', 'zh'],
  ['ko', 'ko'],
  ['vi', 'vi'],
  ['ne', 'ne'],
  ['id', 'id'],
  ['th', 'th'],
];

const TRADITIONAL_CHINESE_TAGS = new Set(['zh-tw', 'zh-hk', 'zh-hant']);

function languageForTag(raw: unknown): AppLanguage | null {
  const tag = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (!tag) return null;
  if (TRADITIONAL_CHINESE_TAGS.has(tag)) return 'zh_TW';
  for (const [prefix, language] of LANGUAGE_TAG_PREFIXES) {
    if (tag.startsWith(prefix)) return language;
  }
  return null;
}

/** 初回インストール時: ブラウザの言語から UI の言語を推定する */
export function detectDefaultLanguage(): AppLanguage {
  try {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const raw of langs) {
      const language = languageForTag(raw);
      if (language) return language;
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_LANGUAGE;
}

/** `document.documentElement.lang` に入れる BCP 47 タグ */
export function documentElementLangForLanguage(language: AppLanguage): string {
  return language === 'zh_TW' ? 'zh-Hant' : language.replace('_', '-');
}

export function isAppLanguage(value: string): value is AppLanguage {
  return (APP_LANGUAGES as readonly string[]).includes(value);
}
