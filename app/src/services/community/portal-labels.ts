/** ポータルが配信した指定リンクと最新のお知らせだけを入室確認の候補にする。 */

import { MAX_GATE_CANDIDATES, normalizeGateLabel } from '@community-boundary/gate';
import { portalScreenOfPath } from '../../domain/portal/router';
import { urls } from '../portal/api';
import { getHomePortalInboxSnapshot, subscribeHomePortalInbox } from '../portal/inbox';
import { pageFetch } from '../portal/page-fetch';

/** 入室の可否はサーバーだけで判断する。マイリンク・件名・本文は候補にしない。 */
export function gateCandidates() {
  const { linkItems, latestNews } = getHomePortalInboxSnapshot();
  const links = [
    ...new Set(
      linkItems
        .filter((item) => item.kubun === 0 && item.url.trim())
        .map((item) => normalizeGateLabel(item.midashi))
        .filter(Boolean),
    ),
  ];
  const senders = [
    ...new Set(latestNews.map((item) => normalizeGateLabel(item.sender)).filter(Boolean)),
  ];
  if (
    links.length < 2 ||
    !senders.length ||
    links.length > MAX_GATE_CANDIDATES ||
    senders.length > MAX_GATE_CANDIDATES
  )
    return null;
  return {
    links,
    senders,
    stillCurrent() {
      const current = getHomePortalInboxSnapshot();
      return current.linkItems === linkItems && current.latestNews === latestNews;
    },
  };
}

export function hasGateCandidates(): boolean {
  return !!gateCandidates();
}

/** ホームでは既存の取得処理を共用し、他のポータル画面では同じ2種類だけを読む。 */
export function subscribeCommunityPortal(onChange: () => void): () => void {
  const unsubscribe = subscribeHomePortalInbox(onChange);
  if (portalScreenOfPath(location.pathname)?.key !== 'home') {
    pageFetch(urls.userHtmlLink());
    pageFetch(urls.newsTopCountHome());
  }
  return unsubscribe;
}
