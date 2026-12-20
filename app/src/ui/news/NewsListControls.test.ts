import { describe, expect, it } from 'vitest';
import { messagesForLanguage } from '../../domain/i18n/messages';
import { newsStatusMessage } from './NewsListControls';

describe('newsStatusMessage', () => {
  const t = messagesForLanguage('ja');
  const base = { count: 3, loadError: null, searchKeyword: null, waitingForDates: false };

  it('shows loading, then a failure before anything else', () => {
    expect(newsStatusMessage(t, { ...base, count: null })).toBe(t.common.loading);
    expect(newsStatusMessage(t, { ...base, loadError: '' })).toBe(t.newsPage.loadFailed);
    expect(newsStatusMessage(t, { ...base, loadError: 'サーバーの文言' })).toBe('サーバーの文言');
  });

  it('shows the keyword result, the date hint, or the count', () => {
    expect(newsStatusMessage(t, { ...base, searchKeyword: '試験' })).toBe(
      t.newsPage.keywordResult('試験', 3),
    );
    expect(newsStatusMessage(t, { ...base, waitingForDates: true })).toBe(t.newsPage.dateHint);
    expect(newsStatusMessage(t, base)).toBe(t.newsPage.showingCount(3));
    expect(newsStatusMessage(t, { ...base, count: 0 })).toBe(t.newsPage.emptyPeriod);
  });
});
