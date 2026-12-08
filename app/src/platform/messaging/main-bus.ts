/**
 * MAIN ワールド用の postMessage バス。
 */

import { KING_LMS_ORIGIN } from '../../contract/origins';
import { isPageMessage, type PageMessage } from './types';

/**
 * 同じ window に届く拡張のメッセージを受け取る。
 *
 * @param options.requireKingLmsOrigin King LMS のページから来たものだけを受け取る
 * @returns 受け取りをやめる関数
 */
export function listenMainMessages(
  handler: (msg: PageMessage, event: MessageEvent) => void,
  options?: { requireKingLmsOrigin?: boolean },
): () => void {
  const listener = (event: MessageEvent) => {
    if (event.source !== window) return;
    if (options?.requireKingLmsOrigin && event.origin !== KING_LMS_ORIGIN) return;
    if (!isPageMessage(event.data)) return;
    handler(event.data, event);
  };
  window.addEventListener('message', listener);
  return () => window.removeEventListener('message', listener);
}
