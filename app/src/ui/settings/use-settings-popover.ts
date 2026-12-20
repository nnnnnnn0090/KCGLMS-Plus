/**
 * 設定ポップオーバーの閉じる動きと、位置合わせ・外側クリック・Escape の扱い。
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { PORTAL_DOM } from '../../contract/dom';
import { clearSettingsPopoverLayout, layoutSettingsPopover } from './settings-popover-layout';

const CLOSE_FALLBACK_MS = 300;

function easeCloseFrame(dialog: HTMLElement, progress: number, reduceMotion: boolean): void {
  const eased = progress * progress;
  dialog.style.opacity = String(1 - eased);
  if (!reduceMotion) {
    dialog.style.transform = `translateY(${-8 * eased}px) scale(${1 - 0.04 * eased})`;
  }
}

/**
 * 閉じる操作と同じイベント内でブラウザのアニメーションを開始する。
 * React の再描画や CSS class の反映順に依存させない。
 */
export function useSettingsPopoverClose(
  isOpen: boolean,
  popRef: RefObject<HTMLDivElement | null>,
  onClose: () => void,
  beforeClose: () => void,
) {
  const closingRef = useRef(false);
  const closeFrameRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [closing, setClosing] = useState(false);

  const cancelPending = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (closeFrameRef.current !== null) {
      window.cancelAnimationFrame(closeFrameRef.current);
      closeFrameRef.current = null;
    }
  }, []);

  const finishClose = useCallback(() => {
    if (!closingRef.current) return;
    closingRef.current = false;
    cancelPending();
    setClosing(false);
    onClose();
  }, [onClose, cancelPending]);

  const requestClose = useCallback(() => {
    beforeClose();
    if (!isOpen || closingRef.current) return;
    closingRef.current = true;
    setClosing(true);

    const dialog = popRef.current?.querySelector<HTMLElement>('.p-settings-dialog') ?? null;
    if (!dialog) {
      closeTimerRef.current = window.setTimeout(finishClose, CLOSE_FALLBACK_MS);
      return;
    }
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduceMotion ? 140 : 240;
    const startedAt = performance.now();
    dialog.style.opacity = '1';
    dialog.style.willChange = reduceMotion ? 'opacity' : 'opacity, transform';
    if (!reduceMotion) dialog.style.transform = 'translateY(0) scale(1)';

    const renderCloseFrame = (now: number) => {
      if (!closingRef.current) return;
      const progress = Math.min(1, Math.max(0, (now - startedAt) / duration));
      easeCloseFrame(dialog, progress, reduceMotion);
      if (progress < 1) {
        closeFrameRef.current = window.requestAnimationFrame(renderCloseFrame);
        return;
      }
      finishClose();
    };
    closeFrameRef.current = window.requestAnimationFrame(renderCloseFrame);
    closeTimerRef.current = window.setTimeout(finishClose, duration + 80);
  }, [beforeClose, finishClose, isOpen, popRef]);

  // 親から閉じられた場合や unmount 時に、保留中の終了処理を破棄する。
  useEffect(() => {
    if (isOpen) return;
    closingRef.current = false;
    cancelPending();
    setClosing(false);
  }, [isOpen, cancelPending]);

  useEffect(
    () => () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      if (closeFrameRef.current !== null) window.cancelAnimationFrame(closeFrameRef.current);
    },
    [],
  );

  return { closing, requestClose };
}

/**
 * 設定ボタンを基準に、パネルを画面の中に収める
 * （`#portal-overlay .p-settings-pop` の `left: 0` より、CSS 変数で決めた位置を優先する）。
 */
export function useSettingsPopoverLayout(
  isOpen: boolean,
  popRef: RefObject<HTMLDivElement | null>,
  /** 中身（タブ・更新のお知らせなど）が変わると大きさが変わるので、そのたびに測り直す */
  layoutKey: string,
): void {
  useLayoutEffect(() => {
    if (!isOpen) return;
    const el = popRef.current;
    if (!el) return;
    const dialog = el.querySelector('.p-settings-dialog') as HTMLElement | null;

    function clamp() {
      const anchor = document.getElementById('p-open-settings');
      if (!anchor) return;
      layoutSettingsPopover(el!, anchor, dialog);
    }

    clamp();
    const raf = window.requestAnimationFrame(clamp);
    window.addEventListener('resize', clamp);
    window.addEventListener('scroll', clamp, true);
    const headerActions = document.querySelector(`#${PORTAL_DOM.overlayRoot} .p-header-actions`);
    const roHeader = new ResizeObserver(clamp);
    if (headerActions instanceof HTMLElement) roHeader.observe(headerActions);
    const roDialog = new ResizeObserver(clamp);
    if (dialog) roDialog.observe(dialog);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', clamp);
      window.removeEventListener('scroll', clamp, true);
      roHeader.disconnect();
      roDialog.disconnect();
      clearSettingsPopoverLayout(el, dialog);
    };
  }, [isOpen, popRef, layoutKey]);
}

/** パネルの外側として扱わない要素（設定ボタン自体はヘッダー側でトグル処理する） */
const INSIDE_IDS = ['p-settings-modal-root', 'p-licenses-modal-root', 'p-open-settings'];

function isInsideSettingsUi(target: Node, pop: HTMLElement | null): boolean {
  if (pop?.contains(target)) return true;
  return INSIDE_IDS.some((id) => document.getElementById(id)?.contains(target));
}

/** パネル外クリックで閉じる（テーマスタジオを開いている間は閉じない） */
export function useCloseOnOutsidePointer(
  active: boolean,
  popRef: RefObject<HTMLDivElement | null>,
  requestClose: () => void,
): void {
  useEffect(() => {
    if (!active) return;
    const sel = `#${PORTAL_DOM.overlayRoot}`;
    const root = (popRef.current?.closest(sel) ??
      document.getElementById(PORTAL_DOM.overlayRoot)) as HTMLElement | null;
    if (!root) return;
    function onPointerDown(e: PointerEvent) {
      if (document.getElementById('p-theme-studio-root')) return;
      if (isInsideSettingsUi(e.target as Node, popRef.current)) return;
      requestClose();
    }
    root.addEventListener('pointerdown', onPointerDown);
    return () => root.removeEventListener('pointerdown', onPointerDown);
  }, [active, popRef, requestClose]);
}

interface ClosableModal {
  open: boolean;
  closing: boolean;
  requestClose: () => void;
}

/** Escape キー：モーダル優先で閉じる → 設定パネル */
export function useEscapeToClose(
  isOpen: boolean,
  licenses: ClosableModal,
  changelog: ClosableModal,
  requestClose: () => void,
): void {
  const { open: licensesOpen, closing: licensesClosing, requestClose: closeLicenses } = licenses;
  const {
    open: changelogOpen,
    closing: changelogClosing,
    requestClose: closeChangelog,
  } = changelog;
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      if (document.getElementById('p-theme-studio-root')) return;
      if (changelogClosing || licensesClosing) return;
      const closeModal = licensesOpen ? closeLicenses : changelogOpen ? closeChangelog : null;
      if (closeModal) {
        e.preventDefault();
        closeModal();
        return;
      }
      requestClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [
    isOpen,
    changelogOpen,
    changelogClosing,
    closeChangelog,
    licensesOpen,
    licensesClosing,
    closeLicenses,
    requestClose,
  ]);
}
