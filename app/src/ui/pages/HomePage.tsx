/**
 * ホーム。授業と課題のカレンダー、King LMS のメッセージ、お知らせ、よく使うページへの入口をまとめて出す。
 * King LMS から戻ってきたときは、更新したパネルの位置までスクロールする。
 */

import { useState, useCallback, useMemo, useEffect, type ComponentProps } from 'react';
import { MSG } from '../../contract/messages';
import { SK } from '../../contract/storage-keys';
import storage from '../../services/storage';
import { urls } from '../../services/portal/api';
import type { Settings } from '../context/settings';
import { useSettings } from '../context/settings';
import { useCourses } from '../context/courses';
import { usePortalDom } from '../context/portalDom';
import { useHomeStorageBootstrap } from '../hooks/useHomeStorageBootstrap';
import { useKingLmsAutoSyncOnOpen } from '../hooks/useKingLmsAutoSync';
import { useHomePortalInbox } from '../hooks/useHomePortalInbox';
import { useLastLogin } from '../hooks/useLastLogin';
import { useDeveloperNotice } from '../hooks/useDeveloperNotice';
import { useDeveloperSurvey } from '../hooks/useDeveloperSurvey';
import { PageShell } from '../layout/PageShell';
import { KinoPanel } from '../home/KinoPanel';
import { NewsList } from '../home/NewsList';
import { NewsTabs, type NewsTab } from '../home/NewsTabs';
import { isLostPropertyNews } from '../../domain/portal/news-classification';
import type { NewsListItem } from '../../domain/portal/types';
import { DeveloperNoticePanel } from '../developer/DeveloperNoticePanel';
import { DeveloperSurveyPanel } from '../developer/DeveloperSurveyPanel';
import { HomeCornerCharacter } from '../home/HomeCornerCharacter';
import { KingLmsMessagesPanel } from '../king-lms/KingLmsMessagesPanel';
import { LinkEditor } from '../home/LinkEditor';
import { CalendarPanel } from '../calendar/components/CalendarPanel';
import { AssignmentCalendar } from '../calendar/components/AssignmentCalendar';
import { type DuePayload } from '../../domain/calendar/types';
import { useI18n } from '../i18n';
import {
  PROMOTION_DEMO_MODE,
  PROMOTION_DEMO_NEWS,
  createPromotionDemoAssignments,
  createPromotionDemoKogiCalendar,
  promotionDemoTodayIso,
} from '../../domain/extension/promotion-demo';

// ─── 型 ───────────────────────────────────────────────────────────────────

interface HomePageProps {
  settings: Settings;
}

/** オーバーレイのスクロールルート内で、要素が縦方向ほぼ中央に来るよう scrollTop を計算する */
function scrollElementToVerticalCenter(
  scroller: HTMLElement,
  target: HTMLElement,
  behavior: ScrollBehavior,
): void {
  const cRect = scroller.getBoundingClientRect();
  const tRect = target.getBoundingClientRect();
  const visibleOffsetTop = tRect.top - cRect.top;
  const nextTop =
    scroller.scrollTop + visibleOffsetTop - scroller.clientHeight / 2 + tRect.height / 2;
  const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
  const clamped = Math.max(0, Math.min(nextTop, maxScroll));
  // `smooth` は操作中のホイール等と合成されてずれることがある。瞬時合わせは scrollTop 直指定が確実。
  if (behavior === 'auto') {
    scroller.scrollTop = clamped;
  } else {
    scroller.scrollTo({ top: clamped, behavior });
  }
}

/** 戻った直後の位置合わせを、上のパネルの読み込みでずれても合わせ直すタイミング（ミリ秒） */
const SCROLL_ONCE_SETTLE_MS = [480, 1000, 1800] as const;

/**
 * King LMS の同期でホームへ戻った直後、同期を始めたパネルへスクロールする（bridge が立てたフラグ）。
 * 上のパネルの読み込みやアニメーションで位置がずれるので、少しのあいだ合わせ直す。
 * 利用者がスクロールし始めたら、それ以降は合わせ直さない。
 */
