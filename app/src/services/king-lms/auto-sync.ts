/**
 * ポータルを開いたときの自動更新（background 用）。
 * 裏にタブを 1 つ開き、King LMS の課題・メッセージのページを順に読み込んで、取り込みが終わったら閉じる。
 * 利用者がそのタブを表示したら、それ以降そのタブには触らない（閉じない）。
 */

import { KING_LMS_AUTO_SYNC } from '../../contract/messages';
import { SK } from '../../contract/storage-keys';
import {
  isKingLmsAutoSyncRunStale,
  isKingLmsAutoSyncStep,
  kingLmsAutoSyncStepUrl,
  kingLmsAutoSyncTimeoutMs,
  parseKingLmsAutoSyncRun,
  parseKingLmsAutoSyncTimes,
  planKingLmsAutoSync,
  storedCapturedAt,
  type KingLmsAutoSyncRun,
  type KingLmsAutoSyncStep,
  type KingLmsAutoSyncTimes,
} from '../../domain/king-lms/auto-sync';
import { storageClient } from '../../platform/storage/client';

/** メッセージを送ってきたタブ（runtime.onMessage の sender のうち使う部分） */
export interface KingLmsAutoSyncSender {
  tab?: { id?: number; index?: number };
}

/** 自動更新を頼んだときの返事 */
export type KingLmsAutoSyncStartResult =
  { started: true; runId: string; timeoutMs: number } | { started: false };

let queue: Promise<unknown> = Promise.resolve();

/** ポータルのタブが 2 つ同時に開いたときなどに、状態の読み書きが混ざらないよう 1 つずつ処理する */
function serialized<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => undefined);
  return next;
}

async function readRun(): Promise<KingLmsAutoSyncRun | null> {
  const data = await storageClient.get(SK.kingLmsAutoSyncRun);
  return parseKingLmsAutoSyncRun(data[SK.kingLmsAutoSyncRun]);
}

async function writeRun(run: KingLmsAutoSyncRun): Promise<void> {
  await storageClient.set({ [SK.kingLmsAutoSyncRun]: run });
}

async function clearRun(): Promise<void> {
  await storageClient.remove(SK.kingLmsAutoSyncRun);
}

async function closeRun(run: KingLmsAutoSyncRun): Promise<void> {
  await clearRun();
  await browser.tabs.remove(run.tabId).catch(() => undefined);
}

async function tabExists(tabId: number): Promise<boolean> {
  try {
    await browser.tabs.get(tabId);
    return true;
  } catch {
    return false;
  }
}

function newRunId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  }
}

/** ポータルのタブのすぐ右に、表示を切り替えずに開く。位置を指定できない環境では末尾に開く */
async function openBackgroundTab(
  url: string,
  sender: KingLmsAutoSyncSender,
): Promise<number | null> {
  const index = sender.tab?.index;
  if (typeof index === 'number') {
    const tab = await browser.tabs
      .create({ url, active: false, index: index + 1 })
      .catch(() => null);
    if (tab?.id !== undefined) return tab.id;
  }
  const tab = await browser.tabs.create({ url, active: false }).catch(() => null);
  return tab?.id ?? null;
}

async function start(
  sender: KingLmsAutoSyncSender,
  nowMs: number,
): Promise<KingLmsAutoSyncStartResult> {
  const existing = await readRun();
  if (existing) {
    if (!isKingLmsAutoSyncRunStale(existing, nowMs) && (await tabExists(existing.tabId))) {
      return { started: false };
    }
    await closeRun(existing);
  }

  const data = await storageClient.get([
    SK.autoSyncKingLmsAssignments,
    SK.autoSyncKingLmsMessages,
    SK.kingLmsAssignmentDue,
    SK.kingLmsMessages,
    SK.kingLmsAutoSyncAttemptAt,
  ]);
  const attemptedAt = parseKingLmsAutoSyncTimes(data[SK.kingLmsAutoSyncAttemptAt]);
  const steps = planKingLmsAutoSync({
    nowMs,
    enabled: {
      assignments: data[SK.autoSyncKingLmsAssignments] === true,
      messages: data[SK.autoSyncKingLmsMessages] === true,
    },
    capturedAt: {
      assignments: storedCapturedAt(data[SK.kingLmsAssignmentDue]),
      messages: storedCapturedAt(data[SK.kingLmsMessages]),
    },
    attemptedAt,
  });
  const first = steps[0];
  if (first === undefined) return { started: false };

  // 取り込めなかったとき（ログインが必要など）も、15 分は試し直さない
  const nextAttempts: KingLmsAutoSyncTimes = { ...attemptedAt };
  for (const step of steps) nextAttempts[step] = nowMs;
  await storageClient.set({ [SK.kingLmsAutoSyncAttemptAt]: nextAttempts });

  const tabId = await openBackgroundTab(kingLmsAutoSyncStepUrl(first), sender);
  if (tabId === null) return { started: false };
  const run: KingLmsAutoSyncRun = { runId: newRunId(), tabId, steps, index: 0, startedAt: nowMs };
  await writeRun(run);
  return { started: true, runId: run.runId, timeoutMs: kingLmsAutoSyncTimeoutMs(steps.length) };
}

