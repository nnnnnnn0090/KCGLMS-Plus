/**
 * King LMS から取り込んだメッセージを、ホームに一覧で出すパネル。
 * データは拡張のストレージ（この端末の中）にあり、「最新の状態に更新」で King LMS から取り込み直す。
 * 課題のカレンダーと同じく、データがなくても枠と更新のボタンは出す。
 *
 * 一覧はメールの受信箱のように 1 件 2 行で、未読を先に並べる。
 * 1 行目は本文の 1 行目（King LMS のメッセージには件名がない）、2 行目はコースと送った人。
 * ここで見られるのは先頭の 10 件まで（最初は 5 件、「もっと見る」で 10 件）。その先は King LMS で見る。
 */

import { useEffect, useMemo, useState } from 'react';
import { SK } from '../../contract/storage-keys';
import { KING_LMS_MESSAGES_SYNC_URL } from '../../contract/sync';
import {
  countUnreadKingLmsMessages,
  receivedKingLmsMessages,
  parseKingLmsMessagesPayload,
  type KingLmsMessage,
  type KingLmsMessagesPayload,
} from '../../domain/king-lms/messages';
import { localeForLanguage } from '../../domain/i18n/messages';
import { type AppLanguage } from '../../domain/i18n/languages';
import { useKingLmsAutoSyncStep } from '../hooks/useKingLmsAutoSync';
import { beginKingLmsMessagesSync } from '../../services/king-lms/course-sync';
import { reportFailure } from '../../lib/report-failure';
import storage, { subscribeStorageKey } from '../../services/storage';
import { useI18n } from '../i18n';
import type { I18nMessages } from '../../domain/i18n/messages';
import { KingLmsMessageRow } from './KingLmsMessageRow';
import './king-lms-messages.css';

/** 最初に出す件数（未読を先に数える） */
const COLLAPSED_COUNT = 5;
/** 「もっと見る」で出す件数。ここで見られるのはこの件数までで、その先は King LMS で見る */
const EXPANDED_COUNT = 10;
/** 「今日」「更新: 3 分前」の表示を描き直す間隔 */
const CLOCK_TICK_MS = 30_000;