function useScrollToPanelOnce(overlayRoot: HTMLElement, flagKey: string, panelId: string): void {
  useEffect(() => {
    let cancelled = false;
    const timers: number[] = [];
    const stop = () => {
      cancelled = true;
    };
    const userInputs = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;

    void storage.get(flagKey).then((snap) => {
      if (cancelled) return;
      if (!snap[flagKey]) return;
      void storage.set({ [flagKey]: false });

      const run = () => {
        if (cancelled) return;
        const el = document.getElementById(panelId);
        if (!(el instanceof HTMLElement)) return;
        scrollElementToVerticalCenter(overlayRoot, el, 'auto');
      };

      for (const type of userInputs) {
        window.addEventListener(type, stop, { capture: true, passive: true });
      }
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          run();
          for (const ms of SCROLL_ONCE_SETTLE_MS) timers.push(window.setTimeout(run, ms));
        });
      });
    });

    return () => {
      cancelled = true;
      for (const id of timers) window.clearTimeout(id);
      for (const type of userInputs) window.removeEventListener(type, stop, { capture: true });
    };
  }, [overlayRoot, flagKey, panelId]);
}

/** 宣伝用デモ表示のときだけ、カレンダーとお知らせにデモデータを使う */
function usePromotionDemo(newTopicsItems: NewsListItem[]) {
  const demoKogiCalendar = useMemo(
    () => (PROMOTION_DEMO_MODE ? createPromotionDemoKogiCalendar() : undefined),
    [],
  );
  const demoAssignmentPayload = useMemo(
    () => (PROMOTION_DEMO_MODE ? createPromotionDemoAssignments() : null),
    [],
  );
  return {
    demoKogiCalendar,
    demoAssignmentPayload,
    demoTodayIso: PROMOTION_DEMO_MODE ? promotionDemoTodayIso() : undefined,
    displayedNews: PROMOTION_DEMO_MODE ? PROMOTION_DEMO_NEWS : newTopicsItems,
  };
}

function HomeNewsPanel({ items }: { items: NewsListItem[] }) {
  const { t } = useI18n();
  const [newsTab, setNewsTab] = useState<NewsTab>('general');
  const tabbedNews = items.filter((item) =>
    newsTab === 'lostProperty' ? isLostPropertyNews(item) : !isLostPropertyNews(item),
  );
  return (
    <section className="p-panel">
      <span className="p-panel-head">{t.home.news}</span>
      <div className="p-panel-body" id="p-news">
        <NewsTabs
          activeTab={newsTab}
          generalLabel={t.newsPage.generalTab}
          lostPropertyLabel={t.newsPage.lostPropertyTab}
          onChange={setNewsTab}
        />
        <NewsList items={tabbedNews} />
      </div>
    </section>
  );
}

function HomeShortcutsPanel({
  items,
  userLinks,
}: Pick<ComponentProps<typeof LinkEditor>, 'items' | 'userLinks'>) {
  const { t } = useI18n();
  const [linksEditing, setLinksEditing] = useState(false);
  return (
    <section className="p-panel p-panel-links">
      <span className="p-panel-head">
        <span>{t.home.shortcuts}</span>
        <button
          type="button"
          className={`p-link-edit-btn${linksEditing ? ' is-active' : ''}`}
          id="p-link-edit-btn"
          onClick={() => setLinksEditing((v) => !v)}
        >
          {linksEditing ? t.common.done : t.common.edit}
        </button>
      </span>
      <div className={`p-panel-body${linksEditing ? ' is-editing' : ''}`} id="p-links">
        <LinkEditor items={items} userLinks={userLinks} editing={linksEditing} />
      </div>
    </section>
  );
}

// ─── コンポーネント ────────────────────────────────────────────────────────

