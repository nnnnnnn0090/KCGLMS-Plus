/**
 * オーバーレイ上部のヘッダー（学ポータル / Home2 Web メール）。
 * ホスト DOM からナビ・プロフィール・ログアウトを取り込み、設定ポップオーバーを差し込む。
 */

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Settings } from '../context/settings';
import { HOME2_MAIL_DEFAULT_URL, HOME2_ORIGIN } from '../../contract/origins';
import { PORTAL_DOM, PORTAL_HOST_DOM } from '../../contract/dom';
import { PORTAL_PAGE_PATHS } from '../../contract/api-paths';
import { useI18n } from '../i18n';
import type { AppLanguage } from '../../domain/i18n/languages';
import type { I18nMessages } from '../../domain/i18n/messages';
import { useExtensionUpdateAvailable } from '../hooks/useExtensionUpdateAvailable';
import { CommunityActivityDrawer } from '../community/CommunityActivityDrawer';
import { CommunityConsentDialog } from '../community/CommunityConsentDialog';
import {
  localizeHome2NavItems,
  localizePortalNavItems,
  readHostNavItems,
  type HeaderNavSource,
  type NavItem,
} from './header-nav';
import { hostHasLogout, logoutFromHost } from './header-logout';
import { HeaderNav } from './HeaderNav';
import { useHeaderNavFit } from './useHeaderNavFit';
import { useCommunityEntry } from '../community/useCommunityEntry';
import { EXTENSION_ASSETS, extensionAssetUrl } from '../../services/extension/assets';

// ─── カスタムフック ───────────────────────────────────────────────────────

function usePortalProfile(fallbackTitle: string) {
  const [profile, setProfile] = useState<{ name: string; href: string; title: string } | null>(
    null,
  );

  // マウント時に一度だけ DOM から取得。表示/非表示は呼び出し側で CSS クラスで制御する。
  useEffect(() => {
    const src = [
      ...document.querySelectorAll<HTMLAnchorElement>(`${PORTAL_HOST_DOM.profileLink}[href]`),
    ].find((a) => !a.closest(`#${PORTAL_DOM.overlayRoot}`));
    const name = src?.textContent?.trim() ?? '';
    if (!name) {
      setProfile(null);
      return;
    }
    let href: string = PORTAL_PAGE_PATHS.profile;
    try {
      href = new URL(src!.getAttribute('href') ?? PORTAL_PAGE_PATHS.profile, location.origin).href;
    } catch (error) {
      void error;
    }
    setProfile({ name, href, title: src!.getAttribute('title') ?? fallbackTitle });
  }, [fallbackTitle]);

  return profile;
}

// ─── コンポーネント ────────────────────────────────────────────────────────

interface HeaderProps {
  settings: Settings;
  settingsReady: boolean;
  settingsOpen: boolean;
  onSettingsToggle: () => void;
  settingsPopover: ReactNode;
  navSource?: HeaderNavSource;
}

function HeaderBrand({ navSource, t }: { navSource: HeaderNavSource; t: I18nMessages }) {
  if (navSource === 'home2-mail') {
    return (
      <a className="p-brand" href={HOME2_MAIL_DEFAULT_URL}>
        <img src={`${HOME2_ORIGIN}/ic.bmp`} width={28} height={28} alt="" />
        <span>{t.header.webMail}</span>
      </a>
    );
  }
  return (
    <a className="p-brand" href={PORTAL_PAGE_PATHS.home}>
      <img
        src={extensionAssetUrl(EXTENSION_ASSETS.activityIcon) ?? undefined}
        width={28}
        height={28}
        alt=""
      />
      <span>{t.header.portal}</span>
    </a>
  );
}

function CommunityEntryButton({
  t,
  expanded,
  onOpen,
}: {
  t: I18nMessages;
  expanded: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      className="p-community-activity-entry"
      aria-label={t.header.communityActivity}
      aria-expanded={expanded}
      aria-controls="p-community-activity-drawer"
      onClick={onOpen}
    >
      <img
        src={extensionAssetUrl(EXTENSION_ASSETS.activityIcon) ?? undefined}
        width={22}
        height={22}
        alt=""
      />
      <span>{t.header.communityActivity}</span>
    </button>
  );
}

