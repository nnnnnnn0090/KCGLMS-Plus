/**
 * ポータルを開いたときの自動更新（裏のタブで King LMS の課題・メッセージを取り込む）。
 * いつ何を取り込むかの判断と、background が保存する進み具合の形をまとめる。
 */

import { KING_LMS_ASSIGNMENT_SYNC_URL, KING_LMS_MESSAGES_SYNC_URL } from '../../contract/sync';
import { TIMING } from '../../contract/timing';
import { isRecord } from '../../lib/is-record';

/** 自動更新で取り込むものの種類 */
export type KingLmsAutoSyncStep = 'assignments' | 'messages';

/** 取り込む順番。課題のほうが時間がかかることが多いので先に始める */
const KING_LMS_AUTO_SYNC_STEPS: readonly KingLmsAutoSyncStep[] = ['assignments', 'messages'];

/** 前回の取り込み（または自動での試み）からこの時間がたつまでは、自動では取り込まない */
export const KING_LMS_AUTO_SYNC_MIN_INTERVAL_MS = 15 * 60_000;

/** 1 段階の上限。King LMS から応答がなくても、この時間がたったら次へ進む */
export const KING_LMS_AUTO_SYNC_STEP_MS = TIMING.kingLmsSyncSafetyMs;

/** 自動更新全体の上限。ログイン画面で止まったときなどは、この時間で裏のタブを閉じる */
export function kingLmsAutoSyncTimeoutMs(stepCount: number): number {
  return Math.max(1, stepCount) * KING_LMS_AUTO_SYNC_STEP_MS + 30_000;
}

/** 種類ごとの時刻（ミリ秒） */
export type KingLmsAutoSyncTimes = Partial<Record<KingLmsAutoSyncStep, number>>;

interface KingLmsAutoSyncPlanInput {
  nowMs: number;
  enabled: Record<KingLmsAutoSyncStep, boolean>;
  /** 保存済みデータを取り込んだ時刻 */
  capturedAt: KingLmsAutoSyncTimes;
  /** 自動での取り込みを最後に試した時刻 */
  attemptedAt: KingLmsAutoSyncTimes;
}

function isStep(value: unknown): value is KingLmsAutoSyncStep {
  return value === 'assignments' || value === 'messages';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** 時計が戻ったなどで未来の時刻になっているときは、最近とはみなさない */
function isRecent(at: number | undefined, nowMs: number): boolean {
  if (at === undefined) return false;
  const elapsed = nowMs - at;
  return elapsed >= 0 && elapsed < KING_LMS_AUTO_SYNC_MIN_INTERVAL_MS;
}

/** オンになっていて、前回の取り込みからも前回の試みからも 15 分以上たっているものだけを返す */
export function planKingLmsAutoSync(input: KingLmsAutoSyncPlanInput): KingLmsAutoSyncStep[] {
  return KING_LMS_AUTO_SYNC_STEPS.filter(
    (step) =>
      input.enabled[step] &&
      !isRecent(input.capturedAt[step], input.nowMs) &&
      !isRecent(input.attemptedAt[step], input.nowMs),
  );
}

/** 保存済みの `{ items, capturedAt }` から取り込んだ時刻を読む */
export function storedCapturedAt(raw: unknown): number | undefined {
  if (!isRecord(raw) || !isFiniteNumber(raw.capturedAt)) return undefined;
  return raw.capturedAt;
}

/** 保存された種類ごとの時刻を読む。数でない値は除く */
export function parseKingLmsAutoSyncTimes(raw: unknown): KingLmsAutoSyncTimes {
  const out: KingLmsAutoSyncTimes = {};
  if (!isRecord(raw)) return out;
  for (const step of KING_LMS_AUTO_SYNC_STEPS) {
    const at = raw[step];
    if (isFiniteNumber(at)) out[step] = at;
  }
  return out;
}

/** 段階ごとに裏のタブで開く URL（ログインを通してから目的のページへ移る） */
export function kingLmsAutoSyncStepUrl(step: KingLmsAutoSyncStep): string {
  return step === 'assignments' ? KING_LMS_ASSIGNMENT_SYNC_URL : KING_LMS_MESSAGES_SYNC_URL;
}

/** background が保存する、今の自動更新の状態 */
export interface KingLmsAutoSyncRun {
  runId: string;
  tabId: number;
  steps: KingLmsAutoSyncStep[];
  /** steps のうち、今取り込んでいる段階の位置 */
  index: number;
  startedAt: number;
}

/** 保存された自動更新の状態を読む。形が違えば null */
export function parseKingLmsAutoSyncRun(raw: unknown): KingLmsAutoSyncRun | null {
  if (!isRecord(raw)) return null;
  const { runId, tabId, steps, index, startedAt } = raw;
  if (typeof runId !== 'string' || runId === '') return null;
  if (!isFiniteNumber(tabId) || !isFiniteNumber(index) || !isFiniteNumber(startedAt)) return null;
  if (!Array.isArray(steps) || steps.length === 0 || !steps.every(isStep)) return null;
  if (!Number.isInteger(index) || index < 0 || index >= steps.length) return null;
  return { runId, tabId, steps: [...steps], index, startedAt };
}

/** 始めた時刻が少し先に見えるのは、読み取りの順番のずれとして許す */
const CLOCK_SKEW_MS = 60_000;

/** 上限の時間を過ぎても残っている記録（background が途中で止まったときなど） */
export function isKingLmsAutoSyncRunStale(run: KingLmsAutoSyncRun, nowMs: number): boolean {
  const elapsed = nowMs - run.startedAt;
  return elapsed < -CLOCK_SKEW_MS || elapsed > kingLmsAutoSyncTimeoutMs(run.steps.length);
}

/** 今取り込んでいる段階。古く残った記録は無視する */
export function activeKingLmsAutoSyncStep(
  run: KingLmsAutoSyncRun | null,
  nowMs: number,
): KingLmsAutoSyncStep | null {
  if (!run || isKingLmsAutoSyncRunStale(run, nowMs)) return null;
  return run.steps[run.index] ?? null;
}

/** 自動更新で取り込むものの種類か */
export function isKingLmsAutoSyncStep(value: unknown): value is KingLmsAutoSyncStep {
  return isStep(value);
}
