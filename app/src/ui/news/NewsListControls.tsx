/** お知らせ一覧の上の操作: 種類のタブ、期間、全て既読、日付指定の検索、件数の表示。 */

import { useState, type FormEvent } from 'react';
import {
  NEWS_MONTH_DURATIONS,
  type NewsListKey,
  type NewsMonthDuration,
} from '../../domain/portal/news';
import type { I18nMessages } from '../../domain/i18n/messages';
import { useI18n } from '../i18n';

/** 期間の選択（月数か日付指定） */
export type DurationChoice = NewsMonthDuration | 'search';

/** 一覧の種類のタブ（サーバーの key とスター） */
export type KindTab = NewsListKey | 'star';

/** 種類のタブ。キーワード検索の結果を出している間はどれも選ばれていない */
export function NewsKindNav({
  kind,
  active,
  canReply,
  onChoose,
}: {
  kind: KindTab;
  active: boolean;
  canReply: boolean;
  onChoose: (kind: KindTab) => void;
}) {
  const { t } = useI18n();
  const tabs: Array<{ key: KindTab; label: string }> = [
    { key: 'all', label: t.newsPage.kindAll },
    { key: 'important', label: t.newsPage.kindImportant },
    { key: 'deadline', label: t.newsPage.kindDeadline },
    { key: 'notnotice', label: t.newsPage.kindNotNotice },
    { key: 'notice', label: t.newsPage.kindNotice },
    ...(canReply ? [{ key: 'reply' as const, label: t.newsPage.kindReply }] : []),
    { key: 'star', label: t.newsPage.kindStar },
  ];
  return (
    <nav className="p-news-kind-nav" aria-label={t.newsPage.kindAria}>
      {tabs.map((tab) => {
        const on = active && tab.key === kind;
        return (
          <button
            key={tab.key}
            type="button"
            className={`p-news-kind-btn${on ? ' is-active' : ''}`}
            aria-pressed={on}
            onClick={() => onChoose(tab.key)}
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}

/** 期間の選択と「全て既読にする」 */
export function NewsToolbar({
  duration,
  showDuration,
  onDuration,
  markingAllRead,
  onMarkAllRead,
}: {
  duration: DurationChoice;
  showDuration: boolean;
  onDuration: (raw: string) => void;
  markingAllRead: boolean;
  onMarkAllRead: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="p-news-toolbar">
      {showDuration ? (
        <label className="p-news-duration">
          <span>{t.newsPage.durationLabel}</span>
          <select
            className="p-news-select"
            value={String(duration)}
            onChange={(e) => onDuration(e.target.value)}
          >
            {NEWS_MONTH_DURATIONS.map((m) => (
              <option key={m} value={String(m)}>
                {t.newsPage.durationMonths(m)}
              </option>
            ))}
            <option value="search">{t.newsPage.durationDate}</option>
          </select>
        </label>
      ) : null}
      <button
        type="button"
        className="p-news-clear-btn"
        onClick={onMarkAllRead}
        disabled={markingAllRead}
      >
        {t.newsPage.markAllRead}
      </button>
    </div>
  );
}

/** 日付指定の検索。両方そろっていなければ onMissing を呼ぶ */
export function NewsDateSearchForm({
  initialRange,
  onSearch,
  onMissing,
}: {
  initialRange: { from: string; to: string } | null;
  onSearch: (range: { from: string; to: string }) => void;
  onMissing: () => void;
}) {
  const { t } = useI18n();
  const [from, setFrom] = useState(initialRange?.from ?? '');
  const [to, setTo] = useState(initialRange?.to ?? '');
  function submit(e: FormEvent) {
    e.preventDefault();
    if (from && to) onSearch({ from, to });
    else onMissing();
  }
  return (
    <form className="p-news-date-search" onSubmit={submit}>
      <label>
        <span>{t.newsPage.dateFrom}</span>
        <input
          type="datetime-local"
          className="p-news-kw"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
      </label>
      <label>
        <span>{t.newsPage.dateTo}</span>
        <input
          type="datetime-local"
          className="p-news-kw"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </label>
      <button type="submit" className="p-news-clear-btn">
        {t.newsPage.search}
      </button>
    </form>
  );
}

/** 一覧の上に出す一行（読み込み中・失敗・検索結果・件数など） */
export function newsStatusMessage(
  t: I18nMessages,
  s: {
    count: number | null;
    loadError: string | null;
    searchKeyword: string | null;
    waitingForDates: boolean;
  },
): string {
  if (s.count === null) return t.common.loading;
  if (s.loadError !== null) return s.loadError || t.newsPage.loadFailed;
  if (s.searchKeyword !== null) return t.newsPage.keywordResult(s.searchKeyword, s.count);
  if (s.waitingForDates) return t.newsPage.dateHint;
  return s.count > 0 ? t.newsPage.showingCount(s.count) : t.newsPage.emptyPeriod;
}