/** ホームの画面 */
export function HomePage({ settings }: HomePageProps) {
  const { language, t } = useI18n();
  const { settingsReady } = useSettings();
  const { courses } = useCourses();
  const { overlayRoot } = usePortalDom();

  const { kinoData, kogiNews, newTopicsItems, linkItems, userLinkRecords } = useHomePortalInbox();
  const { demoKogiCalendar, demoAssignmentPayload, demoTodayIso, displayedNews } =
    usePromotionDemo(newTopicsItems);

  const [assignmentPayload, setAssignmentPayload] = useState<DuePayload | null>(null);

  useHomeStorageBootstrap({ settingsReady, setAssignmentPayload });
  useKingLmsAutoSyncOnOpen(settingsReady, {
    assignments: !PROMOTION_DEMO_MODE && settings.autoSyncKingLmsAssignments,
    messages: !PROMOTION_DEMO_MODE && settings.autoSyncKingLmsMessages,
  });
  useScrollToPanelOnce(overlayRoot, SK.portalScrollToAssignmentOnce, 'p-assignment-calendar-panel');
  useScrollToPanelOnce(overlayRoot, SK.portalScrollToMessagesOnce, 'p-lms-messages-panel');

  const kogiDisplayDeps = useMemo(
    () =>
      courses
        .map((c) => `${String(c.displayName ?? '')}\t${String(c.externalAccessUrl ?? '')}`)
        .join('\n'),
    [courses],
  );
  const getKingLmsCourses = useCallback(() => courses, [courses]);
  const lastLogin = useLastLogin();
  const {
    notice: developerNotice,
    lang: noticeLang,
    collapsed: noticeCollapsed,
    toggleCollapsed: toggleNotice,
  } = useDeveloperNotice(language);
  const developerSurvey = useDeveloperSurvey(language);

  return (
    <PageShell
      title={t.home.title}
      headExtra={lastLogin ? <span className="p-last-login">{lastLogin}</span> : undefined}
    >
      <div className="p-stack">
        {developerNotice ? (
          <DeveloperNoticePanel
            notice={developerNotice}
            lang={noticeLang}
            collapsed={noticeCollapsed}
            onToggle={toggleNotice}
          />
        ) : null}

        {developerSurvey.ready && developerSurvey.survey ? (
          <DeveloperSurveyPanel
            survey={developerSurvey.survey}
            answered={developerSurvey.answered}
            submitting={developerSurvey.submitting}
            submitted={developerSurvey.submitted}
            submitError={developerSurvey.error}
            labels={t.developerSurvey}
            onSubmit={developerSurvey.submit}
          />
        ) : null}

        <KinoPanel data={kinoData} />

        {/* 授業カレンダー */}
        <CalendarPanel
          calUrl={urls.kogiCalendar}
          calKind="kogi"
          titles={{ week: t.home.kogiWeek, month: t.home.kogiMonth }}
          modeGroupLabel={t.calendar.modeGroup(t.home.kogiCalendar)}
          msgType={MSG.kogiCalendar}
          getKingLmsCourses={getKingLmsCourses}
          kogiDisplayDeps={kogiDisplayDeps}
          sleepMascotSlot
          demoItems={demoKogiCalendar}
          demoTodayIso={demoTodayIso}
        />

        {/* 課題カレンダー */}
        {!settings.hideAssignmentCalendar ? (
          <AssignmentCalendar
            payload={demoAssignmentPayload ?? assignmentPayload}
            titles={{ week: t.home.assignmentWeek, month: t.home.assignmentMonth }}
            demoTodayIso={demoTodayIso}
          />
        ) : null}

        {/* King LMS メッセージ（宣伝用のデモ表示では、本物のメッセージを出さない） */}
        {!PROMOTION_DEMO_MODE && !settings.hideKingLmsMessages ? <KingLmsMessagesPanel /> : null}

        {/* 補修カレンダー */}
        <CalendarPanel
          calUrl={urls.hoshuCalendar}
          calKind="hoshu"
          titles={{ week: t.home.hoshuWeek, month: t.home.hoshuMonth }}
          modeGroupLabel={t.calendar.modeGroup(t.home.hoshuCalendar)}
          msgType={MSG.hoshuCalendar}
          hideWhenEmpty
        />

        {/* キャンパスカレンダー */}
        <CalendarPanel
          calUrl={urls.campusCalendar}
          calKind="campus"
          titles={{ week: t.home.campusWeek, month: t.home.campusMonth }}
          modeGroupLabel={t.calendar.modeGroup(t.home.campusCalendar)}
          msgType={MSG.campusCalendar}
          hideWhenEmpty
        />

        {/* 授業に関するお知らせ */}
        <section className="p-panel">
          <span className="p-panel-head">{t.home.kogiNews}</span>
          <div className="p-panel-body" id="p-kogi-news">
            <NewsList items={kogiNews} />
          </div>
        </section>

        {/* お知らせ & ショートカット */}
        <div className="p-grid">
          <HomeNewsPanel items={displayedNews} />
          <HomeShortcutsPanel items={linkItems} userLinks={userLinkRecords} />
        </div>
      </div>
      {settings.showHomeCornerCharacter ? <HomeCornerCharacter /> : null}
    </PageShell>
  );
}
