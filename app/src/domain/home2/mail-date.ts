/**
 * Web メール（home2）の一覧と本文に出る日時を読み取り、`<time>` の値と画面の表示に変える。
 * 日時は `Mon, 8 Dec 2026 10:00:00 +0900 (JST)` のような形で出ている。
 */

import { localeForLanguage } from '../i18n/messages';
import { type AppLanguage } from '../i18n/languages';

/** RFC 2822 風の日時を読む（末尾の `(JST)` のような注記は外す）。読めなければ NaN */
export function parseHome2MailDateMs(raw: string): number {
  const s = raw
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s*\([^)]*\)\s*$/, '');
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? ms : NaN;
}

/** `<time datetime>` に入れる ISO 形式。読めなければ undefined */
export function home2MailDateTimeIso(raw: string): string | undefined {
  const ms = parseHome2MailDateMs(raw);
  if (!Number.isFinite(ms)) return undefined;
  return new Date(ms).toISOString();
}

/** 画面表示用。パースできないときは元文字列 */
export function formatHome2MailDateForDisplay(raw: string, language: AppLanguage = 'ja'): string {
  const trimmed = raw.replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  const ms = parseHome2MailDateMs(trimmed);
  if (!Number.isFinite(ms)) return trimmed;
  return new Intl.DateTimeFormat(localeForLanguage(language), {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Tokyo',
  }).format(new Date(ms));
}
