/**
 * お知らせの一覧ページ（2026 年 12 月のポータル更新後の形）。
 *
 * - 期間: 最新 6 か月・最新 12 か月・日付指定
 * - 種類: 全て・重要・期限付き・通知以外・通知のみ・スター付き（返信を使える人は返信も）
 * - 全てを検索（キーワードでサーバーを検索）、全て既読にする、スターの付け外し
 * - 手元の絞り込み: 配信元・カテゴリ・重要度・未読のみ・キーワード、拾得物のタブ
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { portalCanAccessNewsReply } from '../../services/portal/api';
import { fetchNewsList, markAllNewsRead, setNewsFavourite } from '../../services/portal/news';
import type { KinoMessagePayload } from '../../domain/portal/messages-home';
import { kinoFromPortalMessage } from '../../domain/portal/messages-pages';
import type { NewsListItem, PortalCapturedMessage } from '../../domain/portal/types';
import {
  DEFAULT_NEWS_MONTH_DURATION,
  filterNewsList,
  isNewsMonthDuration,
  sameNewsListQuery,
  withNewsFavourite,
  type NewsListQuery,
} from '../../domain/portal/news';
import { usePortalMessage } from '../hooks/usePortalMessage';
import { PageShell } from '../layout/PageShell';
import { KinoPanel } from '../home/KinoPanel';
import { NewsList, type NewsListFavouriteControl } from '../home/NewsList';
import { NewsTabs } from '../home/NewsTabs';
import { NewsFilterAside, useNewsLocalFilters } from '../news/NewsFilterAside';
import {
  NewsDateSearchForm,
  NewsKindNav,
  NewsToolbar,
  newsStatusMessage,
  type DurationChoice,
  type KindTab,
} from '../news/NewsListControls';
import { useI18n } from '../i18n';

type DateRange = { from: string; to: string };

/** 一覧の取り方を決める。キーワード検索が最優先、スターは期間を使わない */
function queryFor(
  searchKeyword: string | null,
  kind: KindTab,
  duration: DurationChoice,
  dateRange: DateRange | null,
): NewsListQuery | null {
  if (searchKeyword !== null) return { kind: 'keyword', keyword: searchKeyword };
  if (kind === 'star') return { kind: 'favourites' };
  if (duration === 'search') {
    return dateRange ? { kind: 'date', from: dateRange.from, to: dateRange.to, key: kind } : null;
  }
  return { kind: 'month', months: duration, key: kind };
}

/** 一覧を取る。古い条件の応答は捨てる。reload を呼ぶと同じ条件で取り直す */
function useNewsListFetch(query: NewsListQuery | null) {
  const [items, setItems] = useState<NewsListItem[] | null>(null);
  /** 取れなかったときのポータルの文言（null は失敗していない。空文字は文言なし） */
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const latestQuery = useRef<NewsListQuery | null>(query);
  latestQuery.current = query;

  useEffect(() => {
    setLoadError(null);
    if (!query) {
      setItems([]);
      return;
    }
    let cancelled = false;
    setItems(null);
    void fetchNewsList(query).then((res) => {
      const current = latestQuery.current;
      if (cancelled || !current || !sameNewsListQuery(current, query)) return;
      setItems(res.ok ? res.items : []);
      if (!res.ok) setLoadError(res.message);
    });
    return () => {
      cancelled = true;
    };
  }, [query, reloadTick]);

  const reload = useCallback(() => setReloadTick((n) => n + 1), []);
  return { items, setItems, loadError, reload };
}

/** スターの付け外し。先に画面を変え、失敗したら戻す */
function useFavouriteToggle(
  setItems: (update: (prev: NewsListItem[] | null) => NewsListItem[] | null) => void,
  onFailed: (message: string) => void,
  favouritesOnly: boolean,
): NewsListFavouriteControl {
  const inFavourites = useRef(favouritesOnly);
  inFavourites.current = favouritesOnly;
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
  const onToggle = useCallback(
    (id: string, next: boolean) => {
      setPendingIds((prev) => new Set(prev).add(id));
      setItems((prev) => (prev ? withNewsFavourite(prev, id, next) : prev));
      void setNewsFavourite(id, next).then((res) => {
        setPendingIds((prev) => {
          const rest = new Set(prev);
          rest.delete(id);
          return rest;
        });
        if (res.ok) {
          if (!next && inFavourites.current) {
            setItems((prev) => prev?.filter((item) => String(item.id) !== id) ?? null);
          }
          return;
        }
        setItems((prev) => (prev ? withNewsFavourite(prev, id, !next) : prev));
        onFailed(res.message);
      });
    },
    [setItems, onFailed],
  );
  return useMemo(() => ({ onToggle, pendingIds }), [onToggle, pendingIds]);
}

