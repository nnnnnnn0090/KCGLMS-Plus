/**
 * ポータルを開いたときの自動更新（裏のタブで King LMS から取り込む）を、ホームから始める・進み具合を読む。
 */

import { useEffect, useState } from 'react';
import { SK } from '../../contract/storage-keys';
import {
  activeKingLmsAutoSyncStep,
  kingLmsAutoSyncTimeoutMs,
  parseKingLmsAutoSyncRun,
  type KingLmsAutoSyncRun,
  type KingLmsAutoSyncStep,
} from '../../domain/king-lms/auto-sync';
import storage, { subscribeStorageKey } from '../../services/storage';
import { reportFailure } from '../../lib/report-failure';
import { requestKingLmsAutoSync } from '../../services/king-lms/auto-sync-client';

/**
 * 設定を読み終えたら、オンになっている取り込みを background に頼む。
 * 設定をオンに切り替えたときも、その場で頼む（15 分の間隔は background が守る）。
 */
export function useKingLmsAutoSyncOnOpen(
  settingsReady: boolean,
  enabled: { assignments: boolean; messages: boolean },
): void {
  const { assignments, messages } = enabled;
  useEffect(() => {
    if (!settingsReady || (!assignments && !messages)) return;
    requestKingLmsAutoSync().catch((error: unknown) =>
      reportFailure('sync', 'start King LMS auto sync', error),
    );
  }, [settingsReady, assignments, messages]);
}

/** 裏のタブで今取り込んでいるもの。動いていなければ null */
export function useKingLmsAutoSyncStep(): KingLmsAutoSyncStep | null {
  const [run, setRun] = useState<KingLmsAutoSyncRun | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    let alive = true;
    const apply = (raw: unknown) => {
      if (!alive) return;
      setRun(parseKingLmsAutoSyncRun(raw));
      setNowMs(Date.now());
    };
    void storage.get(SK.kingLmsAutoSyncRun).then((data) => apply(data[SK.kingLmsAutoSyncRun]));
    const unsubscribe = subscribeStorageKey(SK.kingLmsAutoSyncRun, apply);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  // 止まったまま残った記録は、上限の時間を過ぎたら表示しない
  useEffect(() => {
    if (!run) return;
    const left = run.startedAt + kingLmsAutoSyncTimeoutMs(run.steps.length) - Date.now();
    if (left < 0) return;
    const id = window.setTimeout(() => setNowMs(Date.now()), left + 1000);
    return () => window.clearTimeout(id);
  }, [run]);

  return activeKingLmsAutoSyncStep(run, nowMs);
}
