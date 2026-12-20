/**
 * ポータル Profile の「マイリンク」と同期する API ラッパー。
 *
 * GET  /portal/api/UserHtmlLink/Me/
 * POST /portal/api/UserProfile/UpUserLink/
 */

import { MSG, FETCH_HOOK } from '../../contract/messages';
import { urls } from './api';
import { pageFetch } from './page-fetch';
import { withWebLock } from '../../lib/web-lock';
import { portalApiRequest } from './api-client';
import {
  buildPortalUserLinkSavePayload,
  createPortalUserLinkDraft,
  parsePortalUserLinks,
  type PortalUserLink,
} from '../../domain/portal/user-link';

/** マイリンクを書き換える処理（通常リンクの編集・設定同期）を全タブで直列化するロック */
const PORTAL_USER_LINKS_LOCK = 'kcglms-portal-user-links';

type PortalUserLinksFailure = 'signed-out' | 'network' | 'rejected';

/** マイリンクを読み書きできなかったときのエラー。reason で原因の種類を表す */
export class PortalUserLinksError extends Error {
  constructor(
    message: string,
    readonly reason: PortalUserLinksFailure,
    /** HTTP ステータス（応答がなければ 0） */
    readonly status = 0,
  ) {
    super(message);
    this.name = 'PortalUserLinksError';
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function failureFromStatus(status: number, rejectedOtherwise: boolean): PortalUserLinksFailure {
  if (status === 401 || status === 403) return 'signed-out';
  if (status === 0 || status >= 500) return 'network';
  return rejectedOtherwise ? 'rejected' : 'network';
}

interface PortalUserLinkSaveResponse {
  userMessage?: string;
  fullMessage?: string;
  sysException?: string;
}

/** いまのマイリンクを読む */
export async function fetchPortalUserLinks(): Promise<PortalUserLink[]> {
  let res;
  try {
    res = await portalApiRequest<unknown>('GET', urls.userHtmlLinkMe());
  } catch (error) {
    throw new PortalUserLinksError(`load: ${describeError(error)}`, 'network');
  }
  if (!res.ok) {
    throw new PortalUserLinksError(
      `load: HTTP ${res.status}`,
      failureFromStatus(res.status, false),
      res.status,
    );
  }
  // ログイン切れではログイン画面などが返り、配列にならない。
  if (!Array.isArray(res.json)) {
    const kind = res.json === null ? 'empty or not JSON' : typeof res.json;
    throw new PortalUserLinksError(
      `load: HTTP ${res.status}, response is ${kind}`,
      'signed-out',
      res.status,
    );
  }
  return parsePortalUserLinks(res.json);
}

/** マイリンクの一覧を保存する（ポータルは一覧ごと置き換える） */
export async function savePortalUserLinks(links: readonly PortalUserLink[]): Promise<void> {
  const payload = buildPortalUserLinkSavePayload(links);
  let res;
  try {
    res = await portalApiRequest<PortalUserLinkSaveResponse>(
      'POST',
      urls.updateUserHtmlLink(),
      payload,
    );
  } catch (error) {
    throw new PortalUserLinksError(`save: ${describeError(error)}`, 'network');
  }
  if (!res.ok) {
    const message = res.json?.userMessage || res.json?.fullMessage || '';
    throw new PortalUserLinksError(
      `save: HTTP ${res.status}${message ? ` ${message}` : ''}`,
      failureFromStatus(res.status, true),
      res.status,
    );
  }
}

/** マイリンクの読み書きを、全タブで1つずつ実行する。 */
export function withPortalUserLinksLock<T>(task: () => Promise<T>): Promise<T> {
  return withWebLock(PORTAL_USER_LINKS_LOCK, task);
}

/**
 * 最新のマイリンクを取得し直してから変更を加えて保存する。
 * 画面が持っている古い一覧で上書きしないため、変更は必ずこの関数を通す。
 */
async function mutatePortalUserLinks(
  mutate: (latest: PortalUserLink[]) => PortalUserLink[],
): Promise<PortalUserLink[]> {
  return withPortalUserLinksLock(async () => {
    const latest = await fetchPortalUserLinks();
    const next = mutate(latest);
    await savePortalUserLinks(next);
    return next;
  });
}

/** 画面のショートカットを最新にする（ページのフックとこちらの両方から取り直す） */
export function refreshPortalUserLinks(): void {
  pageFetch(urls.userHtmlLink());
  pageFetch(urls.userHtmlLinkMe());
  void refreshPortalUserLinksDirect();
}

async function refreshPortalUserLinksDirect(): Promise<void> {
  try {
    const { pushHomePortalMessage } = await import('./inbox');
    const [homeRes, meRes] = await Promise.all([
      portalApiRequest<unknown>('GET', urls.userHtmlLink()),
      portalApiRequest<unknown>('GET', urls.userHtmlLinkMe()),
    ]);
    if (homeRes.ok && Array.isArray(homeRes.json)) {
      pushHomePortalMessage({
        type: MSG.userHtmlLink,
        source: FETCH_HOOK.source,
        items: homeRes.json,
      });
    }
    if (meRes.ok && Array.isArray(meRes.json)) {
      pushHomePortalMessage({
        type: MSG.userHtmlLinkMe,
        source: FETCH_HOOK.source,
        items: meRes.json,
      });
    }
  } catch {
    /* 未ログイン等は pageFetch / replay に任せる */
  }
}

/** マイリンクを 1 件足す */
export async function addPortalUserLink(midashi: string, url: string): Promise<PortalUserLink[]> {
  const next = await mutatePortalUserLinks((latest) => [
    ...latest,
    createPortalUserLinkDraft(latest, midashi, url),
  ]);
  refreshPortalUserLinks();
  return next;
}

/** マイリンクを 1 件消す（削除の印を付けて保存する） */
export async function deletePortalUserLink(id: string): Promise<PortalUserLink[]> {
  const next = await mutatePortalUserLinks((latest) =>
    latest.map((link) => (link.id === id ? { ...link, delFlg: true } : link)),
  );
  refreshPortalUserLinks();
  return next;
}

/** 拡張ローカル custom[] をポータルへ移行する */
export async function migrateLocalCustomLinks(
  custom: ReadonlyArray<{ midashi: string; url: string }>,
): Promise<void> {
  if (custom.length === 0) return;
  await withPortalUserLinksLock(async () => {
    const links = await fetchPortalUserLinks();
    const wanted = custom
      .map(({ midashi, url }) => ({ midashi: midashi.trim(), url: url.trim() }))
      .filter((item) => item.midashi && item.url);
    const contains = (rows: PortalUserLink[], item: { midashi: string; url: string }) =>
      rows.some((row) => !row.delFlg && row.midashi === item.midashi && row.url === item.url);

    // 別タブでの移行や、保存直後に中断した移行を繰り返しても同じリンクを増やさない。
    const count = links.length;
    for (const item of wanted) {
      if (!contains(links, item))
        links.push(createPortalUserLinkDraft(links, item.midashi, item.url));
    }
    if (links.length === count) return;
    await savePortalUserLinks(links);
    const saved = await fetchPortalUserLinks();
    if (!wanted.every((item) => contains(saved, item))) {
      throw new PortalUserLinksError('migration: links missing after save', 'rejected');
    }
  });
  refreshPortalUserLinks();
}
