/**
 * Home2 の Web メールの受信一覧（mailhead）の元のページから、一覧の中身とボタンの状態を読む。
 * 一覧は新しい順に並べ替え、画面に出す番号も新しい順に振り直す。
 */

import { parseHome2MailDateMs } from '../../domain/home2/mail-date';
import type { I18nMessages } from '../../domain/i18n/messages';
import { collapseWhitespace, navBtnDisabled, textOfId } from './home2-mail-native';

/** 受信一覧の 1 行 */
export interface Home2MailboxRow {
  readBtnId: string;
  mailNum: string;
  displayRank: number | null;
  subject: string;
  from: string;
  date: string;
  size: string;
  chkId: string | null;
  checked: boolean;
  readDisabled: boolean;
}

/** 各ボタンが押せないとき true */
export interface Home2MailboxNav {
  first1: boolean;
  prev1: boolean;
  next1: boolean;
  last1: boolean;
  newMail: boolean;
  first2: boolean;
  prev2: boolean;
  next2: boolean;
  last2: boolean;
  del: boolean;
  selAll: boolean;
}

/** 受信一覧の画面の中身 */
export interface Home2MailboxSnap {
  caption: string;
  inboxTotal: number | null;
  address: string;
  rows: Home2MailboxRow[];
  nav: Home2MailboxNav;
}

const MAILBOX_NAV_IDS: Record<keyof Home2MailboxNav, string> = {
  first1: 'MainContent_butFirst1',
  prev1: 'MainContent_butPrev1',
  next1: 'MainContent_butNext1',
  last1: 'MainContent_butLast1',
  newMail: 'MainContent_butNewMail1',
  first2: 'MainContent_butFirst2',
  prev2: 'MainContent_butPrev2',
  next2: 'MainContent_butNext2',
  last2: 'MainContent_butLast2',
  del: 'MainContent_butDel',
  selAll: 'MainContent_butSelAll',
};

function mapNav(fn: (id: string) => boolean): Home2MailboxNav {
  return Object.fromEntries(
    Object.entries(MAILBOX_NAV_IDS).map(([key, id]) => [key, fn(id)]),
  ) as unknown as Home2MailboxNav;
}

function parseInboxTotalFromCaption(raw: string): number | null {
  const m = collapseWhitespace(raw).match(/\(総数=(\d+)\)/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) && n >= 1 ? n : null;
}

/** 受信箱の使用量の表示（数が読めなければ元の文字列） */
export function formatInboxSizeLabel(raw: string, locale: string, t: I18nMessages): string {
  const n = Number.parseInt(String(raw).replace(/[,_\s]/g, ''), 10);
  if (!Number.isFinite(n) || n < 0) return collapseWhitespace(raw);
  if (n < 1024) return `${n.toLocaleString(locale)} ${t.home2.byteUnit}`;
  const kb = n / 1024;
  if (kb < 1024) {
    const digits = kb >= 100 ? 0 : kb >= 10 ? 1 : 2;
    const v = Number(kb.toFixed(digits));
    return `${v.toLocaleString(locale, { maximumFractionDigits: digits })} KB`;
  }
  const mb = n / (1024 * 1024);
  const md = mb >= 10 ? 1 : 2;
  const v = Number(mb.toFixed(md));
  return `${v.toLocaleString(locale, { maximumFractionDigits: md })} MB`;
}

function validMailNums(rows: Home2MailboxRow[]): number[] {
  return rows.map((r) => parseInt(r.mailNum, 10)).filter((n) => Number.isFinite(n) && n >= 1);
}

/** 新着先頭表示向けに caption の通番レンジを書き換える */
function rewriteMailboxCaptionNewestFirstRank(
  raw: string,
  rows: Home2MailboxRow[],
  t: I18nMessages,
): string {
  const total = parseInboxTotalFromCaption(collapseWhitespace(raw));
  if (total == null) return raw;
  const nums = validMailNums(rows);
  if (nums.length === 0 || rows.length === 0) return raw;
  const userLo = total - Math.max(...nums);
  const userHi = userLo + rows.length - 1;
  return t.home2.mailboxCaption(userLo, userHi, total);
}

function sortMailboxRowsNewestFirst(rows: Home2MailboxRow[]): void {
  rows.sort((a, b) => {
    const ta = parseHome2MailDateMs(a.date);
    const tb = parseHome2MailDateMs(b.date);
    const aOk = Number.isFinite(ta);
    const bOk = Number.isFinite(tb);
    if (aOk && bOk && tb !== ta) return tb - ta;
    if (aOk && !bOk) return -1;
    if (!aOk && bOk) return 1;
    const na = parseInt(a.mailNum, 10);
    const nb = parseInt(b.mailNum, 10);
    const aNum = Number.isFinite(na) ? na : -Infinity;
    const bNum = Number.isFinite(nb) ? nb : -Infinity;
    return bNum - aNum;
  });
}

function cellText(cell: Element | undefined): string {
  const text = cell?.textContent;
  return text == null ? '' : collapseWhitespace(text);
}

/** 一覧の 1 行を読む。選択・ページ送りの行や空の行は null */
function readMailboxRow(tr: Element): Home2MailboxRow | null {
  if (tr.querySelector('#MainContent_butSelAll') || tr.querySelector('#MainContent_butFirst2')) {
    return null;
  }
  const readBtn = tr.querySelector<HTMLInputElement>('input[type="submit"][name*="butRead"]');
  if (!readBtn) return null;
  const tds = tr.querySelectorAll('td');
  if (tds.length < 5) return null;

  const subject = cellText(tds[1]);
  const mailNum = readBtn.value.trim();
  const readDisabled = readBtn.disabled;
  if (!mailNum && readDisabled && !subject) return null;

  const chk = tr.querySelector<HTMLInputElement>(
    'input[type="checkbox"][id^="MainContent_chkDel"]',
  );
  return {
    readBtnId: readBtn.id,
    mailNum,
    displayRank: null,
    subject,
    from: cellText(tds[2]),
    date: cellText(tds[3]),
    size: cellText(tds[4]),
    chkId: chk ? chk.id : null,
    checked: chk ? chk.checked : false,
    readDisabled,
  };
}

/** 並べ替え後の行に、新しい順の通番を振る */
function withDisplayRanks(rows: Home2MailboxRow[], inboxTotal: number | null): Home2MailboxRow[] {
  const nums = validMailNums(rows);
  const userLo = inboxTotal != null && nums.length > 0 ? inboxTotal - Math.max(...nums) : null;
  return rows.map((r, i) => ({ ...r, displayRank: userLo != null ? userLo + i : null }));
}

/** 元のページから受信一覧を読む */
export function parseMailboxFromDom(t: I18nMessages): Home2MailboxSnap {
  const address = textOfId('MainContent_Label2');
  const table = document.getElementById('MainContent_Table1');
  if (!(table instanceof HTMLTableElement)) {
    return { caption: '', inboxTotal: null, address, rows: [], nav: mapNav(() => true) };
  }

  const captionRaw = cellText(table.querySelector('caption') ?? undefined);
  const rows: Home2MailboxRow[] = [];
  for (const tr of table.querySelectorAll('tbody > tr')) {
    const row = readMailboxRow(tr);
    if (row) rows.push(row);
  }
  sortMailboxRowsNewestFirst(rows);

  const inboxTotal = parseInboxTotalFromCaption(captionRaw);
  return {
    caption: rewriteMailboxCaptionNewestFirstRank(captionRaw, rows, t),
    inboxTotal,
    address,
    rows: withDisplayRanks(rows, inboxTotal),
    nav: mapNav(navBtnDisabled),
  };
}
