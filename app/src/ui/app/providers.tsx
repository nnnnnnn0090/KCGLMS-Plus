/**
 * アプリ全体のコンテキストプロバイダーをまとめるラッパー。
 */

import type { ReactNode } from 'react';
import { SettingsProvider } from '../context/settings';
import { CoursesProvider } from '../context/courses';
import { CustomCalEventsProvider } from '../context/custom-cal-events';
import { CalendarOverlayUiProvider } from '../context/calendarOverlayUi';
import { PortalDomProvider } from '../context/portalDom';
import { I18nProvider } from '../i18n';

/** 画面全体で使うコンテキスト（言語・設定・コース一覧・追加予定など）をまとめて用意する */
export function AppProviders({
  children,
  overlayRoot,
}: {
  children: ReactNode;
  overlayRoot: HTMLElement;
}) {
  return (
    <SettingsProvider>
      <I18nProvider>
        <CoursesProvider>
          <CustomCalEventsProvider>
            <PortalDomProvider overlayRoot={overlayRoot}>
              <CalendarOverlayUiProvider>{children}</CalendarOverlayUiProvider>
            </PortalDomProvider>
          </CustomCalEventsProvider>
        </CoursesProvider>
      </I18nProvider>
    </SettingsProvider>
  );
}
