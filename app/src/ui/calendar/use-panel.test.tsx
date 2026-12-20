// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useCalendarPanel } from './use-panel';
import { mergeCalItemLists } from './merge';
import { jaMessages } from '../../domain/i18n/locales/ja';
import { urls } from '../../services/portal/api';
import type { CalEvent } from '../../domain/calendar/types';

const receive = vi.hoisted(() => ({ current: (_msg: unknown): void => undefined }));
const fetchRange = vi.hoisted(() => vi.fn());
vi.mock('../context/settings', () => ({
  useSettings: () => ({ settings: { calendarWeekStart: 'monday' }, settingsReady: true }),
}));
vi.mock('../i18n', () => ({ useI18n: () => ({ t: jaMessages, language: 'ja' }) }));
vi.mock('../hooks/usePortalMessage', () => ({
  usePortalMessage: (cb: typeof receive.current) => {
    receive.current = cb;
  },
}));
vi.mock('../../services/portal/page-fetch', () => ({ pageFetch: fetchRange }));

function Exams() {
  const panel = useCalendarPanel({
    calKind: 'teikishiken',
    calUrl: urls.teikishikenCalendar,
    msgType: 'exam',
    titles: { week: '試験', month: '試験' },
    hideWhenEmpty: true,
  });
  return (
    <section hidden={!panel.panelVisible}>
      <button onClick={() => panel.navigate('next')}>次週</button>
      <div ref={panel.calBodyRef} />
    </section>
  );
}
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.useFakeTimers();
  fetchRange.mockClear();
  document.body.innerHTML = '<main></main>';
  root = createRoot(document.querySelector('main')!);
  act(() => root.render(<Exams />));
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function send(requestUrl: string, items: CalEvent[]) {
  act(() => receive.current({ type: 'exam', requestUrl, items }));
  act(() => {
    vi.advanceTimersByTime(1);
  });
}
function week(start: string, end: string) {
  return urls.teikishikenCalendar({ uKbn: '1', start, end });
}
it('年をまたぐ週でも年間取得の後に試験が残る', () => {
  const exam = { title: '翌年の試験', start: '2027-01-02T10:00:00' };
  send(week('2026-12-28', '2027-01-04'), [exam]);
  expect(fetchRange).toHaveBeenCalledWith(week('2026-01-01', '2027-01-01'));
  send(fetchRange.mock.calls[0][0], [{ title: '前の試験', start: '2026-10-02' }]);
  expect(document.body.textContent).toContain(exam.title);
  expect(document.querySelector('section')!.hidden).toBe(false);
});
it('空週をはさんでも先の試験へ進める', () => {
  const first = { title: '試験1', start: '2026-12-08' };
  send(week('2026-12-07', '2026-12-14'), [first]);
  send(fetchRange.mock.calls[0][0], [first, { title: '試験2', start: '2026-12-22' }]);
  for (let i = 0; i < 2; i++) {
    act(() => document.querySelector('button')!.click());
    act(() => {
      vi.runAllTimers();
    });
    expect(document.querySelector('section')!.hidden).toBe(false);
  }
  expect(document.body.textContent).toContain('試験2');
});
it('同名の別コマを残し、範囲が重複した分だけ除外する', () => {
  const a = { title: '試験', start: '2026-12-21T09:00' };
  const b = { ...a, start: '2026-12-21T13:00' };
  expect(mergeCalItemLists([a], [a, b])).toEqual([a, b]);
  expect(mergeCalItemLists([{ ...a, id: 1 }], [{ ...a, id: 2 }])).toHaveLength(2);
});
