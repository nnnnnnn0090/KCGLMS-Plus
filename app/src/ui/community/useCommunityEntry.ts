/**
 * ヘッダーの「みんなの活動」入口の状態。公開されているか・学生の確認ができるかを調べ、
 * 開く・同意する・閉じるの操作をまとめる。
 */

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  acceptCommunityDisclaimer,
  fetchCommunityAccess,
  getCommunityDisclaimerAccepted,
} from '../../services/community/access';
import { reportFailure } from '../../lib/report-failure';
import {
  hasGateCandidates,
  subscribeCommunityPortal,
} from '../../services/community/portal-labels';
import {
  clearCommunityUrlParams,
  hasCommunityUrlParams,
} from '../../services/community/url-params';
import type { HeaderNavSource } from '../layout/header-nav';

function skipSubscription() {
  return () => {};
}

function useCommunityAccess(navSource: HeaderNavSource): { enabled: boolean; apiOrigin: string } {
  const [access, setAccess] = useState({ enabled: false, apiOrigin: '' });
  useEffect(() => {
    if (navSource !== 'portal') {
      setAccess({ enabled: false, apiOrigin: '' });
      return;
    }
    const controller = new AbortController();
    void fetchCommunityAccess(controller.signal)
      .then((result) => setAccess({ enabled: result.enabled, apiOrigin: result.apiOrigin }))
      .catch(() => {
        if (!controller.signal.aborted) setAccess({ enabled: false, apiOrigin: '' });
      });
    return () => controller.abort();
  }, [navSource]);
  return access;
}

/** 「みんなの活動」の入口の状態（出してよいか・開いているか・同意したか）と操作をまとめるフック */
export function useCommunityEntry(navSource: HeaderNavSource) {
  const [activityOpen, setActivityOpen] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const { enabled, apiOrigin } = useCommunityAccess(navSource);
  const active = navSource === 'portal' && enabled && !!apiOrigin;
  const matchesPortal = useSyncExternalStore(
    active ? subscribeCommunityPortal : skipSubscription,
    hasGateCandidates,
  );
  const showEntry = active && matchesPortal;

  /** 同意済みならそのまま開き、まだなら注意を先に出す */
  async function open(): Promise<void> {
    if (!showEntry) return;
    const accepted = await getCommunityDisclaimerAccepted().catch(() => false);
    if (!hasGateCandidates()) return;
    if (accepted) setActivityOpen(true);
    else setConsentOpen(true);
  }

  // 「みんなの活動」へのリンクから来たときは、自動で開く
  useEffect(() => {
    if (!showEntry) {
      setActivityOpen(false);
      setConsentOpen(false);
      return;
    }
    if (!hasCommunityUrlParams()) return;
    let cancelled = false;
    void (async () => {
      const accepted = await getCommunityDisclaimerAccepted().catch(() => false);
      if (cancelled || !hasGateCandidates()) return;
      if (accepted) setActivityOpen(true);
      else setConsentOpen(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [showEntry]);

  function close(): void {
    setActivityOpen(false);
    setConsentOpen(false);
    clearCommunityUrlParams();
  }

  async function accept(): Promise<void> {
    if (!showEntry) return;
    try {
      await acceptCommunityDisclaimer();
    } catch (error) {
      reportFailure('community', 'save disclaimer consent', error);
      return;
    }
    if (!hasGateCandidates()) return;
    setConsentOpen(false);
    setActivityOpen(true);
  }

  return {
    /** 入口ボタンを出すか */
    showEntry,
    apiOrigin,
    activityOpen: showEntry && activityOpen,
    consentOpen: showEntry && consentOpen,
    open,
    accept,
    close,
  };
}
