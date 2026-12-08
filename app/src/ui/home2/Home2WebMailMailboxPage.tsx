/** Home2 の Web メールの受信一覧（mailhead） */

import { useCallback, useEffect, useRef, useState } from 'react';
import { formatHome2MailDateForDisplay, home2MailDateTimeIso } from '../../domain/home2/mail-date';
import { runMailheadPagerAsync } from '../../services/home2/mailhead-async';
import { useI18n } from '../i18n';
import { type AppLanguage } from '../../domain/i18n/languages';
import { type I18nMessages } from '../../domain/i18n/messages';
import {
  IconChevronLeft,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronsRight,
  IconPen,
} from './Home2MailIcons';
import { nativeSubmitClick, setNativeCheckboxById } from './home2-mail-native';
import {
  formatInboxSizeLabel,
  parseMailboxFromDom,
  type Home2MailboxNav,
  type Home2MailboxRow,
  type Home2MailboxSnap,
} from './home2-mailbox-dom';

/** ページ送りボタン。新しい側から順に並べる（元ページの Last が最新側） */
const PAGER_BUTTONS = [
  { native: 'Last', nav: 'last', title: 'firstNewerPage', Icon: IconChevronsLeft },
  { native: 'Next', nav: 'next', title: 'newerPage', Icon: IconChevronLeft },
  { native: 'Prev', nav: 'prev', title: 'olderPage', Icon: IconChevronRight },
  { native: 'First', nav: 'first', title: 'oldestPage', Icon: IconChevronsRight },
] as const;

function MailboxPager({
  row,
  label,
  nav,
  loading,
  t,
  onPager,
}: {
  /** 元ページの上段（1）か下段（2）か */
  row: '1' | '2';
  label: string;
  nav: Home2MailboxNav;
  loading: boolean;
  t: I18nMessages;
  onPager: (submitterId: string) => void;
}) {
  return (
    <div className="p-home2-gm-seg" role="group" aria-label={label}>
      {PAGER_BUTTONS.map(({ native, nav: navKey, title, Icon }) => {
        const submitterId = `MainContent_but${native}${row}`;
        return (
          <button
            key={native}
            type="button"
            className="p-home2-gm-seg-btn"
            disabled={loading || nav[`${navKey}${row}`]}
            title={t.home2[title]}
            onClick={() => onPager(submitterId)}
          >
            <Icon />
          </button>
        );
      })}
    </div>
  );
}

function rowClassName(row: Home2MailboxRow, openable: boolean): string {
  const muted = row.mailNum ? '' : ' p-home2-gm-row--muted';
  const clickable = openable ? ' p-home2-gm-row--clickable' : '';
  return `p-home2-gm-row${muted}${clickable}`;
}

function MailboxRowMeta({
  row,
  locale,
  t,
}: {
  row: Home2MailboxRow;
  locale: string;
  t: I18nMessages;
}) {
  const ranked = row.displayRank != null;
  return (
    <div className="p-home2-gm-row-bottom">
      {row.mailNum ? (
        <span
          className="p-home2-gm-meta-num"
          title={ranked ? t.home2.serverNumber(row.mailNum) : undefined}
        >
          #{ranked ? String(row.displayRank) : row.mailNum}
        </span>
      ) : null}
      <span
        className="p-home2-gm-meta-size"
        title={row.size ? t.home2.bytesTitle(row.size.replace(/\s+/g, '')) : undefined}
      >
        {row.size ? formatInboxSizeLabel(row.size, locale, t) : ''}
      </span>
    </div>
  );
}

