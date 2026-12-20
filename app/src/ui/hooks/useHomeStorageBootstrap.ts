/**
 * ホーム初回マウント時にお知らせ（未読の重要・最新の 30 件・返信）の先読みと、storage からの課題読み込みをまとめる。
 * マイリンク復元完了後（settingsReady）にだけ走る。課題は、裏のタブでの自動更新などで保存し直されたら表示も変える。
 */

import { useEffect } from 'react';
import { SK } from '../../contract/storage-keys';
import storage, { subscribeStorageKey } from '../../services/storage';
import { pageFetch } from '../../services/portal/page-fetch';
import { portalCanAccessNewsReply, urls } from '../../services/portal/api';
import type { DuePayload } from '../../domain/calendar/types';
import { refreshPortalUserLinks } from '../../services/portal/user-html-link';
import { migrateShortcutLayout } from '../../services/portal/shortcut-layout';

function isDuePayload(x: unknown): x is DuePayload {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return Array.isArray(o.items) && typeof o.capturedAt === 'number';
}

interface HomeStorageBootstrapParams {
  settingsReady: boolean;
  setAssignmentPayload: (p: DuePayload | null) => void;
}

/** 設定を読み終えたら、ホームの先読みと保存済みの課題の読み込みを始める */
export function useHomeStorageBootstrap({
  settingsReady,
  setAssignmentPayload,
}: HomeStorageBootstrapParams): void {
  useEffect(() => {
    if (!settingsReady) return;

    refreshPortalUserLinks();
    // ポータルのホームも同じものを取るが、オーバーレイの表示を待たせないよう先に取る
    void pageFetch(urls.newsImportantHome());
    void pageFetch(urls.newsTopCountHome());
    if (portalCanAccessNewsReply()) {
      void pageFetch(urls.newsHomeReplies());
      void pageFetch(urls.newsTopCountReplyable());
    }
    void storage.get([SK.shortcutConfig, SK.kingLmsAssignmentDue]).then((data) => {
      // 移行できなければ次回のホーム表示で再試行する。課題の表示は待たせない。
      void migrateShortcutLayout(data[SK.shortcutConfig]).catch(() => undefined);
      const due = data[SK.kingLmsAssignmentDue];
      if (isDuePayload(due)) setAssignmentPayload(due);
    });
  }, [settingsReady, setAssignmentPayload]);

  useEffect(() => {
    if (!settingsReady) return;
    return subscribeStorageKey(SK.kingLmsAssignmentDue, (value) => {
      if (isDuePayload(value)) setAssignmentPayload(value);
    });
  }, [settingsReady, setAssignmentPayload]);
}
