/** 初回の案内で使う型。 */

import type { ReactNode, RefObject } from 'react';
import type { I18nMessages } from '../../domain/i18n/messages';

/**
 * - language: 言語の選択
 * - tour: 初期設定（テーマ・フォント・週の始まり・キャラクター・同期）
 * - spotlight: ホームの案内（周りを暗くして機能を1つずつ紹介）
 * - done: 完了のカード
 * - confetti: 完了のカードが消えた後の紙吹雪
 */
export type TourPhase = 'loading' | 'language' | 'tour' | 'spotlight' | 'done' | 'confetti' | 'off';

/** 初期設定の手順 1 つ */
export interface TourStep {
  kind: 'welcome' | 'theme' | 'font' | 'weekStart' | 'character' | 'sync' | 'done';
  id: string;
}

/** {@link GuidedTour} に渡すもの */
export interface GuidedTourProps {
  route: import('../../domain/portal/router').PortalRoute;
  settingsReady: boolean;
  /** 課題カレンダーを隠しているか（隠していれば案内でも飛ばす） */
  hideAssignmentCalendar?: boolean;
  guidedTourReplayToken?: number;
}

/** 初期設定の手順のカードに共通して渡すもの（枠・進み具合・操作ボタン） */
export interface TourStepCardProps {
  stepId: string;
  t: I18nMessages;
  cardRef: RefObject<HTMLDivElement | null>;
  dockExiting: boolean;
  previewGuard: ReactNode;
  progress: ReactNode;
  actions: ReactNode;
}