function MailboxRowItem({
  row,
  deleteEditMode,
  language,
  locale,
  t,
  onOpenRow,
  onChk,
}: {
  row: Home2MailboxRow;
  deleteEditMode: boolean;
  language: AppLanguage;
  locale: string;
  t: I18nMessages;
  onOpenRow: (row: Home2MailboxRow) => void;
  onChk: (chkId: string | null, checked: boolean) => void;
}) {
  const rowOpenable = Boolean(row.mailNum) && !row.readDisabled;
  const open = () => {
    if (rowOpenable) onOpenRow(row);
  };
  return (
    <div
      role="listitem"
      className={rowClassName(row, rowOpenable)}
      tabIndex={rowOpenable ? 0 : undefined}
      onClick={open}
      onKeyDown={(e) => {
        // 行そのものにフォーカスがあるときだけ（中のチェックボックスなどの操作は奪わない）
        if (e.target !== e.currentTarget) return;
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        open();
      }}
    >
      {deleteEditMode ? (
        <div
          className="p-home2-gm-row-chk"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {row.chkId ? (
            <input
              type="checkbox"
              checked={row.checked}
              onChange={(e) => onChk(row.chkId, e.target.checked)}
              aria-label={t.home2.markForDelete}
            />
          ) : null}
        </div>
      ) : null}
      <div className="p-home2-gm-row-body">
        <div className="p-home2-gm-row-top">
          <span className="p-home2-gm-from" title={row.from}>
            {row.from || '—'}
          </span>
          <time
            className="p-home2-gm-date"
            dateTime={home2MailDateTimeIso(row.date)}
            title={row.date}
          >
            {formatHome2MailDateForDisplay(row.date, language)}
          </time>
        </div>
        <span className="p-home2-gm-subject" aria-disabled={row.readDisabled || !row.mailNum}>
          {row.subject || t.common.untitled}
        </span>
        <MailboxRowMeta row={row} locale={locale} t={t} />
      </div>
    </div>
  );
}

function MailboxHeader({
  snap,
  listErr,
  t,
}: {
  snap: Home2MailboxSnap;
  listErr: string | null;
  t: I18nMessages;
}) {
  return (
    <>
      <header className="p-home2-send-head">
        <h1 className="p-home2-send-title">{t.home2.inbox}</h1>
        {snap.address ? (
          <p className="p-home2-send-from">
            {t.home2.inboxAddress} <span title={snap.address}>{snap.address}</span>
          </p>
        ) : null}
      </header>

      {snap.caption ? (
        <p className="p-home2-send-note p-home2-gm-caption" role="status">
          {snap.caption}
        </p>
      ) : null}
      {listErr ? (
        <p className="p-home2-send-error" role="alert">
          {listErr}
        </p>
      ) : null}
    </>
  );
}

/** 一覧を読み直し、ページ送りを非同期で行う。送り中に次の送りが来たら古い結果は捨てる */
function useMailboxSnapshot(t: I18nMessages, language: AppLanguage) {
  const [snap, setSnap] = useState<Home2MailboxSnap>(() => parseMailboxFromDom(t));
  const [listLoading, setListLoading] = useState(false);
  const [listErr, setListErr] = useState<string | null>(null);
  const pagerReqRef = useRef(0);

  const refresh = useCallback(() => {
    setSnap(parseMailboxFromDom(t));
  }, [t]);

  const onPager = useCallback(
    async (submitterId: string) => {
      const el = document.getElementById(submitterId);
      if (!(el instanceof HTMLInputElement) || el.disabled) return;
      const seq = ++pagerReqRef.current;
      setListErr(null);
      setListLoading(true);
      try {
        await runMailheadPagerAsync(submitterId);
        if (pagerReqRef.current !== seq) return;
        refresh();
      } catch {
        if (pagerReqRef.current !== seq) return;
        setListErr(t.home2.updateListFailed);
      } finally {
        if (pagerReqRef.current === seq) setListLoading(false);
      }
    },
    [refresh, t],
  );

  useEffect(() => {
    refresh();
  }, [language, refresh]);

  useEffect(() => {
    refresh();
    const mo = new MutationObserver(() => {
      refresh();
    });
    const root =
      document.querySelector('.page .main') ?? document.getElementById('ctl01') ?? document.body;
    mo.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
    return () => mo.disconnect();
  }, [refresh]);

  return { snap, listLoading, listErr, refresh, onPager };
}

