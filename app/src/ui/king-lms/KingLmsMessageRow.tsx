/**
 * King LMS メッセージの 1 件。閉じているときは本文の 1 行目を件名のように出し、
 * 押すと高さのアニメーションで開いて、1 行目も含めた本文全体（枠で囲む）と「King LMS で開く」を出す。
 * 開いているあいだは 1 行目が本文と重ならないよう、見出しはコース・送信者と日時にする。
 */

import { useState } from 'react';
import {
  kingLmsMessagesPageUrl,
  shortKingLmsCourseName,
  splitKingLmsMessageText,
  type KingLmsMessage,
} from '../../domain/king-lms/messages';
import { localeForLanguage, type I18nMessages } from '../../domain/i18n/messages';
import { type AppLanguage } from '../../domain/i18n/languages';
import { buildKingLmsSamlLoginUrl } from '../../domain/king-lms/navigation-urls';
import { Collapsible } from '../shared/Collapsible';

function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function capitalizeFirst(text: string, locale: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** 今日なら「今日 9:12」、昨日なら「昨日」、今年なら月日、それより前は年月日 */
export function formatKingLmsMessageDate(
  iso: string,
  language: AppLanguage,
  nowMs: number,
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const locale = localeForLanguage(language);
  const now = new Date(nowMs);
  const days = Math.round((startOfLocalDay(now) - startOfLocalDay(date)) / 86_400_000);
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (days === 0) {
    const time = date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
    return `${capitalizeFirst(relative.format(0, 'day'), locale)} ${time}`;
  }
  if (days === 1) return capitalizeFirst(relative.format(-1, 'day'), locale);
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString(locale, {
    ...(sameYear ? {} : { year: 'numeric' }),
    month: 'numeric',
    day: 'numeric',
  });
}

/** マウスを重ねたときに出す、年と時刻まで入った日時 */
function formatKingLmsMessageFullDate(iso: string, language: AppLanguage): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(localeForLanguage(language), {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** King LMS のメッセージ 1 件（押すと本文を開く） */
export function KingLmsMessageRow({
  item,
  language,
  nowMs,
  t,
}: {
  item: KingLmsMessage;
  language: AppLanguage;
  nowMs: number;
  t: I18nMessages;
}) {
  const m = t.kingLmsMessages;
  const [open, setOpen] = useState(false);
  // 一度でも押したら、見出しの入れ替わりをふわっと見せる（最初の表示では動かさない）
  const [toggled, setToggled] = useState(false);
  const { title } = splitKingLmsMessageText(item.text);
  const body = item.text.trim();
  const fullDate = formatKingLmsMessageFullDate(item.postDate, language);
  const date = open ? fullDate : formatKingLmsMessageDate(item.postDate, language, nowMs);
  const sender = item.senderName || m.unknownSender;
  const unread = item.unread ? <span className="p-lms-msg__sr">{`${m.unread}: `}</span> : null;
  const from = (
    <>
      <span className="p-lms-msg__course" title={item.courseName}>
        {shortKingLmsCourseName(item.courseName)}
      </span>
      <span className="p-lms-msg__sep" aria-hidden>
        ·
      </span>
      <span className="p-lms-msg__sender">{sender}</span>
    </>
  );
  return (
    <li className={`p-lms-msg${item.unread ? ' is-unread' : ''}${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="p-lms-msg__toggle"
        aria-expanded={open}
        onClick={() => {
          setToggled(true);
          setOpen((v) => !v);
        }}
      >
        <span className="p-lms-msg__dot" aria-hidden />
        <span
          key={open ? 'open' : 'closed'}
          className={`p-lms-msg__main${toggled ? ' is-swapped' : ''}`}
        >
          <span className="p-lms-msg__line">
            {open ? (
              <span className="p-lms-msg__from">
                {unread}
                {from}
              </span>
            ) : (
              <span className="p-lms-msg__title">
                {unread}
                {title || m.noText}
              </span>
            )}
            {date ? (
              <time className="p-lms-msg__date" dateTime={item.postDate} title={fullDate}>
                {date}
              </time>
            ) : null}
          </span>
          {open ? null : <span className="p-lms-msg__sub">{from}</span>}
        </span>
        <svg className="p-lms-msg__chevron" viewBox="0 0 12 12" aria-hidden focusable="false">
          <path
            d="M3 4.5 6 7.5 9 4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <Collapsible open={open}>
        <div className="p-lms-msg__detail">
          {body ? (
            <div className="p-lms-msg__body">
              <p className="p-lms-msg__text">{body}</p>
            </div>
          ) : null}
          <div className="p-lms-msg__foot">
            <a
              className="p-lms-msg__open"
              href={buildKingLmsSamlLoginUrl(
                kingLmsMessagesPageUrl(item.courseId, item.isOrganization),
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              {m.open}
              <span className="p-lms-msg__open-icon" aria-hidden>
                ↗
              </span>
            </a>
          </div>
        </div>
      </Collapsible>
    </li>
  );
}
