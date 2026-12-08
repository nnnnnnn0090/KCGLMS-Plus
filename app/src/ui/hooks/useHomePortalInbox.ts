/**
 * ホームの受信箱（ポータルのページから届いたお知らせ・マイリンクなど）を React で読むフック。
 *
 * 受信箱そのものは `services/portal/inbox.ts` が持ち、届くたびに描き直す。
 */

import { useSyncExternalStore } from 'react';
import type { HomePortalInboxState } from '../../domain/portal/messages-home';
import { getHomePortalInboxSnapshot, subscribeHomePortalInbox } from '../../services/portal/inbox';

/** ホームの受信箱の今の状態 */
export function useHomePortalInbox(): HomePortalInboxState {
  return useSyncExternalStore(subscribeHomePortalInbox, getHomePortalInboxSnapshot);
}
