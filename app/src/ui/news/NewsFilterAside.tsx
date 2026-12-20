/**
 * お知らせ一覧の右側の欄: 全てを検索（サーバーを検索）と、手元の絞り込み
 * （配信元・カテゴリ・重要度・未読のみ・キーワード）。
 */

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { NewsTab } from '../home/NewsTabs';
import { localizedBilingualLabel, type NewsLocalFilters } from '../../domain/portal/news';
import {
  parsePortalNewsListFilters,
  type ParsedNewsListFilters,
} from '../../domain/portal/news-list-filters';
import { TIMING } from '../../contract/timing';
import { useI18n } from '../i18n';

function toggleInSet(prev: ReadonlySet<string>, value: string): Set<string> {
  const next = new Set(prev);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

/** ポータルの「絞り込み条件」は後から描かれることがあるので、選択肢がそろうまで数回読み直す */
function usePortalFilterOptions(): ParsedNewsListFilters {
  const [options, setOptions] = useState<ParsedNewsListFilters>(() => parsePortalNewsListFilters());
  useEffect(() => {
    let cancelled = false;
    let timeoutId = 0;
    let tries = 0;
    function schedule() {
      if (cancelled) return;
      const parsed = parsePortalNewsListFilters();
      setOptions(parsed);
      tries++;
      const done =
        (parsed.senders.length > 0 && parsed.categories.length > 0) ||
        tries >= TIMING.newsSenderPollMaxAttempts;
      if (!done) timeoutId = window.setTimeout(schedule, TIMING.newsSenderPollMs);
    }
    schedule();
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, []);
  return options;
}

export interface NewsLocalFilterControls {
  filters: NewsLocalFilters;
  setTab: (tab: NewsTab) => void;
  toggleSender: (value: string) => void;
  toggleCategory: (value: string) => void;
  toggleImportance: (value: string) => void;
  setUnreadOnly: (on: boolean) => void;
  setKeyword: (keyword: string) => void;
  clear: () => void;
}

/** 手元の絞り込みの状態 */
export function useNewsLocalFilters(): NewsLocalFilterControls {
  const [tab, setTab] = useState<NewsTab>('general');
  const [senders, setSenders] = useState<ReadonlySet<string>>(new Set());
  const [categories, setCategories] = useState<ReadonlySet<string>>(new Set());
  const [importances, setImportances] = useState<ReadonlySet<string>>(new Set());
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [keyword, setKeyword] = useState('');

  const clear = useCallback(() => {
    setSenders(new Set());
    setCategories(new Set());
    setImportances(new Set());
    setUnreadOnly(false);
    setKeyword('');
  }, []);

  const filters = useMemo(
    () => ({ tab, senders, categories, importances, unreadOnly, keyword }),
    [tab, senders, categories, importances, unreadOnly, keyword],
  );

  return {
    filters,
    setTab,
    toggleSender: (v) => setSenders((prev) => toggleInSet(prev, v)),
    toggleCategory: (v) => setCategories((prev) => toggleInSet(prev, v)),
    toggleImportance: (v) => setImportances((prev) => toggleInSet(prev, v)),
    setUnreadOnly,
    setKeyword,
    clear,
  };
}

/** 重要度の選択肢。ポータルにあればその値を、なければ決まった 3 つを、訳した名前で出す */
function importanceOptions(
  parsed: ParsedNewsListFilters,
  labels: { normal: string; important: string; urgent: string },
): Array<{ value: string; label: string }> {
  const byCode: Record<string, string> = {
    '01': labels.normal,
    '02': labels.important,
    '03': labels.urgent,
  };
  const values = parsed.importances.length
    ? parsed.importances.map((o) => o.value)
    : Object.keys(byCode);
  return values.map((value) => ({ value, label: byCode[value] ?? value }));
}

function FilterChecklist({
  title,
  idPrefix,
  options,
  checked,
  onToggle,
  hint,
}: {
  title: string;
  idPrefix: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  checked: ReadonlySet<string>;
  onToggle: (value: string) => void;
  hint?: string;
}) {
  if (options.length === 0) return null;
  return (
    <div className="p-news-mat">
      <h3>{title}</h3>
      <ul className="p-news-checklist">
        {options.map((o, i) => (
          <li key={`${o.value}\t${i}`}>
            <input
              type="checkbox"
              id={`${idPrefix}-${i}`}
              checked={checked.has(o.value)}
              onChange={() => onToggle(o.value)}
            />
            <label htmlFor={`${idPrefix}-${i}`}>{o.label}</label>
          </li>
        ))}
      </ul>
      {hint ? <p className="p-news-mat-hint">{hint}</p> : null}
    </div>
  );
}

/** 全てを検索の欄 */
function SearchAllForm({
  active,
  onSearch,
  onBack,
}: {
  active: boolean;
  onSearch: (keyword: string) => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const [input, setInput] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const kw = input.trim();
    if (kw) onSearch(kw);
  }
  return (
    <div className="p-news-mat">
      <h3>{t.newsPage.searchAll}</h3>
      <form className="p-news-search-all" onSubmit={submit}>
        <input
          type="search"
          className="p-news-kw"
          placeholder={t.newsPage.searchAllPlaceholder}
          autoComplete="off"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" className="p-news-clear-btn">
          {t.newsPage.search}
        </button>
      </form>
      {active ? (
        <button
          type="button"
          className="p-news-link-btn"
          onClick={() => {
            setInput('');
            onBack();
          }}
        >
          {t.newsPage.backToList}
        </button>
      ) : null}
    </div>
  );
}

/** 右側の欄 */
export function NewsFilterAside({
  local,
  searchActive,
  onSearch,
  onSearchBack,
}: {
  local: NewsLocalFilterControls;
  searchActive: boolean;
  onSearch: (keyword: string) => void;
  onSearchBack: () => void;
}) {
  const { t, language } = useI18n();
  const options = usePortalFilterOptions();
  const { filters } = local;
  return (
    <aside className="p-news-aside" aria-label={t.newsPage.filterAria}>
      <SearchAllForm active={searchActive} onSearch={onSearch} onBack={onSearchBack} />

      <h2 className="p-news-filter-page-title">{t.newsPage.filterTitle}</h2>

      <FilterChecklist
        title={t.newsPage.senderFilter}
        idPrefix="p-nfs"
        options={options.senders}
        checked={filters.senders}
        onToggle={local.toggleSender}
        hint={t.newsPage.senderHint}
      />

      <FilterChecklist
        title={t.newsPage.categoryFilter}
        idPrefix="p-nfc"
        options={options.categories.map((c) => ({
          value: c.value,
          label: localizedBilingualLabel(c.label, language),
        }))}
        checked={filters.categories}
        onToggle={local.toggleCategory}
      />

      <FilterChecklist
        title={t.newsPage.importanceFilter}
        idPrefix="p-nfi"
        options={importanceOptions(options, t.newsPage.importanceLabels)}
        checked={filters.importances}
        onToggle={local.toggleImportance}
      />

      <div className="p-news-mat">
        <ul className="p-news-checklist">
          <li>
            <input
              type="checkbox"
              id="p-nf-unread"
              checked={filters.unreadOnly}
              onChange={(e) => local.setUnreadOnly(e.target.checked)}
            />
            <label htmlFor="p-nf-unread">{t.newsPage.unreadOnly}</label>
          </li>
        </ul>
      </div>

      <div className="p-news-mat">
        <h3>{t.newsPage.keyword}</h3>
        <input
          type="search"
          className="p-news-kw"
          placeholder={t.newsPage.keywordPlaceholder}
          autoComplete="off"
          value={filters.keyword}
          onChange={(e) => local.setKeyword(e.target.value)}
        />
      </div>

      <div className="p-news-clear">
        <button type="button" className="p-news-clear-btn" onClick={local.clear}>
          {t.newsPage.clear}
        </button>
      </div>
    </aside>
  );
}