/** Web メールの受信一覧 */
export function Home2WebMailMailboxPage() {
  const { language, locale, t } = useI18n();
  const { snap, listLoading, listErr, refresh, onPager } = useMailboxSnapshot(t, language);
  /** 削除チェック・削除実行はこのモード中のみ表示 */
  const [deleteEditMode, setDeleteEditMode] = useState(false);

  const onChk = useCallback(
    (chkId: string | null, checked: boolean) => {
      if (!chkId) return;
      setNativeCheckboxById(chkId, checked);
      refresh();
    },
    [refresh],
  );

  const onOpenRow = useCallback((row: Home2MailboxRow) => {
    if (row.readDisabled || !row.mailNum) return;
    nativeSubmitClick(row.readBtnId);
  }, []);

  const pagerProps = {
    nav: snap.nav,
    loading: listLoading,
    t,
    onPager: (id: string) => void onPager(id),
  };

  return (
    <main
      className={`p-main p-home2-send p-home2-gm${deleteEditMode ? ' p-home2-gm--delete-edit' : ''}`}
      id="p-home2-mail-mailbox"
      aria-busy={listLoading}
    >
      <article className={`p-home2-send-card${listLoading ? ' p-home2-gm--list-loading' : ''}`}>
        <MailboxHeader snap={snap} listErr={listErr} t={t} />

        <div className="p-home2-send-toolbar" role="toolbar" aria-label={t.home2.mailListToolbar}>
          <div className="p-home2-gm-toolbar-start">
            <MailboxPager row="1" label={t.home2.listPosition} {...pagerProps} />
            <button
              type="button"
              className="p-home2-send-act p-home2-send-act--primary"
              disabled={snap.nav.newMail}
              onClick={() => nativeSubmitClick('MainContent_butNewMail1')}
            >
              <IconPen />
              <span>{t.home2.compose}</span>
            </button>
          </div>
          <div className="p-home2-send-tools">
            {deleteEditMode ? (
              <button
                type="button"
                className="p-home2-send-act p-home2-send-act--muted"
                disabled={snap.nav.selAll}
                onClick={() => nativeSubmitClick('MainContent_butSelAll')}
              >
                {t.home2.selectAll}
              </button>
            ) : null}
            <button
              type="button"
              className={`p-home2-send-act p-home2-send-act--muted${deleteEditMode ? ' p-home2-gm-select-btn--on' : ''}`}
              aria-pressed={deleteEditMode}
              onClick={() => setDeleteEditMode((v) => !v)}
            >
              {deleteEditMode ? t.common.done : t.home2.select}
            </button>
          </div>
        </div>

        <div className="p-home2-gm-list-shell">
          {snap.rows.length === 0 ? (
            <div className="p-home2-gm-empty">{t.home2.emptyMailbox}</div>
          ) : (
            <div className="p-home2-gm-list" role="list">
              {snap.rows.map((row) => (
                <MailboxRowItem
                  key={row.readBtnId}
                  row={row}
                  deleteEditMode={deleteEditMode}
                  language={language}
                  locale={locale}
                  t={t}
                  onOpenRow={onOpenRow}
                  onChk={onChk}
                />
              ))}
            </div>
          )}
        </div>

        <footer className="p-home2-gm-footer">
          <MailboxPager row="2" label={t.home2.pager} {...pagerProps} />
          {deleteEditMode ? (
            <>
              <span className="p-home2-gm-footer-spacer" aria-hidden />
              <button
                type="button"
                className="p-home2-send-act p-home2-gm-delete"
                disabled={snap.nav.del}
                onClick={() => nativeSubmitClick('MainContent_butDel')}
              >
                {t.home2.moveToTrash}
              </button>
            </>
          ) : null}
        </footer>
      </article>
    </main>
  );
}
