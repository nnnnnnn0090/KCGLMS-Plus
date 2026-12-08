/**
 * 設定パネルコンポーネント。
 * ヘッダーの「設定」ボタンの直下に表示されるポップオーバー形式のダイアログ。
 * カラーテーマ、（ポータル時）ホームの装飾・表示設定、Web メール、フィードバック（.env で設定したときのみフォーム・Discord）、（Home2 時）チェンジログ、
 * バージョン表記などをまとめるパネル。表示設定内の操作は案内再表示 → チェンジログ → King LMS 再取得の順。
 */

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type RefObject,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import type { Settings } from '../../../../context/settings';
import type { CustomTheme } from '../../../../domain/themes';
import { readExtensionVersion } from '../../../../lib/extension-version';
import { PORTAL_DOM } from '../../../../contract/dom';
import { useExtensionUpdateAvailable } from '../../../../hooks/useExtensionUpdateAvailable';
import { useI18n } from '../../../../i18n';
import { SettingsChangelogModal } from './SettingsChangelogModal';
import { SettingsLicensesModal } from './SettingsLicensesModal';
import { ThemeStudio } from './ThemeStudio';
import {
  SettingsDialog,
  type SettingsSectionActions,
  type SettingsTab,
} from './SettingsPanelParts';
import { useChangelogModal, useLicensesModal } from './use-settings-modals';
import {
  useCloseOnOutsidePointer,
  useEscapeToClose,
  useSettingsPopoverClose,
  useSettingsPopoverLayout,
} from './use-settings-popover';

const extensionVersion = readExtensionVersion();

// ─── 型 ───────────────────────────────────────────────────────────────────

interface SettingsPanelProps {
  /** ポップオーバー外枠 DOM（Escape 連携などで他フックから参照する） */
  popoverSurfaceRef?: Ref<HTMLDivElement | null>;
  isOpen: boolean;
  settings: Settings;
  onClose: () => void;
  onThemeChange: (name: string) => void;
  onSettingChange: <K extends keyof Settings>(key: K, value: Settings[K]) => void | Promise<void>;
  /** 初回案内チュートリアルを先頭から再表示する */
  onReplayGuidedTour: () => void;
  /** Home2 Mail ではカラーテーマとバージョンのみ */
  variant?: 'portal' | 'home2';
}

export interface SettingsPanelHandle {
  /** 閉じるアニメーションを開始する（ヘッダーの設定ボタンから呼ばれる） */
  requestClose: () => void;
}

// ─── コンポーネント ────────────────────────────────────────────────────────

/** ポップオーバーの DOM を、自分の ref と呼び出し側の ref の両方に渡す */
function assignRef(target: Ref<HTMLDivElement | null> | undefined, node: HTMLDivElement | null) {
  if (target == null) return;
  if (typeof target === 'function') target(node);
  else (target as RefObject<HTMLDivElement | null>).current = node;
}

export const SettingsPanel = forwardRef<SettingsPanelHandle, SettingsPanelProps>(
  function SettingsPanel(
    {
      popoverSurfaceRef,
      isOpen,
      settings,
      onClose,
      onThemeChange,
      onSettingChange,
      onReplayGuidedTour,
      variant = 'portal',
    },
    ref,
  ) {
    const { t } = useI18n();
    const { latestVersion, updateAvailable } = useExtensionUpdateAvailable();
    const popRef = useRef<HTMLDivElement>(null);
    const changelog = useChangelogModal(t);
    const licenses = useLicensesModal();
    const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');
    /** 設定パネル外で保持し、パネル閉鎖後も ThemeStudio を残す */
    const [themeStudioEditing, setThemeStudioEditing] = useState<CustomTheme | 'new' | null>(null);

    const { reset: resetChangelog } = changelog;
    const { reset: resetLicenses } = licenses;
    const resetModals = useCallback(() => {
      resetChangelog();
      resetLicenses();
    }, [resetChangelog, resetLicenses]);

    useEffect(() => {
      if (!isOpen) resetModals();
    }, [isOpen, resetModals]);

    const { closing, requestClose } = useSettingsPopoverClose(isOpen, popRef, onClose, resetModals);
    useImperativeHandle(ref, () => ({ requestClose }), [requestClose]);

    const openThemeStudio = useCallback(
      (theme: CustomTheme | 'new') => {
        setThemeStudioEditing(theme);
        // 実画面プレビューのため設定ポップを閉じる（スタジオは親 state で維持）
        requestClose();
      },
      [requestClose],
    );

    useSettingsPopoverLayout(
      isOpen,
      popRef,
      `${activeTab}|${updateAvailable}|${latestVersion}|${variant}`,
    );
    useCloseOnOutsidePointer(isOpen && !closing, popRef, requestClose);
    useEscapeToClose(isOpen, licenses, changelog, requestClose);

    function assignPopSurface(node: HTMLDivElement | null): void {
      popRef.current = node;
      assignRef(popoverSurfaceRef, node);
    }

    const overlayEl =
      typeof document !== 'undefined' ? document.getElementById(PORTAL_DOM.overlayRoot) : null;

    const actions: SettingsSectionActions = {
      settings,
      onThemeChange,
      onSettingChange,
      onReplayGuidedTour,
      onOpenChangelog: changelog.openModal,
      onOpenLicenses: licenses.openModal,
      onEditorOpen: openThemeStudio,
      t,
    };

    const settingsPop =
      isOpen || closing ? (
        <div
          ref={assignPopSurface}
          className={`p-settings-pop${closing ? ' is-closing' : ''}`}
          id="p-settings-pop"
          aria-hidden={!isOpen}
        >
          <SettingsDialog
            t={t}
            variant={variant}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            latestVersion={updateAvailable ? latestVersion : null}
            version={extensionVersion}
            actions={actions}
          />
        </div>
      ) : null;

    return (
      <>
        {settingsPop && overlayEl ? createPortal(settingsPop, overlayEl) : null}
        {themeStudioEditing ? (
          <ThemeStudio
            theme={themeStudioEditing === 'new' ? undefined : themeStudioEditing}
            baseRef={settings.theme}
            onClose={() => setThemeStudioEditing(null)}
          />
        ) : null}
        <SettingsChangelogModal
          overlayEl={overlayEl}
          mounted={changelog.open || changelog.closing}
          closing={changelog.closing}
          loading={changelog.loading}
          err={changelog.err}
          list={changelog.list}
          modalRootRef={changelog.rootRef}
          closeButtonRef={changelog.closeButtonRef}
          onRequestClose={changelog.requestClose}
        />
        <SettingsLicensesModal
          overlayEl={overlayEl}
          mounted={licenses.open || licenses.closing}
          closing={licenses.closing}
          modalRootRef={licenses.rootRef}
          closeButtonRef={licenses.closeButtonRef}
          onRequestClose={licenses.requestClose}
        />
      </>
    );
  },
);
