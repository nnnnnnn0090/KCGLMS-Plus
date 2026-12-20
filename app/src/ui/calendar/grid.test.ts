import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildCalendarGridHtml } from './grid';
import type { ViewMeta } from './types';
import { buildKogiSessionIndex } from './kogi-session';
import { KING_LMS_ORIGIN } from '../../contract/origins';
import { KING_LMS_SAML_LOGIN_PATH } from '../../contract/sync';

const baseMeta: ViewMeta = {
  mode: 'week',
  monthRef: null,
  kingLmsCourses: [],
  calKind: 'assignment',
  weekStart: 'monday',
  language: 'ja',
  todayIso: '2026-07-02',
};

beforeAll(() => {
  vi.stubGlobal('document', {
    createElement: () => {
      let text = '';
      return {
        set textContent(value: string) {
          text = value;
        },
        get innerHTML() {
          return text
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;');
        },
      };
    },
  });
});

afterAll(() => vi.unstubAllGlobals());

describe('buildCalendarGridHtml King LMS links', () => {
  it('課題リンクをSAMLログインURLで包む', () => {
    const destination = `${KING_LMS_ORIGIN}/ultra/courses/course-id/outline`;
    const html = buildCalendarGridHtml(
      [{ start: '2026-07-02T12:00:00', title: '課題', href: destination }],
      { start: '2026-06-29', end: '2026-07-06' },
      baseMeta,
    );

    expect(html).toContain(KING_LMS_SAML_LOGIN_PATH);
    expect(html).toContain(encodeURIComponent(destination).replaceAll('%20', '+'));
    expect(html).not.toContain(`href="${destination}"`);
  });

  it('授業コースの保存済みURLをSAMLログインURLで包む', () => {
    const destination = `${KING_LMS_ORIGIN}/ultra/courses/course-id/outline`;
    const html = buildCalendarGridHtml(
      [{ start: '2026-07-02', title: '1 Web Programming' }],
      { start: '2026-06-29', end: '2026-07-06' },
      {
        ...baseMeta,
        calKind: 'kogi',
        kingLmsCourses: [{ displayName: 'Mon1 Web Programming', externalAccessUrl: destination }],
      },
    );

    expect(html).toContain(KING_LMS_SAML_LOGIN_PATH);
    expect(html).not.toContain(`href="${destination}"`);
  });

  it('月表示の授業カレンダーに追加予定を日セルへ載せる', () => {
    const html = buildCalendarGridHtml(
      [{ start: '2026-07-06', title: '1 プログラミング' }],
      { start: '2026-06-29', end: '2026-08-10' },
      {
        ...baseMeta,
        mode: 'month',
        monthRef: { y: 2026, m: 6 },
        calKind: 'kogi',
        customEvents: [
          {
            id: 'custom-1',
            title: 'バイト',
            kind: 'recurring',
            weekday: 1,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'custom-2',
            title: '通院',
            note: '午前',
            kind: 'once',
            date: '2026-07-06',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      },
    );

    expect(html).toContain('data-cal-kind="custom"');
    expect(html).toContain('data-custom-event-id="custom-1"');
    expect(html).toContain('data-custom-event-id="custom-2"');
    expect(html).toContain('バイト');
    expect(html).toContain('通院');
    expect(html).toContain('data-custom-day-add="2026-07-06"');
    expect(html).toContain('p-cal-custom-ev-badge');
    expect(html).toContain('追加');
    expect(html).toContain('終日');
  });

  it('月表示の追加予定は時限の間ではなく末尾に置く', () => {
    const html = buildCalendarGridHtml(
      [
        { start: '2026-07-06', title: '1 プログラミング' },
        { start: '2026-07-06', title: '3 データベース' },
      ],
      { start: '2026-06-29', end: '2026-08-10' },
      {
        ...baseMeta,
        mode: 'month',
        monthRef: { y: 2026, m: 6 },
        calKind: 'kogi',
        customEvents: [
          {
            id: 'custom-mid',
            title: '昼休みミーティング',
            timeStart: '12:30',
            kind: 'once',
            date: '2026-07-06',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      },
    );

    const idxProg = html.indexOf('プログラミング');
    const idxDb = html.indexOf('データベース');
    const idxMeet = html.indexOf('昼休みミーティング');
    expect(idxProg).toBeGreaterThan(-1);
    expect(idxDb).toBeGreaterThan(idxProg);
    expect(idxMeet).toBeGreaterThan(idxDb);
  });

  it('週表示では追加予定をグリッドへマージしない', () => {
    const html = buildCalendarGridHtml(
      [],
      { start: '2026-06-29', end: '2026-07-06' },
      {
        ...baseMeta,
        mode: 'week',
        calKind: 'kogi',
        customEvents: [
          {
            id: 'custom-1',
            title: 'バイト',
            kind: 'recurring',
            weekday: 1,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      },
    );
    expect(html).not.toContain('data-cal-kind="custom"');
  });

  it('授業カレンダーに第 n 回をメタ行とポップアップ用属性で載せる', () => {
    const items = [
      { start: '2026-06-25', title: '1 プログラミング' },
      { start: '2026-07-02', title: '1 プログラミング' },
    ];
    const html = buildCalendarGridHtml(
      [items[1]],
      { start: '2026-06-29', end: '2026-07-06' },
      { ...baseMeta, calKind: 'kogi', kogiSessionIndex: buildKogiSessionIndex(items) },
    );

    expect(html).toContain('第2回');
    expect(html).toContain('data-cal-kogi-session="第2回"');
  });
});

describe('buildCalendarGridHtml portal schedules and holidays', () => {
  const range = { start: '2026-12-28', end: '2027-01-04' };
  const meta: ViewMeta = { ...baseMeta, calKind: 'sonota', todayIso: '2026-12-29' };

  it('marks holiday cells with their name', () => {
    const html = buildCalendarGridHtml([], range, {
      ...meta,
      holidays: new Map([
        ['2027-01-01', '元日'],
        ['2027-01-02', ''],
      ]),
    });
    expect(html).toContain(
      'class="p-cal-cell is-holiday" data-cal-holiday="元日" data-cal-day-iso="2027-01-01"',
    );
    expect(html).toContain('<span class="p-cal-holiday-name" title="元日">元日</span>');
    // 名前のない休日は「休日」と出す
    expect(html).toContain('data-cal-holiday="休日" data-cal-day-iso="2027-01-02"');
    expect(html).not.toContain('is-holiday" data-cal-holiday="元日" data-cal-day-iso="2026-12-31"');
  });

  it('orders events like the portal (start, propOrder, title) and opens portal http links', () => {
    const html = buildCalendarGridHtml(
      [
        { title: 'C', start: '2026-12-29T10:00:00', propOrder: 1 },
        { title: 'B', start: '2026-12-29T09:00:00', propOrder: 2 },
        { title: 'A', start: '2026-12-29T09:00:00', propOrder: 1, url: 'https://example.com/a' },
        { title: 'X', start: '2026-12-29T11:00:00', url: 'javascript:alert(1)' },
      ],
      range,
      meta,
    );
    const order = [...html.matchAll(/data-cal-title="([A-Z])"/g)].map((m) => m[1]);
    expect(order).toEqual(['A', 'B', 'C', 'X']);
    expect(html).toContain('href="https://example.com/a"');
    expect(html).not.toContain('javascript:');
  });
});