function SettingsOpenButton({
  t,
  open,
  updateAvailable,
  onToggle,
}: {
  t: I18nMessages;
  open: boolean;
  updateAvailable: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className={`p-settings-open${updateAvailable ? ' has-update' : ''}`}
      id="p-open-settings"
      aria-expanded={open}
      aria-haspopup="dialog"
      aria-controls="p-settings-dialog"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      title={updateAvailable ? t.settings.updateAvailableTitle : undefined}
    >
      {updateAvailable && <span className="p-settings-update-pulse" aria-hidden="true" />}
      {t.header.settings}
    </button>
  );
}

function LogoutButton({ label, onLogout }: { label: string; onLogout: () => void }) {
  return (
    <button type="button" className="p-logout" onClick={onLogout}>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
      </svg>
      {label}
    </button>
  );
}

/** 「みんなの活動」と同意の画面は、ヘッダーの外（オーバーレイ直下）に出す */
function CommunityLayers({
  community,
  language,
}: {
  community: ReturnType<typeof useCommunityEntry>;
  language: AppLanguage;
}) {
  const container = document.getElementById(PORTAL_DOM.overlayRoot) ?? document.body;
  return (
    <>
      {community.activityOpen
        ? createPortal(
            <CommunityActivityDrawer
              language={language}
              apiOrigin={community.apiOrigin}
              onClose={community.close}
            />,
            container,
          )
        : null}
      {community.consentOpen
        ? createPortal(
            <CommunityConsentDialog
              language={language}
              onCancel={community.close}
              onAccept={() => void community.accept()}
            />,
            container,
          )
        : null}
    </>
  );
}

/** ページ上部のヘッダー（ロゴ、メニュー、プロフィール、設定、ログアウト） */
export function Header({
  settings,
  settingsReady,
  settingsOpen,
  onSettingsToggle,
  settingsPopover,
  navSource = 'portal',
}: HeaderProps) {
  const { t, language } = useI18n();
  const { updateAvailable } = useExtensionUpdateAvailable();
  const [rawNavItems, setRawNavItems] = useState<NavItem[]>([]);
  const [showLogout, setShowLogout] = useState(navSource === 'portal');
  const community = useCommunityEntry(navSource);
  const profile = usePortalProfile(t.header.profileTitle);

  const navItems = useMemo(() => {
    if (navSource === 'portal') return localizePortalNavItems(rawNavItems, t, language);
    return localizeHome2NavItems(rawNavItems, t);
  }, [rawNavItems, navSource, t, language]);

  // メニューが 1 行に収まらないときは 2 段目に回す（項目もボタンも隠さない）
  const navFit = useHeaderNavFit(navItems);

  useEffect(() => {
    setRawNavItems(readHostNavItems(navSource));
    setShowLogout(hostHasLogout(navSource));
  }, [navSource]);

  function handleLogout() {
    community.close();
    logoutFromHost(navSource);
  }

  return (
    <>
      <header className={`p-header${navFit.stacked ? ' is-nav-stacked' : ''}`}>
        <div className="p-header-inner" ref={navFit.ref}>
          <HeaderBrand navSource={navSource} t={t} />
          <HeaderNav
            items={navItems}
            label={navSource === 'home2-mail' ? t.header.home2Menu : t.header.portalMenu}
          />
          {community.showEntry ? (
            <CommunityEntryButton
              t={t}
              expanded={community.activityOpen}
              onOpen={() => void community.open()}
            />
          ) : null}

          <div className="p-header-actions">
            <div className="p-settings-wrap" id="p-settings-wrap">
              <SettingsOpenButton
                t={t}
                open={settingsOpen}
                updateAvailable={updateAvailable}
                onToggle={onSettingsToggle}
              />
              {settingsPopover}
            </div>

            {settingsReady && profile && (
              <span
                className={`p-profile-wrap${settings.hideProfileName ? ' is-hidden' : ''}`}
                id="p-profile-wrap"
                aria-hidden={settings.hideProfileName}
              >
                <a className="p-profile-link" href={profile.href} title={profile.title}>
                  {profile.name}
                </a>
              </span>
            )}

            {showLogout ? <LogoutButton label={t.header.logout} onLogout={handleLogout} /> : null}
          </div>
        </div>
      </header>
      <CommunityLayers community={community} language={language} />
    </>
  );
}
