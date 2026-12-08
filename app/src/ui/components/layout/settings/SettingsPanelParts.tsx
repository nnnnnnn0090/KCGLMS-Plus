/**
 * 設定パネルの見た目の部品（タブ、更新のお知らせ、タブの中身、フッター）。
 */

import type { Settings } from '../../../../context/settings';
import type { CustomTheme } from '../../../../domain/themes';
import { EXTENSION_PROMO_ORIGIN } from '../../../../contract/origins';
import type { I18nMessages } from '../../../../domain/i18n/messages';
import {
  SettingsFeedbackSection,
  SettingsCplanSection,
  SettingsHome2ChangelogSection,
  SettingsLanguageSection,
  SettingsPortalOnlySections,
  SettingsThemeSection,
  SettingsWebMailSection,
} from './SettingsPanelSections';
import { SettingsFontSection } from './SettingsFontSection';

export type SettingsTab = 'appearance' | 'connections' | 'support';

/** 各セクションに渡す、設定の読み書きと操作 */
export interface SettingsSectionActions {
  settings: Settings;
  onThemeChange: (name: string) => void;
  onSettingChange: <K extends keyof Settings>(key: K, value: Settings[K]) => void | Promise<void>;
  onReplayGuidedTour: () => void;
  onOpenChangelog: () => void;
  onOpenLicenses: () => void;
  onEditorOpen: (theme: CustomTheme | 'new') => void;
  t: I18nMessages;
}

