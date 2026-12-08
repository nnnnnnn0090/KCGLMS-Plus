/**
 * isolated ワールド用の postMessage バス。
 */

import { FETCH_HOOK } from '../../contract/messages';
import { type PageMessage } from './types';

const TARGET_ORIGIN = '*';

function postPageMessage(msg: PageMessage): void {
  try {
    window.postMessage(msg, TARGET_ORIGIN);
  } catch {
    /* ignore */
  }
}

/** ページのフックに、これまで捕まえた通信の写しをもう一度送るよう頼む */
export function postReplayRequest(): void {
  postPageMessage({ type: FETCH_HOOK.replayRequest });
}

/** ページのフックに、ページ自身の fetch で URL を取りに行くよう頼む（応答はフック経由で届く） */
export function postPageFetchRequest(url: string): void {
  postPageMessage({ type: FETCH_HOOK.pageFetch, url });
}

/** ページのフックに、ログイン中の権限でポータルの API を呼ぶよう頼む（応答は id で突き合わせる） */
export function postPortalApiRequest(req: {
  id: string;
  method: 'GET' | 'POST';
  url: string;
  body?: string;
}): void {
  postPageMessage({
    type: FETCH_HOOK.portalApiRequest,
    id: req.id,
    method: req.method,
    url: req.url,
    body: req.body,
  });
}

/** ページのフックに、ポータル本体のログアウトを実行するよう頼む */
export function postLogoffTrigger(): void {
  postPageMessage({ type: FETCH_HOOK.logoffTrigger });
}
