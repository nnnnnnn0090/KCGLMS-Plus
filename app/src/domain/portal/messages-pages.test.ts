/** @vitest-environment jsdom */

import { describe, expect, it } from 'vitest';
import { MSG } from '../../contract/messages';
import {
  initialKyukoPortalState,
  pick,
  pickUnderscore,
  reduceKyukoPortalMessage,
  reduceNewsDetailPortalMessage,
  reduceNewsListPortalMessage,
  reduceSurveyPortalMessage,
} from './messages-pages';

describe('pick', () => {
  it('returns the first value that is not blank', () => {
    expect(pick({ a: ' ', b: 0, c: 'x' }, ['a', 'b', 'c'])).toBe('0');
    expect(pick({ a: null }, ['a'])).toBe('');
    expect(pick(null, ['a'])).toBe('');
    expect(pickUnderscore({ _title: 'T' }, 'title')).toBe('T');
    expect(pickUnderscore({ title: 'A', _title: 'B' }, 'title')).toBe('A');
  });
});

describe('reduceNewsListPortalMessage', () => {
  const start = { kinoData: null, raw: null };
  const url = (nendo: string) => `https://example.com/portal/api/DeliveredNews/Nendo/${nendo}`;

  it('takes the answer for the year that was asked for, then forgets the request', () => {
    const pending = { current: '2025' };
    const next = reduceNewsListPortalMessage(
      start,
      { type: MSG.deliveredNews, items: [{ id: 1 }, 2], requestUrl: url('2025') },
      pending,
    );
    expect(next.raw).toEqual([{ id: 1 }]);
    expect(pending.current).toBeNull();
  });

  it('ignores an answer for a different year', () => {
    const pending = { current: '2025' };
    const next = reduceNewsListPortalMessage(
      start,
      { type: MSG.deliveredNews, items: [{ id: 1 }], requestUrl: url('2024') },
      pending,
    );
    expect(next).toBe(start);
    expect(pending.current).toBe('2025');
  });

  it('accepts an answer whose year cannot be read, and stores the kino message', () => {
    const pending = { current: null };
    expect(
      reduceNewsListPortalMessage(start, { type: MSG.deliveredNews, items: [] }, pending).raw,
    ).toEqual([]);
    expect(
      reduceNewsListPortalMessage(start, { type: MSG.kinoMessage, data: { title: 'T' } }, pending)
        .kinoData,
    ).toEqual({ title: 'T' });
  });
});

describe('reduceNewsDetailPortalMessage', () => {
  it('keeps only the detail of the open item', () => {
    const msg = { type: MSG.deliveredNewsDetail, data: { id: 5, title: 'T' } };
    expect(reduceNewsDetailPortalMessage(null, msg, '5')).toEqual({ id: 5, title: 'T' });
    expect(reduceNewsDetailPortalMessage(null, msg, '6')).toBeNull();
    expect(reduceNewsDetailPortalMessage(null, { type: MSG.deliveredNewsDetail }, '5')).toBeNull();
  });
});

describe('reduceSurveyPortalMessage', () => {
  it('keeps object rows', () => {
    const next = reduceSurveyPortalMessage(
      { kinoData: null, raw: null },
      { type: MSG.questionnaireInfo, items: [{ a: 1 }, 'x'] },
    );
    expect(next.raw).toEqual([{ a: 1 }]);
  });
});

describe('reduceKyukoPortalMessage', () => {
  it('stores each list and takes the token from the first user id once', () => {
    let state = initialKyukoPortalState();
    state = reduceKyukoPortalMessage(state, { type: MSG.kyukoInfo, items: [{ userId: ' ' }] });
    expect(state).toMatchObject({ kkRaw: [{ userId: ' ' }], rishuReady: false });

    state = reduceKyukoPortalMessage(state, { type: MSG.hokoInfo, items: [{ userId: 'u1' }] });
    expect(state).toMatchObject({ rishuToken: 'u1_isRishu', rishuReady: true });

    state = reduceKyukoPortalMessage(state, {
      type: MSG.kyoshitsuChange,
      items: [{ userId: 'u2' }],
    });
    expect(state.kcRaw).toEqual([{ userId: 'u2' }]);
    expect(state.rishuToken).toBe('u1_isRishu');
  });
});
