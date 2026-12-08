/**
 * ホーム初回マウント時に KogiNews の先読みと、storage からの課題読み込みをまとめる。
 * マイリンク復元完了後（settingsReady）にだけ走る。課題は、裏のタブでの自動更新などで保存し直されたら表示も変える。
 */

import { useEffect } from 'react';
import { SK } from '../../contract/storage-keys';
import storage, { subscribeStorageKey } from '../../services/storage';
import { pageFetch } from '../../services/portal/page-fetch';
import { urls } from '../../services/portal/api';
import type { DuePayload } from '../../domain/calendar/types';
import {
  migrateLocalCustomLinks,
  refreshPortalUserLinks,
} from '../../services/portal/user-html-link';
import { parseShortcutLayout, saveShortcutLayout } from '../../services/portal/shortcut-layout';

function isDuePayload(x: unknown): x is DuePayload {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return Array.isArray(o.items) && typeof o.capturedAt === 'number';
}

function readLegacyCustomLinks(raw: unknown): Array<{ midashi: string; url: string }> {
  if (!raw || typeof raw !== 'object') return [];
  const custom = (raw as Record<string, unknown>).custom;
  if (!Array.isArray(custom)) return [];
  const out: Array<{ midashi: string; url: string }> = [];
  for (const entry of custom) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    if (typeof row.midashi === 'string' && typeof row.url === 'string') {
      out.push({ midashi: row.midashi, url: row.url });
    }
  }
  return out;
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
    void pageFetch(urls.kogiNews());
    void storage.get([SK.shortcutConfig, SK.kingLmsAssignmentDue]).then(async (data) => {
      const raw = data[SK.shortcutConfig];
      const legacyCustom = readLegacyCustomLinks(raw);
      if (legacyCustom.length > 0) {
        try {
          await migrateLocalCustomLinks(legacyCustom);
        } catch {
          /* ポータル未ログイン等は無視 */
        }
        await saveShortcutLayout(parseShortcutLayout(raw));
      }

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
