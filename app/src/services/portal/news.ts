/**
 * お知らせの API（2026 年 12 月のポータル更新後）。一覧・検索・スター・全て既読・添付ファイル・返信。
 * どれもログイン中の権限で、ページのフックに頼んで呼ぶ。
 *
 * id はポータル自身と同じく、受け取った文字列のまま送る（サーバーが数値に読み替える）。
 */

import {
  parseNewsDetail,
  parseNewsListResponse,
  portalDownloadId,
  portalUserMessage,
  toPortalSearchDateTime,
  type NewsDetail,
  type NewsListQuery,
} from '../../domain/portal/news';
import type { NewsListItem } from '../../domain/portal/types';
import { portalApiMultipart, portalApiRequest } from './api-client';
import { portalLastLoginRaw, urls } from './api';
import { isDemoDownloadUrl } from '../../domain/extension/portal-demo/api';
import { PORTAL_DEMO_DATA } from '../extension/dev-modes';
import { saveDemoAttachment } from '../extension/portal-demo';

/** 一覧を取った結果。取れなかったときは message にポータルの文言を入れる */
export type NewsListResult =
  { ok: true; items: NewsListItem[] } | { ok: false; status: number; message: string };

/** 書き込みの結果 */
export interface NewsActionResult {
  ok: boolean;
  status: number;
  message: string;
}

function actionResult(res: { ok: boolean; status: number; json: unknown }): NewsActionResult {
  return { ok: res.ok, status: res.status, message: portalUserMessage(res.json) };
}

async function safeRequest(
  method: 'GET' | 'POST',
  url: string,
  body?: unknown,
): Promise<{ ok: boolean; status: number; json: unknown }> {
  try {
    return await portalApiRequest(method, url, body);
  } catch {
    return { ok: false, status: 0, json: null };
  }
}

/** お知らせの一覧を取る（月数・スター・日付指定・全てを検索） */
export async function fetchNewsList(query: NewsListQuery): Promise<NewsListResult> {
  const lastLogin = portalLastLoginRaw();
  let res: { ok: boolean; status: number; json: unknown };
  switch (query.kind) {
    case 'month':
      res = await safeRequest('GET', urls.deliveredMonth(query.months, query.key, lastLogin));
      break;
    case 'favourites':
      res = await safeRequest('GET', urls.favouriteNews());
      break;
    case 'date':
      res = await safeRequest('POST', urls.searchNewsByDate(), {
        lastLogin,
        DeliveredDateTimeFrom: toPortalSearchDateTime(query.from),
        DeliveredDateTimeTo: toPortalSearchDateTime(query.to),
        key: query.key,
      });
      break;
    case 'keyword':
      res = await safeRequest('POST', urls.searchNewsByKeyword(), {
        lastLogin,
        key: 'findAll',
        keyword: query.keyword,
      });
      break;
  }
  const items = res.ok ? parseNewsListResponse(res.json) : null;
  if (items) return { ok: true, items };
  return { ok: false, status: res.status, message: portalUserMessage(res.json) };
}

/** スターを付ける・外す */
export async function setNewsFavourite(
  newsId: string,
  favourite: boolean,
): Promise<NewsActionResult> {
  const url = favourite ? urls.addFavouriteNews() : urls.deleteFavouriteNews();
  return actionResult(await safeRequest('POST', url, { newsId: newsId, version: 1 }));
}

/** お知らせを全て既読にする */
export async function markAllNewsRead(): Promise<NewsActionResult> {
  return actionResult(await safeRequest('POST', urls.updateAllReadNews()));
}

/** お知らせ 1 件の詳細を取る（ページが取ったものを待たずに取り直すとき） */
export async function fetchNewsDetail(newsId: string): Promise<NewsDetail | null> {
  const res = await safeRequest('GET', urls.deliveredDetail(newsId));
  return res.ok ? parseNewsDetail(res.json) : null;
}

/** ファイルの取得 URL へ移る（応答は添付ファイルなので、画面は移らない） */
function openDownload(url: string, filename: string): void {
  if (PORTAL_DEMO_DATA && isDemoDownloadUrl(url)) {
    // デモデータのとき: 添付ファイルは架空の API の答えにできないので、デモの例外としてここで差し替える
    saveDemoAttachment(filename);
    return;
  }
  window.location.assign(url);
}

/** お知らせの添付ファイルを取る */
export async function downloadNewsAttachment(
  newsId: string,
  fileId: string,
  filename: string,
): Promise<boolean> {
  const res = await safeRequest('POST', urls.fileDownload(), {
    newsId: newsId,
    fileId: fileId,
    fileNm: filename,
  });
  const id = res.ok ? portalDownloadId(res.json) : '';
  if (!id) return false;
  openDownload(urls.fileDownloadById(id), filename);
  return true;
}

/** 返信の添付ファイルを取る */
export async function downloadNewsReplyAttachment(
  newsId: string,
  fileId: string,
): Promise<boolean> {
  const res = await safeRequest('POST', urls.replyAttachmentDownload(), {
    newsId: newsId,
    fileId: fileId,
  });
  const id = res.ok ? portalDownloadId(res.json) : '';
  if (!id) return false;
  openDownload(urls.replyFileDownloadById(id), `reply-${fileId}`);
  return true;
}

/** お知らせに返信する（添付ファイルつき） */
export async function sendNewsReply(params: {
  newsId: string;
  text: string;
  replySendKubun: string;
  files: readonly File[];
}): Promise<NewsActionResult> {
  const fields: Array<readonly [string, string | File]> = [
    ['newsId', params.newsId],
    ['text', params.text],
    ['replySendKubun', params.replySendKubun],
    ...params.files.map((f) => ['files', f] as const),
  ];
  try {
    return actionResult(await portalApiMultipart(urls.sendNewsReply(), fields));
  } catch {
    return { ok: false, status: 0, message: '' };
  }
}

/** 相手からの返信を既読にする */
export async function markNewsReplyRead(replyId: string): Promise<NewsActionResult> {
  return actionResult(await safeRequest('POST', urls.readNewsReply(), { replyId: replyId }));
}

/** 相手からの返信を未読に戻す */
export async function markNewsReplyUnread(
  newsId: string,
  replyId: string,
): Promise<NewsActionResult> {
  return actionResult(
    await safeRequest('POST', urls.unreadNewsReply(), {
      newsId: newsId,
      replyId: replyId,
    }),
  );
}

/** 自分の返信を削除する */
export async function deleteNewsReply(newsId: string, replyId: string): Promise<NewsActionResult> {
  return actionResult(
    await safeRequest('POST', urls.deleteNewsReply(), {
      newsId: newsId,
      replyId: replyId,
    }),
  );
}
