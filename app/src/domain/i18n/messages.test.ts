import { describe, expect, it } from 'vitest';
import { APP_LANGUAGES, DEFAULT_LANGUAGE } from './languages';
import { messagesForLanguage, popupMessagesForLanguage } from './messages';

describe('popupMessagesForLanguage', () => {
  it.each(APP_LANGUAGES)('matches the settings language and formats versions for %s', (lang) => {
    const popup = popupMessagesForLanguage(lang);
    const version = '12.3.4';
    expect(popup.version(version)).toBe(messagesForLanguage(lang).settings.version(version));
    expect(popup.updateAvailable(version)).toContain(version);
  });

  it('uses the default language for unknown or missing settings', () => {
    const fallback = popupMessagesForLanguage(DEFAULT_LANGUAGE);
    expect(popupMessagesForLanguage('unknown')).toBe(fallback);
    expect(popupMessagesForLanguage(undefined)).toBe(fallback);
  });
});
