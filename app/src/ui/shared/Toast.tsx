/** 画面の上か下に少しの間だけ出る通知。出し入れは `useToast` が受け持つ。 */

import type { ToastState } from '../hooks/useToast';

interface ToastProps {
  toast: ToastState;
  onAnimationEnd: (e: React.AnimationEvent<HTMLDivElement>) => void;
}

/** 通知。閉じるアニメーションが終わったら `onAnimationEnd` で知らせる。 */
export function Toast({ toast, onAnimationEnd }: ToastProps) {
  if (!toast.visible) return null;
  const cls = [
    'p-toast',
    toast.placement === 'top' ? 'p-toast--top' : '',
    toast.closing ? 'p-toast--closing' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      id="p-toast"
      className={cls}
      role="status"
      aria-live="polite"
      onAnimationEnd={onAnimationEnd}
    >
      {toast.message}
    </div>
  );
}
