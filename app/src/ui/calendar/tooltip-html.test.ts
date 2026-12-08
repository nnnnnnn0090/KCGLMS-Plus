// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { messagesForLanguage } from '../../domain/i18n/messages';
import {
  calendarTooltipHtml,
  readCalendarTooltipData,
  type CalendarTooltipData,
} from './tooltip-html';

const t = messagesForLanguage('ja');

function data(over: Partial<CalendarTooltipData>): CalendarTooltipData {
  return {
    title: '',
    meta: '',
    tip: '',
    time: '',
    kind: '',
    status: '',
    dueIso: '',
    kogiPeriod: '',
    kogiRoom: '',
    kogiSession: '',
    isCustomEvent: false,
    ...over,
  };
}

describe('readCalendarTooltipData', () => {
  it('reads and trims the data attributes', () => {
    const el = document.createElement('a');
    el.dataset.calTitle = '線形代数';
    el.dataset.calTip = '  線形代数\n101教室\nコード：ABC123  ';
    el.dataset.calTime = ' 9:00 ';
    el.dataset.calKind = 'kogi';
    el.dataset.calKogiRoom = ' 101 ';
    el.className = 'p-cal-ev';
    expect(readCalendarTooltipData(el)).toMatchObject({
      title: '線形代数',
      tip: '線形代数\n101教室\nコード：ABC123',
      time: '9:00',
      kind: 'kogi',
      kogiRoom: '101',
      isCustomEvent: false,
    });
    el.classList.add('p-cal-custom-ev');
    expect(readCalendarTooltipData(el).isCustomEvent).toBe(true);
  });
});

describe('calendarTooltipHtml', () => {
  it('shows nothing for empty or custom events', () => {
    expect(calendarTooltipHtml(data({}), 'ja', t)).toBeNull();
    expect(calendarTooltipHtml(data({ title: 'x', kind: 'custom' }), 'ja', t)).toBeNull();
    expect(calendarTooltipHtml(data({ title: 'x', isCustomEvent: true }), 'ja', t)).toBeNull();
  });

  it('shows status, course and due time for assignments', () => {
    const html = calendarTooltipHtml(
      data({
        kind: 'assignment',
        title: 'レポート',
        meta: '情報科学',
        time: '23:59',
        status: 'overdue',
      }),
      'ja',
      t,
    )!;
    expect(html).toContain('<div class="p-cal-pop-title">レポート</div>');
    expect(html).toContain('p-cal-pop-rail-body--overdue');
    expect(html).toContain(`is-overdue" role="status">${t.calendar.overdue}<`);
    expect(html).toContain(`>${t.calendar.course}<`);
    expect(html).toContain('p-cal-pop-due-primary">23:59<');
  });

  it('splits class details into period, room and session rows', () => {
    const html = calendarTooltipHtml(
      data({
        kind: 'kogi',
        title: '線形代数',
        time: '9:00',
        kogiPeriod: '1限',
        kogiRoom: '101',
        meta: 'ignored',
      }),
      'ja',
      t,
    )!;
    expect(html).toContain(`>${t.calendar.period}<`);
    expect(html).toContain('>1限<');
    expect(html).toContain('>101<');
    expect(html).not.toContain(`>${t.calendar.session}<`);
    expect(html).not.toContain('ignored');
  });

  it('shows the third tooltip line as the code without its prefix', () => {
    const html = calendarTooltipHtml(
      data({ title: '行事', meta: 'キャンパス', tip: '行事\n説明\nコード：ABC123' }),
      'ja',
      t,
    )!;
    expect(html).toContain(`>${t.calendar.info}<`);
    expect(html).toContain('p-cal-pop-rail-kv--note');
    expect(html).toContain('>ABC123<');
  });

  it('escapes text and falls back to the untitled label', () => {
    const html = calendarTooltipHtml(data({ meta: '<b>x</b>' }), 'ja', t)!;
    expect(html).toContain(t.common.untitled);
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
  });
});
