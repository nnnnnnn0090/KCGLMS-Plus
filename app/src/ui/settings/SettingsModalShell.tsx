/**
 * 設定パネルから開くモーダル（更新履歴・ライセンス）の共通の枠。
 * 背景、見出し、閉じるボタンを持ち、中身だけを差し替える。オーバーレイのルートへ portal で出す。
 */

import { createPortal } from 'react-dom';
import type { ReactNode, RefObject } from 'react';
import { useI18n } from '../i18n';

/** 開閉の状態と、フォーカスを戻すための参照（`use-settings-modals` が持つ） */
export interface SettingsModalState {
  overlayEl: HTMLElement | null;
  mounted: boolean;
  closing: boolean;
  modalRootRef: RefObject<HTMLDivElement | null>;
  closeButtonRef: RefObject<HTMLButtonElement | null>;
  onRequestClose: () => void;
}

/** モーダルの枠。`name` は要素の id に使う（`p-{name}-modal-root` など） */
export function SettingsModalShell({
  name,
  title,
  state,
  children,
}: {
  name: string;
  title: string;
  state: SettingsModalState;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const { overlayEl, mounted, closing, modalRootRef, closeButtonRef, onRequestClose } = state;
  if (!mounted || !overlayEl) return null;
  const titleId = `p-${name}-modal-title`;
  return createPortal(
    <div
      ref={modalRootRef}
      id={`p-${name}-modal-root`}
      className={`p-settings-modal-root${closing ? ' is-closing' : ''}`}
      role="presentation"
    >
      <button
        type="button"
        className="p-settings-modal-backdrop"
        aria-label={t.common.close}
        onClick={onRequestClose}
      />
      <div
        className="p-settings-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="p-settings-modal-head">
          <h2 id={titleId}>{title}</h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="p-settings-modal-close"
            aria-label={t.common.close}
            onClick={onRequestClose}
          >
            ×
          </button>
        </div>
        <div className="p-settings-modal-body">{children}</div>
      </div>
    </div>,
    overlayEl,
  );
}
