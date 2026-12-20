/** デモの授業・補習・キャンパス・定期試験・その他の予定・休日のカレンダー */

import { PORTAL_PAGE_PATHS } from '../../../contract/api-paths';
import { addDaysIso, enumerateRange, parseIsoLocal } from '../../calendar/dates';
import { day, todayIso } from './dates';

// ─── 休日 ─────────────────────────────────────────────────────────────────

interface DemoHoliday {
  title: string;
  start: string;
  /** 終わりの次の日（終日の予定と同じ書き方） */
  end?: string;
}

function demoHolidays(): DemoHoliday[] {
  // 今週の金曜日（今日が週末なら直前の金曜日）を架空の記念日にして、今週の表示にも休日が出るようにする
  const dow = parseIsoLocal(todayIso()).getDay();
  const friday = day(dow === 0 ? -2 : 5 - dow);
  const y = Number(todayIso().slice(0, 4));
  const nextNewYear = Number(todayIso().slice(5, 7)) >= 4 ? y + 1 : y;
  return [
    { title: '創立記念日', start: friday },
    { title: '冬季休業', start: `${nextNewYear - 1}-12-26`, end: `${nextNewYear}-01-01` },
    { title: '元日', start: `${nextNewYear}-01-01` },
    { title: '冬季休業', start: `${nextNewYear}-01-02`, end: `${nextNewYear}-01-07` },
    { title: '成人の日', start: `${nextNewYear}-01-11` },
    { title: '建国記念の日', start: `${nextNewYear}-02-11` },
  ];
}

function holidayDates(): Set<string> {
  const out = new Set<string>();
  for (const h of demoHolidays()) {
    const end = h.end ?? addDaysIso(h.start, 1);
    for (const d of enumerateRange(h.start, end)) out.add(d);
  }
  return out;
}

// ─── カレンダー ───────────────────────────────────────────────────────────

export const DEMO_COURSES = [
  ['Webプログラミング演習', 'A301', '山田 太郎'],
  ['データベース概論', 'A402', '佐藤 花子'],
  ['情報セキュリティ', 'B201', '鈴木 一郎'],
  ['プロジェクト演習', 'A501', '高橋 美咲'],
  ['ネットワーク技術', 'B305', '田中 健'],
  ['キャリアデザイン', 'A201', '伊藤 由美'],
  ['アルゴリズム基礎', 'A302', '渡辺 誠'],
  ['システム設計演習', 'B401', '中村 彩'],
] as const;

const WEEKLY_PERIODS: Record<number, readonly number[]> = {
  1: [1, 2, 3, 4],
  2: [1, 2, 4],
  3: [1, 2, 3],
  4: [1, 2, 3, 4, 5],
  5: [1, 2, 3, 5],
};

function courseFor(weekday: number, period: number) {
  return DEMO_COURSES[(weekday * 3 + period) % DEMO_COURSES.length]!;
}

export type CalItem = Record<string, unknown>;

/** デモの予定の元。本物の予定の項目のうち、デモで値を持たせるものだけ */
interface DemoEventSeed {
  title: string;
  start: string;
  end?: string | null;
  allDay?: boolean;
  url?: string;
  tooltip?: string;
  sourceType?: string;
  propOrder?: number;
}

/**
 * 本物のカレンダーの予定と同じ 12 の項目を、同じ順でそろえる（無いものは null）。
 * 時刻の付かない日付だけの予定は終日にする。
 */
function calEvent(e: DemoEventSeed): CalItem {
  return {
    title: e.title,
    allDay: e.allDay ?? !e.start.includes('T'),
    start: e.start,
    end: e.end ?? null,
    url: e.url ?? null,
    className: null,
    backgroundColor: null,
    borderColor: null,
    textColor: null,
    tooltip: e.tooltip ?? null,
    sourceType: e.sourceType ?? null,
    propOrder: e.propOrder ?? null,
  };
}

/** 本物の授業のツールチップ（日付・講義名・コード・時限・教室の 5 行） */
function kogiTooltip(date: string, name: string, code: string, period: number, room: string) {
  const [y, m, d] = date.split('-');
  return (
    `\r\n<div id="tooltip"><ul><li>${y}年${m}月${d}日</li><li>${name}</li>` +
    `<li>コード：${code}</li><li>時限：${period}</li><li>教室：${room}</li></ul></div>`
  );
}