// ─── コンポーネント ────────────────────────────────────────────────────────

/** お知らせの一覧 */
export function NewsPage() {
  const { t } = useI18n();
  const canReply = useMemo(() => portalCanAccessNewsReply(), []);

  const [kinoData, setKinoData] = useState<KinoMessagePayload | null>(null);
  const [kind, setKind] = useState<KindTab>('all');
  const [duration, setDuration] = useState<DurationChoice>(DEFAULT_NEWS_MONTH_DURATION);
  const [dateRange, setDateRange] = useState<DateRange | null>(null);
  const [searchKeyword, setSearchKeyword] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const local = useNewsLocalFilters();

  const handleMessage = useCallback((msg: PortalCapturedMessage) => {
    const kino = kinoFromPortalMessage(msg);
    if (kino) setKinoData(kino);
  }, []);
  usePortalMessage(handleMessage);

  const query = useMemo(
    () => queryFor(searchKeyword, kind, duration, dateRange),
    [searchKeyword, kind, duration, dateRange],
  );
  const { items, setItems, loadError, reload } = useNewsListFetch(query);
  const onStarFailed = useCallback(
    (message: string) => setNotice(message || t.newsPage.starFailed),
    [t],
  );
  const favourites = useFavouriteToggle(setItems, onStarFailed, query?.kind === 'favourites');

  async function handleMarkAllRead() {
    if (markingAllRead || !window.confirm(t.newsPage.markAllReadConfirm)) return;
    setMarkingAllRead(true);
    const res = await markAllNewsRead();
    setMarkingAllRead(false);
    setNotice(res.ok ? t.newsPage.markAllReadDone : res.message || t.newsPage.markAllReadFailed);
    if (res.ok) reload();
  }

  function chooseKind(next: KindTab) {
    setSearchKeyword(null);
    setKind(next);
  }

  function chooseDuration(raw: string) {
    setSearchKeyword(null);
    const n = Number(raw);
    if (raw === 'search') {
      setDuration('search');
      setDateRange(null);
    } else if (isNewsMonthDuration(n)) setDuration(n);
  }

  const list = useMemo(
    () => (items ? filterNewsList(items, local.filters) : []),
    [items, local.filters],
  );

  const byPeriod = kind !== 'star' && searchKeyword === null;
  const statusMsg = newsStatusMessage(t, {
    count: items?.length ?? null,
    loadError,
    searchKeyword,
    waitingForDates: byPeriod && duration === 'search' && !dateRange,
  });

  return (
    <PageShell variant="news" title={t.newsPage.title}>
      <KinoPanel data={kinoData} />

      <div className="p-news-page">
        <div className="p-news-primary">
          <NewsKindNav
            kind={kind}
            active={searchKeyword === null}
            canReply={canReply}
            onChoose={chooseKind}
          />

          <NewsToolbar
            duration={duration}
            showDuration={byPeriod}
            onDuration={chooseDuration}
            markingAllRead={markingAllRead}
            onMarkAllRead={() => void handleMarkAllRead()}
          />

          {byPeriod && duration === 'search' ? (
            <NewsDateSearchForm
              initialRange={dateRange}
              onSearch={(range) => {
                setNotice('');
                setDateRange(range);
              }}
              onMissing={() => setNotice(t.newsPage.dateRequired)}
            />
          ) : null}

          {notice ? (
            <p className="p-news-notice" role="status">
              {notice}
            </p>
          ) : null}
          <p className="p-news-status-msg">{statusMsg}</p>

          <section className="p-panel">
            <span className="p-panel-head">{t.newsPage.title}</span>
            <NewsTabs
              activeTab={local.filters.tab}
              generalLabel={t.newsPage.generalTab}
              lostPropertyLabel={t.newsPage.lostPropertyTab}
              onChange={local.setTab}
            />
            <div className="p-panel-body" id="p-news-page-list">
              {items === null ? (
                <p className="p-empty">{t.common.loading}</p>
              ) : loadError !== null || !query ? (
                <p className="p-empty">{statusMsg}</p>
              ) : (
                <NewsList
                  items={list}
                  emptyMsg={items.length ? t.newsPage.emptyFiltered : statusMsg}
                  favourites={favourites}
                />
              )}
            </div>
          </section>
        </div>

        <NewsFilterAside
          local={local}
          searchActive={searchKeyword !== null}
          onSearch={(kw) => {
            setNotice('');
            setSearchKeyword(kw);
          }}
          onSearchBack={() => setSearchKeyword(null)}
        />
      </div>
    </PageShell>
  );
}
