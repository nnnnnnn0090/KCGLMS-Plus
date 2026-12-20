/**
 * 初回ホーム表示時のオンボーディング。
 *
 *   言語の選択 → 初期設定（テーマ・週の始まり・キャラクター・同期）
 *   → ホームの案内（SpotlightTour）→ 完了
 */

import { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import { PAGE, SK } from '../../contract/storage-keys';
import storage from '../../services/storage';
import { usePortalDom } from '../context/portalDom';
import { useSettings } from '../context/settings';
import { useI18n } from '../i18n';
import { LanguagePicker } from './LanguagePicker';
import type { AppLanguage } from '../../domain/i18n/languages';
import {
  DOCK_EXIT_MS,
  DONE_STEP,
  FINISH_FADE_MS,
  FINISH_WAIT_MS,
  STEPS,
  tourSteps,
} from './constants';
import {
  detectPortalSyncData,
  getPortalMyLinksSyncEnabled,
} from '../../services/sync/settings-sync';
import { GuidedTourSteps } from './GuidedTourSteps';
import { isSetupDockStep, scrollThemePreviewToCalendar } from './setup-scroll';
import { SpotlightTour } from './SpotlightTour';
import { TourConfetti } from './TourConfetti';
import type { GuidedTourProps, TourPhase, TourStep } from './types';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 初回の案内（言語の選択 → 初期設定 → ホームの案内 → 完了）。済んでいれば何も出さない */
export function GuidedTour({ route, settingsReady, guidedTourReplayToken = 0 }: GuidedTourProps) {
  const { language, t } = useI18n();
  const { settings, updateSetting, updateTheme } = useSettings();
  const { overlayRoot } = usePortalDom();
  const [steps, setSteps] = useState<TourStep[]>(STEPS);
  const [phase, setPhase] = useState<TourPhase>('loading');
  const [stepIndex, setStepIndex] = useState(0);
  const stepIndexRef = useRef(0);
  useEffect(() => {
    stepIndexRef.current = stepIndex;
  }, [stepIndex]);
  const [dockExiting, setDockExiting] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [finishingFade, setFinishingFade] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const dockTransitionTimerRef = useRef<number | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (route.page !== PAGE.HOME || !settingsReady) {
      setPhase('off');
      return;
    }
    let cancelled = false;
    void storage.get([SK.portalGuidedTourDone, SK.portalLanguagePickerDone]).then((data) => {
      if (cancelled) return;
      if (data[SK.portalGuidedTourDone]) {
        setPhase('off');
        return;
      }
      setPhase(data[SK.portalLanguagePickerDone] ? 'tour' : 'language');
      // マイリンクにほかの端末の設定があれば、同期をようこその直後に聞く。
      // 確認は待たずに案内を出し、ようこそ（か言語の選択）にいるあいだに分かれば並べ替える。
      void Promise.all([getPortalMyLinksSyncEnabled(), detectPortalSyncData()]).then(
        ([syncEnabled, found]) => {
          if (cancelled || syncEnabled || !found || stepIndexRef.current > 0) return;
          setSteps(tourSteps(true));
        },
      );
    });
    return () => {
      cancelled = true;
    };
  }, [route.page, settingsReady]);

  useEffect(() => {
    if (guidedTourReplayToken === 0) return;
    if (route.page !== PAGE.HOME || !settingsReady) return;
    setStepIndex(0);
    setCelebrating(false);
    setFinishingFade(false);
    setPhase('tour');
  }, [guidedTourReplayToken, route.page, settingsReady]);

  const handleLanguageChange = useCallback(
    (nextLanguage: AppLanguage) => {
      updateSetting('language', nextLanguage);
    },
    [updateSetting],
  );

  const handleLanguageConfirm = useCallback(
    (nextLanguage: AppLanguage) => {
      updateSetting('language', nextLanguage);
      // 保存の完了を待たずに次へ進む。保存に時間がかかっても、空の枠のまま止まらないようにする。
      setStepIndex(0);
      setPhase('tour');
      void storage.set({ [SK.portalLanguagePickerDone]: true });
    },
    [updateSetting],
  );

  const currentStep = phase === 'done' ? DONE_STEP : steps[stepIndex];

  const clearTimers = useCallback(() => {
    if (dockTransitionTimerRef.current !== null) {
      window.clearTimeout(dockTransitionTimerRef.current);
      dockTransitionTimerRef.current = null;
    }
    if (celebrationTimerRef.current !== null) {
      window.clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = null;
    }
  }, []);

  const finishTour = useCallback(() => {
    clearTimers();
    void storage.set({ [SK.portalGuidedTourDone]: true });
    overlayRoot.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    setCelebrating(false);
    setFinishingFade(false);
    setDockExiting(false);
    setPhase('off');
  }, [clearTimers, overlayRoot]);

  const celebrateAndFinishTour = useCallback(() => {
    if (celebrating) return;
    void storage.set({ [SK.portalGuidedTourDone]: true });
    setCelebrating(true);
    celebrationTimerRef.current = window.setTimeout(() => {
      if (prefersReducedMotion()) {
        celebrationTimerRef.current = null;
        overlayRoot.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        setPhase('off');
        return;
      }
      setFinishingFade(true);
      celebrationTimerRef.current = window.setTimeout(() => {
        celebrationTimerRef.current = null;
        overlayRoot.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        setPhase('confetti');
      }, FINISH_FADE_MS);
    }, FINISH_WAIT_MS);
  }, [celebrating, overlayRoot]);

  const endConfetti = useCallback(() => setPhase('off'), []);

  /** 下のドックを閉じるアニメーションのあとで次へ進む */
  const leaveStep = useCallback(
    (next: () => void) => {
      if (dockExiting) return;
      if (!isSetupDockStep(currentStep) || prefersReducedMotion()) {
        next();
        return;
      }
      setDockExiting(true);
      dockTransitionTimerRef.current = window.setTimeout(() => {
        dockTransitionTimerRef.current = null;
        next();
        setDockExiting(false);
      }, DOCK_EXIT_MS);
    },
    [currentStep, dockExiting],
  );

  const goNext = useCallback(() => {
    if (stepIndex >= steps.length - 1) {
      leaveStep(() => setPhase('spotlight'));
      return;
    }
    leaveStep(() => setStepIndex(stepIndex + 1));
  }, [leaveStep, stepIndex, steps.length]);

  const goBack = useCallback(() => {
    if (stepIndex <= 0) return;
    leaveStep(() => setStepIndex(stepIndex - 1));
  }, [leaveStep, stepIndex]);

  const backFromSpotlight = useCallback(() => {
    setStepIndex(steps.length - 1);
    setPhase('tour');
  }, [steps.length]);

  const completeSpotlight = useCallback(() => {
    overlayRoot.scrollTo({ top: 0, left: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    setPhase('done');
  }, [overlayRoot]);

  useEffect(() => clearTimers, [clearTimers]);

  // 初期設定の手順では、選んだテーマが確かめやすい位置へスクロールする。
  useLayoutEffect(() => {
    if (phase !== 'tour' || !isSetupDockStep(currentStep) || currentStep?.kind === 'sync') return;
    scrollThemePreviewToCalendar(overlayRoot, prefersReducedMotion() ? 'auto' : 'smooth');
  }, [currentStep, overlayRoot, phase]);

  useLayoutEffect(() => {
    if (phase !== 'tour' && phase !== 'done') return;
    const primary = cardRef.current?.querySelector('button.p-tour-primary');
    if (primary instanceof HTMLElement) primary.focus({ preventScroll: true });
  }, [phase, stepIndex]);

  // ホームの案内は SpotlightTour が自分でキーを扱う。
  useEffect(() => {
    if (phase !== 'tour' && phase !== 'done') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      finishTour();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [finishTour, phase]);

  if (phase === 'language') {
    return (
      <LanguagePicker
        initialLanguage={settings.language}
        onChange={handleLanguageChange}
        onConfirm={handleLanguageConfirm}
      />
    );
  }

  if (phase === 'spotlight') {
    return (
      <SpotlightTour
        overlayRoot={overlayRoot}
        t={t}
        onBack={backFromSpotlight}
        onComplete={completeSpotlight}
        onClose={finishTour}
      />
    );
  }

  if (phase === 'confetti') return <TourConfetti onFinish={endConfetti} />;

  if ((phase !== 'tour' && phase !== 'done') || !currentStep) return null;

  return (
    <GuidedTourSteps
      currentStep={currentStep}
      steps={phase === 'done' ? [DONE_STEP] : steps}
      stepIndex={phase === 'done' ? 0 : stepIndex}
      cardRef={cardRef}
      dockExiting={dockExiting}
      celebrating={celebrating}
      finishingFade={finishingFade}
      overlayRoot={overlayRoot}
      settings={settings}
      language={language}
      t={t}
      updateTheme={updateTheme}
      updateSetting={updateSetting}
      goBack={goBack}
      goNext={goNext}
      finishTour={finishTour}
      celebrateAndFinishTour={celebrateAndFinishTour}
    />
  );
}
