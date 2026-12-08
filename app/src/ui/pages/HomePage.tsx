/**
 * ホーム（ダッシュボード）ページです。
 * 授業カレンダー・課題カレンダー・お知らせ・ショートカットをまとめて表示します。
 */

import { useState, useCallback, useMemo, useEffect, type ComponentProps } from 'react';
import { MSG } from '../../contract/messages';
import { SK } from '../../contract/storage-keys';
import storage from '../../lib/storage';
import { urls } from '../../lib/api';
import type { Settings } from '../../context/settings';
import { useSettings } from '../../context/settings';
import { useCourses } from '../../context/courses';
import { usePortalDom } from '../../context/portalDom';
import { useHomeStorageBootstrap } from '../../hooks/useHomeStorageBootstrap';
import { useHomePortalInbox } from '../../services/portal-inbox';
import { useLastLogin } from '../../hooks/useLastLogin';
import {
  useDeveloperNotice,
  type DeveloperNoticeI18n,
  type DeveloperNoticeLang,
} from '../../hooks/useDeveloperNotice';
import { useDeveloperSurvey } from '../../hooks/useDeveloperSurvey';
import { PageShell } from '../components/layout/PageShell';
import { KinoPanel } from '../components/ui/KinoPanel';
import { NewsList } from '../components/ui/NewsList';
import { NewsTabs, type NewsTab } from '../components/ui/NewsTabs';
import { isLostPropertyNews } from '../../lib/news-classification';
import type { NewsListItem } from '../../shared/types';
import { DeveloperSurveyPanel } from '../components/ui/DeveloperSurveyPanel';
import { HomeCornerCharacter } from '../components/ui/HomeCornerCharacter';
import { LinkEditor } from '../components/ui/LinkEditor';
import { CalendarPanel, AssignmentCalendar, type DuePayload } from '../calendar';
import { useI18n } from '../../i18n';
import { renderMarkdown } from '../../lib/markdown';
import {
  PROMOTION_DEMO_MODE,
  PROMOTION_DEMO_NEWS,
  createPromotionDemoAssignments,
  createPromotionDemoKogiCalendar,
  promotionDemoTodayIso,
} from '../../shared/promotion-demo';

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

/** King LMS 課題同期でホームへ戻った直後、課題カレンダーへスクロールする（bridge が立てたフラグ） */
function useScrollToAssignmentOnce(overlayRoot: HTMLElement): void {
  useEffect(() => {
    let cancelled = false;
    let settleTimer: number | null = null;

    void storage.get(SK.portalScrollToAssignmentOnce).then((snap) => {
      if (cancelled) return;
      if (!snap[SK.portalScrollToAssignmentOnce]) return;
      void storage.set({ [SK.portalScrollToAssignmentOnce]: false });

      const run = () => {
        const el = document.getElementById('p-assignment-calendar-panel');
        if (!(el instanceof HTMLElement)) return;
        scrollElementToVerticalCenter(overlayRoot, el, 'auto');
      };

      const motionReduce =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (cancelled) return;
          run();
          // パネル入場（base.css の --p-enter-dur）後に再計測。初回はアニメ中の矩形でズレやすい。
          if (!motionReduce) {
            settleTimer = window.setTimeout(() => {
              settleTimer = null;
              if (cancelled) return;
              run();
            }, 480);
          }
        });
      });
    });

    return () => {
      cancelled = true;
      if (settleTimer != null) window.clearTimeout(settleTimer);
    };
  }, [overlayRoot]);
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

function DeveloperNoticePanel({
  notice,
  lang,
  fallbackTitle,
}: {
  notice: DeveloperNoticeI18n;
  lang: DeveloperNoticeLang;
  fallbackTitle: string;
}) {
  const entry = notice.byLang?.[lang];
  const title = entry?.title || fallbackTitle;
  const message = entry?.message ?? '';
  const html = useMemo(() => (message ? renderMarkdown(message) : ''), [message]);
  return (
    <section className="p-panel">
      <span className="p-panel-head p-developer-notice-head">
        <span className="p-developer-notice-head-title">{title}</span>
      </span>
      {message ? (
        <div className="p-panel-body" id="p-developer-notice">
          <div className="p-developer-notice-markdown" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      ) : null}
    </section>
  );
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
  useScrollToAssignmentOnce(overlayRoot);

  const kogiDisplayDeps = useMemo(
    () =>
      courses
        .map((c) => `${String(c.displayName ?? '')}\t${String(c.externalAccessUrl ?? '')}`)
        .join('\n'),
    [courses],
  );
  const getKingLmsCourses = useCallback(() => courses, [courses]);
  const lastLogin = useLastLogin();
  const { notice: developerNotice, lang: noticeLang } = useDeveloperNotice(language);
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
            fallbackTitle={t.developerNotice.fallbackTitle}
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
