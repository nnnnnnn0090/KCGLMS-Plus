/**
 * 画面下（または上）に一時的に出す通知（`#p-toast`）の状態と、表示時間の決まり。
 *
 * 表示は `ui/shared/Toast.tsx`、状態はこのフックが持つ。閉じるアニメーションが
 * 終わらない環境（動きを減らす設定など）でも、時間が来れば必ず消える。
 */

import { useState, useCallback, useRef } from 'react';
import { TIMING } from '../../contract/timing';

const DURATION_MS = TIMING.toastDefaultMs;
const CLOSE_FALLBACK_MS = TIMING.toastCloseFallbackMs;

/** トーストの表示状態 */
export interface ToastState {
  message: string;
  placement: 'bottom' | 'top';
  visible: boolean;
  closing: boolean;
}

/** {@link useToast} の show に渡す表示の指定 */
interface ToastShowOptions {
  placement?: 'bottom' | 'top';
  durationMs?: number;
}

/**
 * トーストを出すフック。
 *
 * @returns 表示状態 `toast`、表示する `show`、閉じるアニメーションの終わりを受ける `onAnimationEnd`
 */
export function useToast() {
  const [toast, setToast] = useState<ToastState>({
    message: '',
    placement: 'bottom',
    visible: false,
    closing: false,
  });
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelAnimRef = useRef<(() => void) | null>(null);

  const show = useCallback((msg: string, opts?: ToastShowOptions) => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (cancelAnimRef.current) {
      cancelAnimRef.current();
      cancelAnimRef.current = null;
    }

    setToast({
      message: msg,
      placement: opts?.placement ?? 'bottom',
      visible: true,
      closing: false,
    });

    const durationMs =
      typeof opts?.durationMs === 'number' && opts.durationMs > 0 ? opts.durationMs : DURATION_MS;
    hideTimerRef.current = setTimeout(() => {
      hideTimerRef.current = null;
      const reduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        setToast((prev) => ({ ...prev, visible: false, closing: false }));
        return;
      }
      setToast((prev) => ({ ...prev, closing: true }));
      const fallback = setTimeout(() => {
        cancelAnimRef.current = null;
        setToast((prev) => ({ ...prev, visible: false, closing: false }));
      }, CLOSE_FALLBACK_MS);
      cancelAnimRef.current = () => clearTimeout(fallback);
    }, durationMs);
  }, []);

  function onAnimationEnd(e: React.AnimationEvent<HTMLDivElement>) {
    if (e.animationName !== 'p-toast-out' && e.animationName !== 'p-toast-out-top') return;
    if (cancelAnimRef.current) {
      cancelAnimRef.current();
      cancelAnimRef.current = null;
    }
    setToast((prev) => ({ ...prev, visible: false, closing: false }));
  }

  return { toast, show, onAnimationEnd };
}

/** King LMS 同期完了トーストの表示時間 */
export function syncToastDurationMs(message: string): number | undefined {
  return message.length > 48 ? TIMING.toastSyncLongMs : undefined;
}

/** 拡張更新トーストの表示時間 */
export const extensionUpdateToastDurationMs = TIMING.toastUpdateMs;