export function SettingsTabs({
  t,
  activeTab,
  onSelect,
}: {
  t: I18nMessages;
  activeTab: SettingsTab;
  onSelect: (tab: SettingsTab) => void;
}) {
  const tabs: Array<[SettingsTab, string]> = [
    ['appearance', t.settings.general],
    ['connections', t.settings.connections],
    ['support', t.settings.support],
  ];
  return (
    <div className="p-settings-tabs" role="tablist" aria-label={t.settings.title}>
      {tabs.map(([tab, label]) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={activeTab === tab}
          className={activeTab === tab ? 'is-active' : undefined}
          onClick={() => onSelect(tab)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function SettingsUpdateCallout({
  t,
  currentVersion,
  latestVersion,
}: {
  t: I18nMessages;
  currentVersion: string;
  latestVersion: string;
}) {
  return (
    <div className="p-settings-update-callout" role="status" aria-live="polite">
      <p className="p-settings-update-callout-title">{t.settings.updateAvailableTitle}</p>
      <p className="p-settings-update-callout-body">
        {t.settings.updateAvailableBody(currentVersion, latestVersion)}
      </p>
      <p className="p-settings-update-callout-hint">{t.settings.updateAvailableHint}</p>
    </div>
  );
}

function SettingsLegalSection({
  t,
  onOpenLicenses,
}: {
  t: I18nMessages;
  onOpenLicenses: () => void;
}) {
  return (
    <div className="p-settings-section p-settings-section-licenses p-settings-section--about">
      <div className="p-settings-section-title">{t.settings.about}</div>
      <div className="p-settings-action-stack">
        <div className="p-settings-row p-settings-row-actions p-settings-tour-replay">
          <button type="button" className="p-settings-tour-replay-btn" onClick={onOpenLicenses}>
            {t.settings.openLicenses}
          </button>
        </div>
        <div className="p-settings-row p-settings-row-actions p-settings-tour-replay">
          <a
            className="p-settings-tour-replay-btn"
            href={`${EXTENSION_PROMO_ORIGIN}/privacy-policy`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.settings.openPrivacyPolicy}
          </a>
        </div>
      </div>
    </div>
  );
}

function PortalOnlySections({ group, a }: { group: SettingsTab; a: SettingsSectionActions }) {
  return (
    <SettingsPortalOnlySections
      group={group}
      settings={a.settings}
      onSettingChange={a.onSettingChange}
      onReplayGuidedTour={a.onReplayGuidedTour}
      onOpenChangelog={a.onOpenChangelog}
    />
  );
}

/** 学ポータルの設定: 一般・連携・サポートのタブごとに中身を出す */
export function SettingsPortalTabPanel({
  activeTab,
  actions: a,
}: {
  activeTab: SettingsTab;
  actions: SettingsSectionActions;
}) {
  return (
    <div className="p-settings-tab-panel" role="tabpanel" key={activeTab}>
      {activeTab === 'appearance' ? (
        <>
          <SettingsThemeSection
            settings={a.settings}
            onThemeChange={a.onThemeChange}
            onEditorOpen={a.onEditorOpen}
          />
          <SettingsLanguageSection settings={a.settings} onSettingChange={a.onSettingChange} />
          <SettingsFontSection settings={a.settings} onSettingChange={a.onSettingChange} />
          <PortalOnlySections group="appearance" a={a} />
        </>
      ) : null}

      {activeTab === 'connections' ? (
        <>
          <PortalOnlySections group="connections" a={a} />
          <SettingsCplanSection settings={a.settings} onSettingChange={a.onSettingChange} />
          <SettingsWebMailSection
            settings={a.settings}
            variant="portal"
            onSettingChange={a.onSettingChange}
          />
        </>
      ) : null}

      {activeTab === 'support' ? (
        <>
          <PortalOnlySections group="support" a={a} />
          <SettingsFeedbackSection />
          <SettingsLegalSection t={a.t} onOpenLicenses={a.onOpenLicenses} />
        </>
      ) : null}
    </div>
  );
}

/** Home2 Web メールの設定: タブを分けずに並べる */
export function SettingsHome2Panel({ actions: a }: { actions: SettingsSectionActions }) {
  return (
    <>
      <SettingsLanguageSection settings={a.settings} onSettingChange={a.onSettingChange} />
      <SettingsFontSection settings={a.settings} onSettingChange={a.onSettingChange} />
      <SettingsThemeSection
        settings={a.settings}
        onThemeChange={a.onThemeChange}
        onEditorOpen={a.onEditorOpen}
      />
      <SettingsWebMailSection
        settings={a.settings}
        variant="home2"
        onSettingChange={a.onSettingChange}
      />
      <SettingsFeedbackSection />
      <SettingsHome2ChangelogSection onOpenChangelog={a.onOpenChangelog} />
      <SettingsLegalSection t={a.t} onOpenLicenses={a.onOpenLicenses} />
    </>
  );
}

export function SettingsFooter({ t, version }: { t: I18nMessages; version: string }) {
  return (
    <div className="p-settings-footer">
      <p className="p-settings-credit" role="note">
        Created by{' '}
        <a
          className="p-settings-credit-link"
          href="https://x.com/nnnnnnn0090"
          target="_blank"
          rel="noopener noreferrer"
        >
          nnnnnnn0090
        </a>
      </p>
      <p className="p-settings-version" role="note">
        {t.settings.version(version)}
      </p>
    </div>
  );
}

/** 設定ダイアログの中身。latestVersion は更新があるときだけ渡す */
export function SettingsDialog({
  t,
  variant,
  activeTab,
  onSelectTab,
  latestVersion,
  version,
  actions,
}: {
  t: I18nMessages;
  variant: 'portal' | 'home2';
  activeTab: SettingsTab;
  onSelectTab: (tab: SettingsTab) => void;
  latestVersion: string | null;
  version: string;
  actions: SettingsSectionActions;
}) {
  return (
    <div
      className="p-settings-dialog"
      id="p-settings-dialog"
      role="dialog"
      aria-modal={false}
      aria-labelledby="p-settings-heading"
      tabIndex={-1}
    >
      <div className="p-settings-nav">
        <h2 id="p-settings-heading">{t.settings.title}</h2>
        {variant === 'portal' ? (
          <SettingsTabs t={t} activeTab={activeTab} onSelect={onSelectTab} />
        ) : null}
      </div>
      {latestVersion && version ? (
        <SettingsUpdateCallout t={t} currentVersion={version} latestVersion={latestVersion} />
      ) : null}
      {variant === 'portal' ? (
        <SettingsPortalTabPanel activeTab={activeTab} actions={actions} />
      ) : (
        <SettingsHome2Panel actions={actions} />
      )}
      {version ? <SettingsFooter t={t} version={version} /> : null}
    </div>
  );
}