function kogiCalendar(start: string, end: string): CalItem[] {
  const off = holidayDates();
  const out: CalItem[] = [];
  for (const d of enumerateRange(start, end)) {
    if (off.has(d)) continue;
    const weekday = parseIsoLocal(d).getDay();
    for (const period of WEEKLY_PERIODS[weekday] ?? []) {
      const [name, room] = courseFor(weekday, period);
      const title = `${name}【駅前校】`;
      const code = `2610${String(101 + DEMO_COURSES.findIndex(([n]) => n === name)).padStart(4, '0')}`;
      out.push(
        calEvent({
          title: `${period} ${title}`,
          allDay: true,
          start: d,
          tooltip: kogiTooltip(d, title, code, period, room),
          propOrder: 3,
        }),
      );
    }
  }
  return out;
}

function inRange(items: DemoEventSeed[], start: string, end: string): DemoEventSeed[] {
  return items.filter((it) => {
    const s = it.start.slice(0, 10);
    const e = (it.end ?? '').slice(0, 10) || addDaysIso(s, 1);
    return s < end && e > start;
  });
}

function hoshuCalendar(): DemoEventSeed[] {
  return [
    {
      title: '補習 データベース概論（SQL演習）',
      start: `${day(-3)}T16:20:00`,
      end: `${day(-3)}T18:00:00`,
      tooltip: '教室：A402',
    },
    {
      title: '補習 Webプログラミング演習',
      start: `${day(2)}T16:20:00`,
      end: `${day(2)}T18:00:00`,
      tooltip: '教室：A301',
    },
    {
      title: '補習 アルゴリズム基礎',
      start: `${day(9)}T13:00:00`,
      end: `${day(9)}T14:30:00`,
      tooltip: '教室：A302',
    },
    {
      title: '補習 ネットワーク技術',
      start: `${day(23)}T10:40:00`,
      end: `${day(23)}T12:10:00`,
      tooltip: '教室：B305',
    },
  ];
}

function campusCalendar(): DemoEventSeed[] {
  return [
    { title: 'オープンキャンパス', start: day(-2), allDay: true },
    { title: '学内企業説明会', start: `${day(1)}T13:00:00`, end: `${day(1)}T17:00:00` },
    { title: '図書館 蔵書点検（休館）', start: day(4), end: day(6), allDay: true },
    { title: '学園祭 実行委員会', start: `${day(8)}T17:00:00` },
    { title: '後期 授業再開', start: day(18), allDay: true },
  ];
}

function teikishikenCalendar(): DemoEventSeed[] {
  return [
    {
      title: '再試験 情報セキュリティ',
      start: `${day(-1)}T10:40:00`,
      end: `${day(-1)}T12:10:00`,
      propOrder: 1,
      url: PORTAL_PAGE_PATHS.newsList,
    },
    {
      title: '定期試験 データベース概論',
      start: `${day(3)}T09:00:00`,
      end: `${day(3)}T10:30:00`,
      propOrder: 1,
    },
    {
      title: '定期試験 Webプログラミング演習',
      start: `${day(3)}T09:00:00`,
      end: `${day(3)}T10:30:00`,
      propOrder: 2,
    },
    {
      title: '定期試験 ネットワーク技術',
      start: `${day(5)}T13:00:00`,
      end: `${day(5)}T14:30:00`,
      propOrder: 1,
    },
    {
      title: '定期試験 アルゴリズム基礎',
      start: `${day(30)}T10:40:00`,
      end: `${day(30)}T12:10:00`,
      propOrder: 1,
    },
  ];
}

function sonotaCalendar(): DemoEventSeed[] {
  return [
    {
      title: '就職ガイダンス',
      start: `${day(-4)}T13:00:00`,
      end: `${day(-4)}T14:30:00`,
      propOrder: 1,
      url: 'https://www.kcg.ac.jp/',
    },
    { title: '健康診断（再受診）', start: `${day(0)}T10:00:00`, propOrder: 2 },
    { title: '大掃除', start: day(6), allDay: true, propOrder: 1 },
    { title: '奨学金 継続手続き締切', start: day(12), allDay: true, propOrder: 1 },
  ];
}

function holidayCalendar(): DemoEventSeed[] {
  return demoHolidays().map((h) => ({
    title: h.title,
    start: h.start,
    end: h.end ?? null,
    allDay: true,
    sourceType: 'holiday',
  }));
}

const CALENDAR_ITEMS: Readonly<Record<string, () => DemoEventSeed[]>> = {
  hoshucalendar: hoshuCalendar,
  campuscalendar: campusCalendar,
  teikishikencalendar: teikishikenCalendar,
  holidaycalendar: holidayCalendar,
  sonotacalendar: sonotaCalendar,
};

/** カレンダーの API の答え。カレンダーでなければ null */
export function demoCalendarResponse(name: string, start: string, end: string): CalItem[] | null {
  if (name === 'kogicalendar') return kogiCalendar(start, end);
  const items = CALENDAR_ITEMS[name];
  return items ? inRange(items(), start, end).map(calEvent) : null;
}
