/** お知らせの詳細の見出し、お知らせ欄、掲載情報、本文。 */

import type { ReactNode } from 'react';
import { PORTAL_PAGE_PATHS } from '../../contract/api-paths';
import { portalDateDisplay } from '../../domain/portal/date-display';
import { localizedBilingualLabel, type NewsDetail } from '../../domain/portal/news';
import type { I18nMessages } from '../../domain/i18n/messages';
import {
  formatMessageBody,
  looksLikeHtml,
  sanitizeHostHtml,
  sanitizeRichTextHtml,
} from '../../lib/dom';
import { NewsDeadline } from '../home/NewsList';
import { useI18n } from '../i18n';

interface MetaRow {
  key: string;
  val: ReactNode;
}

/** 掲載日・期限・送信者・分類などのうち、値のあるものだけを返す */
function detailMetaRows(detail: NewsDetail, t: I18nMessages, language: string): MetaRow[] {
  const posted = portalDateDisplay(detail.newsDate);
  const until = portalDateDisplay(detail.displayPeriod);
  return [
    {
      key: t.detailPage.postedAt,
      val: until ? t.detailPage.postedRange(posted, until) : posted,
    },
    {
      key: t.detailPage.deadline,
      val: detail.deadline ? <NewsDeadline item={detail} /> : '',
    },
    { key: t.detailPage.sender, val: detail.sender },
    { key: t.detailPage.category, val: localizedBilingualLabel(detail.category, language) },
    { key: t.detailPage.department, val: detail.haishinBusho },
  ].filter((r) => r.val);
}

/** 掲載情報の欄の中身 */
export function DetailMetaBody({ detail }: { detail: NewsDetail | null }) {
  const { t, language } = useI18n();
  if (!detail) return <p className="p-empty">{t.common.loading}</p>;
  const metaRows = detailMetaRows(detail, t, language);
  if (metaRows.length === 0) return <p className="p-empty">{t.common.noInfo}</p>;
  return (
    <div className="p-news-detail-meta-grid">
      {metaRows.map((r) => (
        <div key={r.key} className="p-news-detail-meta-row">
          <span className="p-news-detail-meta-k">{r.key}</span>
          <span className="p-news-detail-meta-v">{r.val}</span>
        </div>
      ))}
    </div>
  );
}

/** 本文の HTML（エディタの本文 → HTML の本文 → テキストの本文の順） */
function detailBodyHtml(detail: NewsDetail): string {
  if (detail.naiyoHtml) return sanitizeRichTextHtml(detail.naiyoHtml);
  return looksLikeHtml(detail.naiyo)
    ? sanitizeHostHtml(detail.naiyo)
    : formatMessageBody(detail.naiyo);
}

/** 見出し（期限、件名、スター） */
export function DetailHead({
  detail,
  loadFailed,
  starBusy,
  onToggleStar,
}: {
  detail: NewsDetail | null;
  loadFailed: boolean;
  starBusy: boolean;
  onToggleStar: () => void;
}) {
  const { t } = useI18n();
  const fallback = loadFailed ? t.detailPage.fallbackTitle : t.common.loading;
  const title = detail ? detail.title || t.detailPage.fallbackTitle : fallback;
  const starLabel = detail?.favourite ? t.newsList.removeStar : t.newsList.addStar;
  return (
    <div className="p-main-head">
      <div className="p-news-detail-head-block">
        <a className="p-news-detail-back" href={PORTAL_PAGE_PATHS.newsList}>
          {t.detailPage.backToList}
        </a>
        <h1 className="p-news-detail-title">
          {detail ? <NewsDeadline item={detail} /> : null}
          {title}
          {detail ? (
            <button
              type="button"
              className={`p-news-star p-news-detail-star${detail.favourite ? ' is-on' : ''}`}
              aria-pressed={detail.favourite}
              aria-label={starLabel}
              title={starLabel}
              disabled={starBusy}
              onClick={onToggleStar}
            >
              <span aria-hidden="true">{detail.favourite ? '★' : '☆'}</span>
            </button>
          ) : null}
        </h1>
      </div>
    </div>
  );
}

/** 読み込みの失敗、削除済み、掲載期限切れ、操作の結果のお知らせ */
export function DetailNotices({
  detail,
  loadFailed,
  notice,
}: {
  detail: NewsDetail | null;
  loadFailed: boolean;
  notice: string;
}) {
  const { t } = useI18n();
  const items: { text: string; role: 'status' | 'alert' }[] = [];
  if (notice) items.push({ text: notice, role: 'status' });
  if (loadFailed && !detail) items.push({ text: t.detailPage.loadFailed, role: 'alert' });
  if (detail?.deleted) items.push({ text: t.detailPage.deletedNotice, role: 'status' });
  else if (detail?.displayPeriodExpired) {
    items.push({ text: t.detailPage.expiredNotice, role: 'status' });
  }
  return (
    <>
      {items.map((item) => (
        <p key={item.text} className="p-news-notice" role={item.role}>
          {item.text}
        </p>
      ))}
    </>
  );
}

/** 本文の欄 */
export function DetailBodyPanel({
  detail,
  loadFailed,
}: {
  detail: NewsDetail | null;
  loadFailed: boolean;
}) {
  const { t } = useI18n();
  return (
    <section className="p-panel p-panel-kino">
      <span className="p-panel-head">{t.detailPage.body}</span>
      <div id="p-news-detail-body" className="p-panel-body p-kino-message">
        {detail ? (
          <div
            className={detail.naiyoHtml ? 'p-news-rich-text' : undefined}
            dangerouslySetInnerHTML={{ __html: detailBodyHtml(detail) }}
          />
        ) : (
          <p className="p-empty">{loadFailed ? t.detailPage.loadFailed : t.common.loading}</p>
        )}
      </div>
    </section>
  );
}