async function completeStep(
  sender: KingLmsAutoSyncSender,
  step: KingLmsAutoSyncStep,
): Promise<void> {
  const run = await readRun();
  if (!run || sender.tab?.id !== run.tabId || run.steps[run.index] !== step) return;
  const index = run.index + 1;
  const next = run.steps[index];
  if (next === undefined) {
    await closeRun(run);
    return;
  }
  await writeRun({ ...run, index });
  await browser.tabs.update(run.tabId, { url: kingLmsAutoSyncStepUrl(next) }).catch(clearRun);
}

async function isAutoSyncTab(sender: KingLmsAutoSyncSender): Promise<{ auto: boolean }> {
  const run = await readRun();
  return { auto: !!run && sender.tab?.id === run.tabId };
}

async function abortFromTab(sender: KingLmsAutoSyncSender): Promise<void> {
  const run = await readRun();
  if (run && sender.tab?.id === run.tabId) await closeRun(run);
}

async function timeout(runId: unknown): Promise<void> {
  const run = await readRun();
  if (run && run.runId === runId) await closeRun(run);
}

/** 自動更新用のタブが閉じられた・表示されたら、記録だけ消す（表示されたタブは閉じない） */
async function forgetTab(tabId: number): Promise<void> {
  const run = await readRun();
  if (run?.tabId === tabId) await clearRun();
}

/** 届いたメッセージに対する処理。この機能のメッセージでなければ null */
export function kingLmsAutoSyncTask(
  message: unknown,
  sender: KingLmsAutoSyncSender,
  nowMs = Date.now(),
): (() => Promise<unknown>) | null {
  if (typeof message !== 'object' || message === null) return null;
  const msg = message as { type?: unknown; step?: unknown; runId?: unknown };
  switch (msg.type) {
    case KING_LMS_AUTO_SYNC.start:
      return () => start(sender, nowMs);
    case KING_LMS_AUTO_SYNC.timeout:
      return () => timeout(msg.runId);
    case KING_LMS_AUTO_SYNC.whoami:
      return () => isAutoSyncTab(sender);
    case KING_LMS_AUTO_SYNC.stepDone:
      return isKingLmsAutoSyncStep(msg.step)
        ? () => completeStep(sender, msg.step as KingLmsAutoSyncStep)
        : null;
    case KING_LMS_AUTO_SYNC.abort:
      return () => abortFromTab(sender);
    default:
      return null;
  }
}

/** 受け取ったメッセージを順番に処理する（テストから直接呼ぶ） */
export function handleKingLmsAutoSyncMessage(
  message: unknown,
  sender: KingLmsAutoSyncSender,
  nowMs = Date.now(),
): Promise<unknown> | null {
  const task = kingLmsAutoSyncTask(message, sender, nowMs);
  return task ? serialized(task) : null;
}

/** ポータルからの依頼と、裏のタブからの進み具合を受け付ける（background で 1 回だけ） */
export function registerKingLmsAutoSync(): void {
  browser.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    const pending = handleKingLmsAutoSyncMessage(message, sender);
    if (!pending) return undefined;
    pending.then(
      (result) => sendResponse(result ?? null),
      () => sendResponse(null),
    );
    return true;
  });
  browser.tabs.onRemoved.addListener((tabId) => {
    void serialized(() => forgetTab(tabId));
  });
  browser.tabs.onActivated.addListener(({ tabId }) => {
    void serialized(() => forgetTab(tabId));
  });
}
