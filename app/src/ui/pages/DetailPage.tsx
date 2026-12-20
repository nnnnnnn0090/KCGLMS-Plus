/**
 * お知らせの詳細ページ（2026 年 12 月のポータル更新後の形）。
 *
 * - 本文: エディタで書かれた本文（`naiyoHtml`）があれば無害化して出し、なければテキストの本文
 * - 掲載情報: 掲載日時と掲載期限、配信元、カテゴリ、配信部署、期限
 * - 添付ファイル: ポータルの API で直接取る（取れなければ元のページのリンクを押す）
 * - スターの付け外し
 * - 返信: 一覧、未読の線、既読・未読に戻す・削除、添付ファイルつきの返信
 */

import { useCallback, useEffect, useState } from 'react';
import { PORTAL_PAGE_PATHS } from '../../contract/api-paths';
import {
  downloadNewsAttachment,
  downloadNewsReplyAttachment,
  fetchNewsDetail,
  setNewsFavourite,
} from '../../services/portal/news';
import type { PortalCapturedMessage } from '../../domain/portal/types';
import { usePortalMessage } from '../hooks/usePortalMessage';
import { reduceNewsDetailPortalMessage } from '../../domain/portal/messages-pages';
import type { NewsAttachment, NewsDetail } from '../../domain/portal/news';
import { PageShell } from '../layout/PageShell';
import { useI18n } from '../i18n';
import { AttachmentButtons, findPortalAttachmentLink } from '../news/NewsAttachments';
import { DetailBodyPanel, DetailHead, DetailMetaBody, DetailNotices } from '../news/NewsDetailMeta';
import { ReplySection } from '../news/NewsReplySection';

interface DetailPageProps {
  newsDetailId: string;
}

// ─── コンポーネント ────────────────────────────────────────────────────────

/** お知らせの詳細。本文を読み込むまでは読み込み中の表示を出す。 */
export function DetailPage({ newsDetailId }: DetailPageProps) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<NewsDetail | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const [starBusy, setStarBusy] = useState(false);

  const reload = useCallback(() => {
    void fetchNewsDetail(newsDetailId).then((d) => {
      if (d && d.id === newsDetailId) {
        setDetail(d);
        setLoadFailed(false);
      } else {
        setDetail((prev) => {
          if (!prev) setLoadFailed(true);
          return prev;
        });
      }
    });
  }, [newsDetailId]);

  useEffect(() => {
    setDetail(null);
    setLoadFailed(false);
    reload();
  }, [reload]);

  // ポータル自身が取った詳細も受け取る（代理ログインの情報つきで取るため）
  const handleMessage = useCallback(
    (msg: PortalCapturedMessage) => {
      setDetail((prev) => reduceNewsDetailPortalMessage(prev, msg, newsDetailId));
    },
    [newsDetailId],
  );
  usePortalMessage(handleMessage);

  const downloadAttachment = useCallback(
    async (file: NewsAttachment) => {
      const ok =
        file.fileId !== '' &&
        (await downloadNewsAttachment(newsDetailId, file.fileId, file.filename));
      if (ok) return true;
      const hostLink = findPortalAttachmentLink(file.filename);
      if (hostLink) {
        hostLink.click();
        return true;
      }
      setNotice(t.detailPage.downloadFailed);
      return false;
    },
    [newsDetailId, t],
  );

  const downloadReplyAttachment = useCallback(
    async (file: NewsAttachment) => {
      const ok =
        file.fileId !== '' && (await downloadNewsReplyAttachment(newsDetailId, file.fileId));
      if (!ok) setNotice(t.detailPage.downloadFailed);
      return ok;
    },
    [newsDetailId, t],
  );

  async function toggleStar() {
    if (!detail || starBusy) return;
    const next = !detail.favourite;
    setStarBusy(true);
    setDetail({ ...detail, favourite: next });
    const res = await setNewsFavourite(detail.id, next);
    setStarBusy(false);
    if (!res.ok) {
      setDetail((prev) => (prev ? { ...prev, favourite: !next } : prev));
      setNotice(res.message || t.newsPage.starFailed);
    }
  }

  return (
    <PageShell
      variant="news"
      head={
        <DetailHead
          detail={detail}
          loadFailed={loadFailed}
          starBusy={starBusy}
          onToggleStar={() => void toggleStar()}
        />
      }
    >
      <div className="p-stack">
        <DetailNotices detail={detail} loadFailed={loadFailed} notice={notice} />

        {/* 掲載情報 */}
        <section className="p-panel">
          <span className="p-panel-head">{t.detailPage.postedInfo}</span>
          <div className="p-panel-body">
            <DetailMetaBody detail={detail} />
          </div>
        </section>

        {/* 本文 */}
        {!detail?.deleted ? <DetailBodyPanel detail={detail} loadFailed={loadFailed} /> : null}

        {/* 添付ファイル */}
        {detail && detail.attachments.length > 0 && !detail.deleted ? (
          <section className="p-panel" id="p-news-detail-attachments">
            <span className="p-panel-head">{t.detailPage.attachments}</span>
            <div className="p-panel-body">
              <AttachmentButtons files={detail.attachments} onDownload={downloadAttachment} />
            </div>
          </section>
        ) : null}

        {/* 返信 */}
        {detail && detail.replyable && !detail.deleted ? (
          <ReplySection
            key={detail.id}
            detail={detail}
            onChanged={reload}
            onDownload={downloadReplyAttachment}
            setNotice={setNotice}
          />
        ) : null}

        <div className="p-news-detail-foot">
          <a className="p-nav-btn" href={PORTAL_PAGE_PATHS.home}>
            {t.common.home}
          </a>
          <a className="p-nav-btn" href={PORTAL_PAGE_PATHS.newsList}>
            {t.detailPage.backToList}
          </a>
        </div>
      </div>
    </PageShell>
  );
}
