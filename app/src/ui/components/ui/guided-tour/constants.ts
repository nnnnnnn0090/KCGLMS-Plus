import type { TourStep } from './types';

/**
 * 初期設定の手順（中央のカード・下のドック）。このあと SpotlightTour でホームを案内し、
 * 最後に DONE_STEP を出す。
 */
export const STEPS: TourStep[] = [
  { kind: 'welcome', id: 'welcome' },
  { kind: 'theme', id: 'theme' },
  { kind: 'font', id: 'font' },
  { kind: 'weekStart', id: 'week-start' },
  { kind: 'character', id: 'character' },
  // 初期設定の最後に聞く。ここで選んだばかりの設定は、ほかの端末の古い設定より優先される。
  { kind: 'sync', id: 'sync' },
];

/** マイリンクに既存の設定があるときの「合わせるか」の手順 */
export const EXISTING_SYNC_STEP_ID = 'sync-existing';

/**
 * 初期設定の手順。マイリンクにほかの端末の設定があるときだけ、同期をようこその直後に聞く
 * （合わせると、そのあとのテーマ・フォントなどの手順にほかの端末の設定が出る）。
 * ないときは今までどおり最後に聞く。
 */
export function tourSteps(existingSyncData: boolean): TourStep[] {
  if (!existingSyncData) return STEPS;
  const rest = STEPS.filter((step) => step.kind !== 'welcome' && step.kind !== 'sync');
  return [STEPS[0], { kind: 'sync', id: EXISTING_SYNC_STEP_ID }, ...rest];
}

export const DONE_STEP: TourStep = { kind: 'done', id: 'done' };

/** 進み具合バーの幅（何番目 / 全体）。全体が 0 以下のときや最後を超えたときは満タン */
export function tourProgressWidth(current: number, total: number): string {
  if (!(total > 0)) return '100%';
  const ratio = Math.min(Math.max(current / total, 0), 1);
  return `${Number((ratio * 100).toFixed(4))}%`;
}

/** チュートリアルで勧めるテーマ（先頭が既定のパウダー） */
export const RECOMMENDED_THEME_KEYS = ['powder', 'dark', 'tokyoNight', 'cherryBlossom'] as const;

export const mascotIllustratorName = import.meta.env.VITE_MASCOT_ILLUSTRATOR_NAME?.trim() ?? '';
export const mascotIllustratorUrl = import.meta.env.VITE_MASCOT_ILLUSTRATOR_URL?.trim() ?? '';

export const DOCK_EXIT_MS = 180;
export const FINISH_WAIT_MS = 2000;
export const FINISH_FADE_MS = 360;
