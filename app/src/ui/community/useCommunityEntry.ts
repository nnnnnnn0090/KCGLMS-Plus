/**
 * ヘッダーの「みんなの活動」入口の状態。公開されているか・学生の確認ができるかを調べ、
 * 開く・同意する・閉じるの操作をまとめる。
 */

import { useEffect, useState } from 'react';
import {
  acceptCommunityDisclaimer,
  fetchCommunityAccess,
  getCommunityDisclaimerAccepted,
} from '../../services/community/access';
import { reportFailure } from '../../lib/report-failure';
import { readPortalStudentKeyProof } from '../../services/community/student-key';
import {
  clearCommunityUrlParams,
  hasCommunityUrlParams,
} from '../../services/community/url-params';
import type { HeaderNavSource } from '../layout/header-nav';

function usePortalStudentKeyProof(navSource: HeaderNavSource): string | null {
  const [proof, setProof] = useState<string | null>(null);
  useEffect(() => {
    if (navSource !== 'portal') {
      setProof(null);
      return;
    }
    let cancelled = false;
    void readPortalStudentKeyProof()
      .then((value) => {
        if (!cancelled) setProof(value);
      })
      .catch(() => {
        if (!cancelled) setProof(null);
      });
    return () => {
      cancelled = true;
    };
  }, [navSource]);
  return proof;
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
  const proof = usePortalStudentKeyProof(navSource);
  const { enabled, apiOrigin } = useCommunityAccess(navSource);

  /** 同意済みならそのまま開き、まだなら注意を先に出す */
  async function open(): Promise<void> {
    if (!apiOrigin || !proof) return;
    const accepted = await getCommunityDisclaimerAccepted().catch(() => false);
    if (accepted) setActivityOpen(true);
    else setConsentOpen(true);
  }

  // 「みんなの活動」へのリンクから来たときは、自動で開く
  useEffect(() => {
    if (navSource !== 'portal' || !enabled || !apiOrigin || !proof) return;
    if (!hasCommunityUrlParams()) return;
    let cancelled = false;
    void (async () => {
      const accepted = await getCommunityDisclaimerAccepted().catch(() => false);
      if (cancelled) return;
      if (accepted) setActivityOpen(true);
      else setConsentOpen(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [navSource, enabled, apiOrigin, proof]);

  function close(): void {
    setActivityOpen(false);
    setConsentOpen(false);
    clearCommunityUrlParams();
  }

  async function accept(): Promise<void> {
    try {
      await acceptCommunityDisclaimer();
    } catch (error) {
      // 同意済み状態を保存できない場合も、今回の明示的な同意では利用を続けられるようにする。
      reportFailure('community', 'save disclaimer consent', error);
    }
    setConsentOpen(false);
    setActivityOpen(true);
  }

  return {
    /** 入口ボタンを出すか */
    showEntry: navSource === 'portal' && enabled && !!proof,
    apiOrigin,
    activityOpen,
    consentOpen,
    open,
    accept,
    close,
  };
}
