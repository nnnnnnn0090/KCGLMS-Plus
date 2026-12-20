/**
 * お知らせの一覧（ホームのパネル用）。
 * ポータルと同じく、重要度（重要・緊急）、期限、返信可、カテゴリの色、添付ファイルの印を出す。
 */

import type { CSSProperties } from 'react';
import { portalDateDisplay } from '../../domain/portal/date-display';
import type { NewsListItem } from '../../domain/portal/types';
import {
  isNewsDeadlineEnded,
  isNewsFavourite,
  isNewsReplyable,
  isNewsUnread,
  localizedBilingualLabel,
  newsCategoryColor,
  newsDeadlineLabel,
  newsHasAttachment,
  newsHasUnreadReply,
  newsDetailHref,
  newsImportance,
} from '../../domain/portal/news';
import { useI18n } from '../i18n';

/** 一覧の各行にスターの切り替えを付けるとき */
export interface NewsListFavouriteControl {
  /** スターを切り替える（next が付けた後の状態） */
  onToggle: (id: string, next: boolean) => void;
  /** 切り替え中の id（二重押しを防ぐ） */
  pendingIds: ReadonlySet<string>;
}

interface NewsListProps {
  items: NewsListItem[];
  emptyMsg?: string;
  /** 指定すると、各行にスターのボタンを出す（お知らせ一覧） */
  favourites?: NewsListFavouriteControl;
}

/** スターのボタン（リンクの外に置き、押してもお知らせを開かない） */
function NewsFavouriteButton({
  item,
  control,
}: {
  item: NewsListItem;
  control: NewsListFavouriteControl;
}) {
  const { t } = useI18n();
  if (item.id == null) return null;
  const id = String(item.id);
  const on = isNewsFavourite(item);
  const label = on ? t.newsList.removeStar : t.newsList.addStar;
  return (
    <button
      type="button"
      className={`p-news-star${on ? ' is-on' : ''}`}
      aria-pressed={on}
      aria-label={label}
      title={label}
      disabled={control.pendingIds.has(id)}
      onClick={() => control.onToggle(id, !on)}
    >
      <span aria-hidden="true">{on ? '★' : '☆'}</span>
    </button>
  );
}

/** ポータルのカテゴリ色を、テーマの文字色と混ぜて使うための変数にする */
function newsCategoryStyle(color: string | undefined): CSSProperties | undefined {
  return color ? ({ '--p-news-cat': color } as CSSProperties) : undefined;
}

/** 重要度の印（コードは固定なので、ポータルの日本語の表示名ではなく訳を出す） */
function NewsImportanceBadge({ item }: { item: NewsListItem }) {
  const { t } = useI18n();
  const level = newsImportance(item);
  if (level === 'normal') return null;
  const label = level === 'urgent' ? t.newsList.urgent : t.newsList.important;
  return (
    <span className={`p-news-urgent-badge p-news-importance-${level}`} aria-hidden="true">
      {label}
    </span>
  );
}

/** 期限の印（`【期限：…】`）。終わったものは薄く出す */
export function NewsDeadline({ item }: { item: NewsListItem }) {
  const label = newsDeadlineLabel(item);
  if (!label) return null;
  return (
    <span className={`p-news-deadline${isNewsDeadlineEnded(item) ? ' is-ended' : ''}`}>
      {label}
    </span>
  );
}

/** お知らせの一覧 */
export function NewsList({ items, emptyMsg, favourites }: NewsListProps) {
  const { t, language } = useI18n();
  const filtered = items.filter((i) => i.title);

  if (filtered.length === 0) {
    return <p className="p-empty">{emptyMsg ?? t.newsList.empty}</p>;
  }

  return (
    <>
      {filtered.map((item) => {
        const unread = isNewsUnread(item);
        const isNew = String(item.newFlg) === '1';
        const id = item.id;
        const key = id != null ? String(id) : `${item.title}-${item.newsDate}`;
        const href = id != null ? newsDetailHref(String(id)) : '#';
        const categoryColor = newsCategoryColor(item);
        return (
          <article
            key={key}
            className={`p-news${unread ? ' p-news-unread' : ''}${favourites ? ' has-star' : ''}`}
          >
            <a className="p-news-link" href={href}>
              <div className="p-news-meta-row">
                <div className="p-news-date-line">
                  <time dateTime={item.newsDate != null ? String(item.newsDate) : undefined}>
                    {portalDateDisplay(item.newsDate)}
                  </time>
                  <NewsImportanceBadge item={item} />
                  {isNewsReplyable(item) ? (
                    <span className="p-news-reply-badge">{t.newsList.replyable}</span>
                  ) : null}
                  {newsHasUnreadReply(item) ? (
                    <span className="p-news-reply-badge is-unread">{t.newsList.unreadReply}</span>
                  ) : null}
                </div>
              </div>
              <span className="p-news-title-line">
                <NewsDeadline item={item} />
                <span className="p-news-title">{item.title}</span>
                {newsHasAttachment(item) ? (
                  <span className="p-news-attach-mark" title={t.newsList.attachment}>
                    <span className="p-visually-hidden">{t.newsList.attachment}</span>
                  </span>
                ) : null}
                {isNew && (
                  <span className="p-news-new-badge" aria-hidden="true">
                    NEW
                  </span>
                )}
              </span>
              <span className="p-news-meta">
                {item.sender ?? ''} ·{' '}
                <span
                  className={`p-news-category${categoryColor ? ' has-color' : ''}`}
                  style={newsCategoryStyle(categoryColor)}
                >
                  {localizedBilingualLabel(String(item.category ?? ''), language)}
                </span>
              </span>
            </a>
            {favourites ? <NewsFavouriteButton item={item} control={favourites} /> : null}
          </article>
        );
      })}
    </>
  );
}