function useStoredKingLmsMessages(): KingLmsMessagesPayload | null {
  const [payload, setPayload] = useState<KingLmsMessagesPayload | null>(null);
  useEffect(() => {
    let cancelled = false;
    void storage
      .get(SK.kingLmsMessages)
      .then((data) => {
        if (!cancelled) setPayload(parseKingLmsMessagesPayload(data[SK.kingLmsMessages]) ?? null);
      })
      .catch((error: unknown) => reportFailure('sync', 'read King LMS messages', error));
    const unsubscribe = subscribeStorageKey(SK.kingLmsMessages, (value) => {
      setPayload(parseKingLmsMessagesPayload(value) ?? null);
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);
  return payload;
}

function useNowWhile(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/** 見出しの「更新: 3 分前」に使う、分単位までのおおまかな経過時間 */
export function formatKingLmsUpdatedAgo(
  capturedAt: number,
  language: AppLanguage,
  nowMs: number,
  justNow: string,
): string {
  const seconds = Math.max(0, Math.floor((nowMs - capturedAt) / 1000));
  if (seconds < 60) return justNow;
  const relative = new Intl.RelativeTimeFormat(localeForLanguage(language), {
    numeric: 'always',
  });
  if (seconds < 3600) return relative.format(-Math.floor(seconds / 60), 'minute');
  if (seconds < 86_400) return relative.format(-Math.floor(seconds / 3600), 'hour');
  return relative.format(-Math.floor(seconds / 86_400), 'day');
}

function RefreshButton({
  busy,
  autoUpdating,
  t,
  onRefresh,
}: {
  busy: boolean;
  /** 裏のタブで自動更新中 */
  autoUpdating: boolean;
  t: I18nMessages;
  onRefresh: () => void;
}) {
  const m = t.kingLmsMessages;
  const working = busy || autoUpdating;
  return (
    <button
      type="button"
      className={`p-settings-resync-btn p-lms-msgs-refresh${working ? ' is-busy' : ''}`}
      disabled={working}
      aria-busy={working}
      aria-label={busy ? m.refreshBusyAria : autoUpdating ? m.autoUpdatingAria : m.refreshAria}
      onClick={onRefresh}
    >
      {working ? <span className="p-lms-msgs-refresh__spinner" aria-hidden /> : null}
      <span className="p-lms-msgs-refresh__label">
        {busy ? m.preparing : autoUpdating ? m.autoUpdating : m.refresh}
      </span>
    </button>
  );
}

function RefreshStatus({ t }: { t: I18nMessages }) {
  const m = t.kingLmsMessages;
  const [before, after = ''] = m.refreshLead.split('King LMS');
  return (
    <div className="p-assignment-refresh-status" role="status" aria-live="polite">
      <span className="p-assignment-refresh-status__spinner" aria-hidden />
      <div className="p-assignment-refresh-status__copy">
        <p className="p-assignment-refresh-status__lead">
          {before}
          <strong>King LMS</strong>
          {after}
        </p>
        <p className="p-assignment-refresh-status__hint">{m.refreshHint}</p>
      </div>
    </div>
  );
}

function MessageSection({
  label,
  items,
  language,
  nowMs,
  t,
}: {
  label: string;
  items: readonly KingLmsMessage[];
  language: AppLanguage;
  nowMs: number;
  t: I18nMessages;
}) {
  return (
    <div className="p-lms-msgs__section">
      <p className="p-lms-msgs__label" aria-hidden>
        {label}
      </p>
      <ul className="p-lms-msgs__list" aria-label={label}>
        {items.map((item) => (
          <KingLmsMessageRow
            key={`${item.courseId}:${item.conversationId}:${item.messageId}`}
            item={item}
            language={language}
            nowMs={nowMs}
            t={t}
          />
        ))}
      </ul>
    </div>
  );
}

/** 見出し・未読数・最終更新・更新ボタンの行 */
function PanelHead({
  t,
  unread,
  updatedAgo,
  refreshing,
  autoUpdating,
  onRefresh,
}: {
  t: I18nMessages;
  unread: number;
  updatedAgo: string | null;
  refreshing: boolean;
  autoUpdating: boolean;
  onRefresh: () => void;
}) {
  const m = t.kingLmsMessages;
  return (
    <div className="p-assignment-head-row">
      <span className="p-panel-head">
        {m.title}
        {unread > 0 ? <span className="p-lms-msgs__unread">{m.unreadCount(unread)}</span> : null}
      </span>
      <span className="p-lms-msgs__head-actions">
        {updatedAgo !== null && !refreshing && !autoUpdating ? (
          <span className="p-lms-msgs__updated" title={m.cacheNote(updatedAgo)}>
            {m.updated(updatedAgo)}
          </span>
        ) : null}
        <RefreshButton busy={refreshing} autoUpdating={autoUpdating} t={t} onRefresh={onRefresh} />
      </span>
    </div>
  );
}

/** ホームの King LMS のメッセージのパネル（取り込みのボタンと一覧） */
export function KingLmsMessagesPanel() {
  const { language, t } = useI18n();
  const m = t.kingLmsMessages;
  const payload = useStoredKingLmsMessages();
  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const autoUpdating = useKingLmsAutoSyncStep() === 'messages';
  const items = useMemo(() => receivedKingLmsMessages(payload?.items ?? []), [payload]);
  // 未読を先に、それぞれ新しい順（保存データは新しい順に並んでいる）
  const ordered = useMemo(
    () => [...items.filter((item) => item.unread), ...items.filter((item) => !item.unread)],
    [items],
  );
  const hasData = payload !== null;
  const nowMs = useNowWhile(hasData);
  const unread = countUnreadKingLmsMessages(items);
  const shown = ordered.slice(0, expanded ? EXPANDED_COUNT : COLLAPSED_COUNT);
  const shownUnread = shown.filter((item) => item.unread);
  const shownRead = shown.filter((item) => !item.unread);
  const canShowMore = !expanded && ordered.length > COLLAPSED_COUNT;
  const hasMoreInKingLms = expanded && ordered.length > EXPANDED_COUNT;
  const updatedAgo = payload
    ? formatKingLmsUpdatedAgo(payload.capturedAt, language, nowMs, t.calendar.justNow)
    : null;

  async function handleRefresh(): Promise<void> {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await beginKingLmsMessagesSync();
    } catch (error) {
      reportFailure('sync', 'start King LMS messages sync', error);
      setRefreshing(false);
    }
  }

  return (
    <section id="p-lms-messages-panel" className="p-panel p-lms-msgs" aria-label={m.listAria}>
      <PanelHead
        t={t}
        unread={unread}
        updatedAgo={updatedAgo}
        refreshing={refreshing}
        autoUpdating={autoUpdating}
        onRefresh={() => void handleRefresh()}
      />

      {refreshing ? <RefreshStatus t={t} /> : null}

      {!hasData ? (
        <div className="p-panel-body p-assignment-fetch-wrap">
          <p className="p-empty">{m.noData}</p>
        </div>
      ) : items.length === 0 ? (
        <div className="p-panel-body p-assignment-fetch-wrap">
          <p className="p-empty">{m.empty}</p>
        </div>
      ) : (
        <>
          {unread > 0 ? (
            <MessageSection
              label={m.unread}
              items={shownUnread}
              language={language}
              nowMs={nowMs}
              t={t}
            />
          ) : (
            <p className="p-lms-msgs__none">{m.noUnread}</p>
          )}
          {shownRead.length > 0 ? (
            <MessageSection
              label={m.recent}
              items={shownRead}
              language={language}
              nowMs={nowMs}
              t={t}
            />
          ) : null}
          {canShowMore ? (
            <button
              type="button"
              className="p-lms-msgs__more"
              aria-expanded={false}
              onClick={() => setExpanded(true)}
            >
              {m.showMore}
            </button>
          ) : null}
          {hasMoreInKingLms ? (
            <a
              className="p-lms-msgs__more"
              href={KING_LMS_MESSAGES_SYNC_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {m.openAll(items.length)}
            </a>
          ) : null}
        </>
      )}
    </section>
  );
}
