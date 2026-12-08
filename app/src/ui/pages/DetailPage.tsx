/**
 * お知らせの詳細ページ。本文、掲載の情報、添付ファイルを出す。
 * 添付ファイルは元のページ（Knockout）の仕組みでしか開けないので、
 * 元のページにある同じ名前のリンクを代わりに押す。
 */

import { useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import { urls } from '../../services/portal/api';
import { pageFetch } from '../../services/portal/page-fetch';
import type { PortalCapturedMessage } from '../../domain/portal/types';
import { usePortalMessage } from '../hooks/usePortalMessage';
import {
  type NewsDetailPayload,
  reduceNewsDetailPortalMessage,
} from '../../domain/portal/messages-pages';
import { formatMessageBody } from '../../lib/dom';
import { PageShell } from '../layout/PageShell';
import { useI18n } from '../i18n';
import { type I18nMessages } from '../../domain/i18n/messages';

// ─── 型 ───────────────────────────────────────────────────────────────────

type NewsDetail = NewsDetailPayload;

interface DetailPageProps {
  newsDetailId: string;
}

// ─── 添付ファイル ──────────────────────────────────────────────────────────

/** ポータル元 DOM の添付ファイルリンクをファイル名で検索する（Knockout バインドが本体） */
function findPortalAttachmentLink(filename: string): HTMLAnchorElement | null {
  const want = String(filename).replace(/\s+/g, ' ').trim();
  if (!want) return null;
  return (
    [
      ...document.querySelectorAll<HTMLAnchorElement>(
        '.attachments ul.fileList a, ul.fileList li a',
      ),
    ]
      .filter((el) => !el.closest('#portal-overlay'))
      .find((a) => {
        const span = a.querySelector('[data-bind*="filename"]');
        const label = String((span && span.textContent) || a.textContent || '')
          .replace(/\s+/g, ' ')
          .trim();
        return label === want;
      }) ?? null
  );
}

function AttachmentList({ files }: { files: unknown[] }) {
  const { t } = useI18n();
  const listRef = useRef<HTMLUListElement>(null);

  // 委譲クリックで元 DOM のリンクを呼び出す
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    function onClick(e: MouseEvent) {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.p-news-detail-file-proxy');
      if (!a || !el!.contains(a)) return;
      e.preventDefault();
      const name = (a.dataset.filename ?? a.textContent ?? '').replace(/\s+/g, ' ').trim();
      findPortalAttachmentLink(name)?.click();
    }
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  }, []);

  const items = files.flatMap((f, i) => {
    let name: string;
    if (typeof f === 'string') {
      name = String(f).trim();
    } else if (f && typeof f === 'object') {
      const fo = f as Record<string, unknown>;
      name = String(fo.filename ?? fo.fileName ?? fo.name ?? t.common.file).trim();
    } else {
      name = t.common.file;
    }
    if (!name) return [];
    return [
      <li key={i}>
        <a href="#" className="p-news-detail-file-proxy" data-filename={name}>
          {name}
        </a>
      </li>,
    ];
  });

  if (items.length === 0) return null;
  return (
    <ul className="p-news-detail-file-list" ref={listRef}>
      {items}
    </ul>
  );
}

// ─── 掲載情報 ──────────────────────────────────────────────────────────────

interface MetaRow {
  key: string;
  val: ReactNode;
}

/** 掲載日・送信者・分類のうち、値のあるものだけを返す */
function detailMetaRows(detail: NewsDetail, t: I18nMessages): MetaRow[] {
  const isUrgent = String(detail.importanceCd) === '02';
  return [
    {
      key: t.detailPage.postedAt,
      val: (
        <span className="p-news-detail-date-line">
          <span>{String(detail.newsDate ?? '').trim()}</span>
          {isUrgent && (
            <span className="p-news-urgent-badge" aria-hidden="true">
              {t.newsList.urgent}
            </span>
          )}
        </span>
      ),
    },
    { key: t.detailPage.sender, val: String(detail.sender ?? '').trim() },
    { key: t.detailPage.category, val: String(detail.category ?? '').trim() },
  ].filter((r) => r.val);
}

function DetailMetaBody({ detail, t }: { detail: NewsDetail | null; t: I18nMessages }) {
  if (!detail) return <p className="p-empty">{t.common.loading}</p>;
  const metaRows = detailMetaRows(detail, t);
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

function detailTitle(detail: NewsDetail | null, t: I18nMessages): string {
  if (!detail) return t.common.loading;
  return String(detail.title ?? '').trim() || t.detailPage.fallbackTitle;
}

function detailFiles(detail: NewsDetail | null): unknown[] {
  return detail && Array.isArray(detail.attachmentFiles) ? detail.attachmentFiles : [];
}

// ─── コンポーネント ────────────────────────────────────────────────────────

/** お知らせの詳細。本文を読み込むまでは読み込み中の表示を出す。 */
export function DetailPage({ newsDetailId }: DetailPageProps) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<NewsDetail | null>(null);

  // 詳細データをフェッチ
  useEffect(() => {
    pageFetch(urls.deliveredDetail(newsDetailId));
  }, [newsDetailId]);

  const handleMessage = useCallback(
    (msg: PortalCapturedMessage) => {
      setDetail((prev) => reduceNewsDetailPortalMessage(prev, msg, newsDetailId));
    },
    [newsDetailId],
  );

  usePortalMessage(handleMessage);

  const title = detailTitle(detail, t);
  const bodyHtml = detail ? formatMessageBody(String(detail.naiyo ?? '')) : '';
  const files = detailFiles(detail);

  return (
    <PageShell
      variant="news"
      head={
        <div className="p-main-head">
          <div className="p-news-detail-head-block">
            <a className="p-news-detail-back" href="/portal/News">
              {t.detailPage.backToList}
            </a>
            <h1 className="p-news-detail-title">{title}</h1>
          </div>
        </div>
      }
    >
      <div className="p-stack">
        {/* 掲載情報 */}
        <section className="p-panel">
          <span className="p-panel-head">{t.detailPage.postedInfo}</span>
          <div className="p-panel-body">
            <DetailMetaBody detail={detail} t={t} />
          </div>
        </section>

        {/* 本文 */}
        <section className="p-panel p-panel-kino">
          <span className="p-panel-head">{t.detailPage.body}</span>
          <div id="p-news-detail-body" className="p-panel-body p-kino-message">
            {detail ? (
              <div dangerouslySetInnerHTML={{ __html: bodyHtml }} />
            ) : (
              <p className="p-empty">{t.common.loading}</p>
            )}
          </div>
        </section>

        {/* 添付ファイル */}
        {files.length > 0 && (
          <section className="p-panel" id="p-news-detail-attachments">
            <span className="p-panel-head">{t.detailPage.attachments}</span>
            <div className="p-panel-body">
              <AttachmentList files={files} />
            </div>
          </section>
        )}

        <div className="p-news-detail-foot">
          <a className="p-nav-btn" href="/portal/">
            {t.common.home}
          </a>
          <a className="p-nav-btn" href="/portal/News">
            {t.detailPage.backToList}
          </a>
        </div>
      </div>
    </PageShell>
  );
}
