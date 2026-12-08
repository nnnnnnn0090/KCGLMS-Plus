/**
 * ホーム用の開発者お知らせ Markdown JSON（`title` / `message`、任意で `message_ja` 互換、各
 * `title_*` / `message_*`）を取得する。
 * 利用者が折りたたんだお知らせは、内容が変わるまで折りたたんだままにする。
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppLanguage } from '../../domain/i18n/languages';
import { reportFailure } from '../../lib/report-failure';
import storage, { subscribeStorageKey } from '../../services/storage';
import { SK } from '../../contract/storage-keys';
import {
  developerNoticeContentKey,
  fetchDeveloperNoticeJson,
  parseDeveloperNoticeJson,
  preferredNoticeLang,
  type DeveloperNoticeI18n,
} from '../../services/developer/content';

/** {@link useDeveloperNotice} の戻り値 */
export interface UseDeveloperNoticeResult {
  notice: DeveloperNoticeI18n | null;
  lang: AppLanguage;
  /** いま表示している内容を、利用者が折りたたんでいる */
  collapsed: boolean;
  toggleCollapsed: () => void;
}

function storedKey(raw: unknown): string {
  return typeof raw === 'string' ? raw : '';
}

async function readCollapsedKey(): Promise<string> {
  try {
    return storedKey((await storage.get(SK.developerNoticeCollapsed))[SK.developerNoticeCollapsed]);
  } catch {
    return '';
  }
}

async function loadNotice(): Promise<DeveloperNoticeI18n | null> {
  try {
    const response = await fetchDeveloperNoticeJson();
    if (!response.ok) throw new Error(String(response.status));
    return parseDeveloperNoticeJson((await response.json()) as Record<string, unknown>);
  } catch (error: unknown) {
    reportFailure('notice', 'load notice', error);
    return null;
  }
}

/** 開発者からのお知らせを読み込み、表示する言語と折りたたみの状態を持つ */
export function useDeveloperNotice(preferredLanguage: AppLanguage): UseDeveloperNoticeResult {
  const [notice, setNotice] = useState<DeveloperNoticeI18n | null>(null);
  const [collapsedKey, setCollapsedKey] = useState('');
  const lang = useMemo(
    () => preferredNoticeLang(preferredLanguage, notice),
    [preferredLanguage, notice],
  );
  const contentKey = useMemo(() => {
    const entry = notice?.byLang[lang];
    return entry ? developerNoticeContentKey(entry) : '';
  }, [notice, lang]);
  const collapsed = contentKey !== '' && collapsedKey === contentKey;

  useEffect(() => {
    let cancelled = false;
    // 折りたたみの記録を読み終えてから出す（開いた状態が一瞬見えないように）
    void Promise.all([readCollapsedKey(), loadNotice()]).then(([key, loaded]) => {
      if (cancelled) return;
      setCollapsedKey(key);
      setNotice(loaded);
    });
    const unsubscribe = subscribeStorageKey(SK.developerNoticeCollapsed, (value) => {
      if (!cancelled) setCollapsedKey(storedKey(value));
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const toggleCollapsed = useCallback(() => {
    if (!contentKey) return;
    const next = collapsed ? '' : contentKey;
    setCollapsedKey(next);
    void storage.set({ [SK.developerNoticeCollapsed]: next }).catch((error: unknown) => {
      reportFailure('notice', 'save notice collapsed', error);
    });
  }, [collapsed, contentKey]);

  return { notice, lang, collapsed, toggleCollapsed };
}
