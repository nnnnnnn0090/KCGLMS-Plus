/**
 * ホーム。授業と課題のカレンダー、King LMS のメッセージ、お知らせ、よく使うページへの入口をまとめて出す。
 * King LMS から戻ってきたときは、更新したパネルの位置までスクロールする。
 */

import { useState, useCallback, useMemo, useEffect, type ComponentProps } from 'react';
import { MSG } from '../../contract/messages';
import { PORTAL_PAGE_PATHS } from '../../contract/api-paths';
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
import { homeReplyNews } from '../../domain/portal/messages-home';
import type { NewsListItem } from '../../domain/portal/types';
import { DeveloperNoticePanel } from '../developer/DeveloperNoticePanel';
import { DeveloperSurveyPanel } from '../developer/DeveloperSurveyPanel';
import { HomeCornerCharacter } from '../home/HomeCornerCharacter';
import { KingLmsMessagesPanel } from '../king-lms/KingLmsMessagesPanel';
import { LinkEditor } from '../home/LinkEditor';
import { CalendarPanel } from '../calendar/components/CalendarPanel';
import { AssignmentCalendar } from '../calendar/components/AssignmentCalendar';
import { useHolidays } from '../calendar/use-holidays';
import { type DuePayload } from '../../domain/calendar/types';
import { useI18n } from '../i18n';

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

/** ポータルのホームの「最新の30件」と同じ上限 */
const HOME_LATEST_NEWS_LIMIT = 30;

function HomeNewsPanel({ items }: { items: NewsListItem[] }) {
  const { t } = useI18n();
  const [newsTab, setNewsTab] = useState<NewsTab>('general');
  const tabbedNews = items.filter((item) =>
    newsTab === 'lostProperty' ? isLostPropertyNews(item) : !isLostPropertyNews(item),
  );
  return (
    <section className="p-panel">
      <span className="p-panel-head">
        <span>{t.home.news}</span>
        <a className="p-panel-head-link" href={PORTAL_PAGE_PATHS.newsList}>
          {t.home.newsListLink}
        </a>
      </span>
      <div className="p-panel-body" id="p-news">
        <NewsTabs
          activeTab={newsTab}
          generalLabel={t.newsPage.generalTab}
          lostPropertyLabel={t.newsPage.lostPropertyTab}
          onChange={setNewsTab}
        />
        <NewsList items={tabbedNews} />
        {items.length >= HOME_LATEST_NEWS_LIMIT ? (
          <p className="p-news-more">
            {t.home.newsLimitNote(HOME_LATEST_NEWS_LIMIT)}{' '}
            <a href={PORTAL_PAGE_PATHS.newsList}>{t.home.newsListLink}</a>
          </p>
        ) : null}
      </div>
    </section>
  );
}

/** 未読の重要なお知らせ（ポータルのホームの先頭の表） */
function HomeImportantNewsPanel({ items }: { items: NewsListItem[] }) {
  const { t } = useI18n();
  return (
    <section className="p-panel">
      <span className="p-panel-head">{t.home.importantNews}</span>
      <div className="p-panel-body" id="p-important-news">
        <NewsList items={items} emptyMsg={t.home.importantNewsEmpty} />
      </div>
    </section>
  );
}

/** 返信のあるお知らせ・返信できるお知らせ（返信を使える利用者で、1 件以上あるときだけ） */
function HomeReplyNewsPanel({ items }: { items: NewsListItem[] }) {
  const { t } = useI18n();
  if (items.length === 0) return null;
  return (
    <section className="p-panel">
      <span className="p-panel-head">{t.home.replyNews}</span>
      <div className="p-panel-body" id="p-reply-news">
        <NewsList items={items} />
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

  const inbox = useHomePortalInbox();
  const { kinoData, importantNews, linkItems, userLinkRecords } = inbox;
  const replyNews = useMemo(() => homeReplyNews(inbox), [inbox]);

  const [assignmentPayload, setAssignmentPayload] = useState<DuePayload | null>(null);

  useHomeStorageBootstrap({ settingsReady, setAssignmentPayload });
  useKingLmsAutoSyncOnOpen(settingsReady, {
    assignments: settings.autoSyncKingLmsAssignments,
    messages: settings.autoSyncKingLmsMessages,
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
  const holidays = useHolidays();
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
          holidays={holidays}
          getKingLmsCourses={getKingLmsCourses}
          kogiDisplayDeps={kogiDisplayDeps}
          sleepMascotSlot
        />

        {/* 課題カレンダー */}
        {!settings.hideAssignmentCalendar ? (
          <AssignmentCalendar
            payload={assignmentPayload}
            titles={{ week: t.home.assignmentWeek, month: t.home.assignmentMonth }}
            holidays={holidays}
          />
        ) : null}

        {/* King LMS メッセージ */}
        {!settings.hideKingLmsMessages ? <KingLmsMessagesPanel /> : null}

        {/* 定期試験カレンダー（2026 年 12 月のポータル更新で追加） */}
        <CalendarPanel
          calUrl={urls.teikishikenCalendar}
          calKind="teikishiken"
          titles={{ week: t.home.teikishikenWeek, month: t.home.teikishikenMonth }}
          modeGroupLabel={t.calendar.modeGroup(t.home.teikishikenCalendar)}
          msgType={MSG.teikishikenCalendar}
          holidays={holidays}
          hideWhenEmpty
        />

        {/* 補修カレンダー */}
        <CalendarPanel
          calUrl={urls.hoshuCalendar}
          calKind="hoshu"
          titles={{ week: t.home.hoshuWeek, month: t.home.hoshuMonth }}
          modeGroupLabel={t.calendar.modeGroup(t.home.hoshuCalendar)}
          msgType={MSG.hoshuCalendar}
          holidays={holidays}
          hideWhenEmpty
        />

        {/* キャンパスカレンダー */}
        <CalendarPanel
          calUrl={urls.campusCalendar}
          calKind="campus"
          titles={{ week: t.home.campusWeek, month: t.home.campusMonth }}
          modeGroupLabel={t.calendar.modeGroup(t.home.campusCalendar)}
          msgType={MSG.campusCalendar}
          holidays={holidays}
          hideWhenEmpty
        />

        {/* その他の予定（2026 年 12 月のポータル更新で追加） */}
        <CalendarPanel
          calUrl={urls.sonotaCalendar}
          calKind="sonota"
          titles={{ week: t.home.sonotaWeek, month: t.home.sonotaMonth }}
          modeGroupLabel={t.calendar.modeGroup(t.home.sonotaCalendar)}
          msgType={MSG.sonotaCalendar}
          holidays={holidays}
          hideWhenEmpty
        />

        {/* 未読の重要なお知らせ */}
        <HomeImportantNewsPanel items={importantNews} />

        {/* お知らせへの返信 */}
        <HomeReplyNewsPanel items={replyNews} />

        {/* お知らせ & ショートカット */}
        <div className="p-grid">
          <HomeNewsPanel items={inbox.latestNews} />
          <HomeShortcutsPanel items={linkItems} userLinks={userLinkRecords} />
        </div>
      </div>
      {settings.showHomeCornerCharacter ? <HomeCornerCharacter /> : null}
    </PageShell>
  );
}
