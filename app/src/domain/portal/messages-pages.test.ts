/** @vitest-environment jsdom */

import { describe, expect, it } from 'vitest';
import { MSG } from '../../contract/messages';
import {
  initialKyukoPortalState,
  isKyoshitsuChangeAllFollowing,
  kyukoNote,
  kinoFromPortalMessage,
  pick,
  pickUnderscore,
  reduceKyukoPortalMessage,
  reduceNewsDetailPortalMessage,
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

describe('kinoFromPortalMessage', () => {
  it('returns the kino message only when it has the right shape', () => {
    expect(kinoFromPortalMessage({ type: MSG.kinoMessage, data: { title: 'T' } })).toEqual({
      title: 'T',
    });
    expect(kinoFromPortalMessage({ type: MSG.kinoMessage, data: 3 })).toBeNull();
    expect(kinoFromPortalMessage({ type: MSG.kyukoInfo, items: [] })).toBeNull();
  });
});

describe('reduceNewsDetailPortalMessage', () => {
  it('keeps only the detail of the open item', () => {
    const msg = { type: MSG.deliveredNewsDetail, data: { id: 5, title: 'T' } };
    expect(reduceNewsDetailPortalMessage(null, msg, '5')).toMatchObject({ id: '5', title: 'T' });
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

describe('休講・教室変更の行', () => {
  it('連絡事項はポータルの画面と同じ gakuseiRenrakuJikou を読み、無ければ biko を読む', () => {
    expect(kyukoNote({ gakuseiRenrakuJikou: '学会出張', biko: '古い' })).toBe('学会出張');
    expect(kyukoNote({ biko: '古い名前' })).toBe('古い名前');
    expect(kyukoNote({})).toBe('');
  });

  it('kyoshitsuHenkoFlg が 2 なら、その日から後のすべて', () => {
    expect(isKyoshitsuChangeAllFollowing({ kyoshitsuHenkoFlg: 2 })).toBe(true);
    expect(isKyoshitsuChangeAllFollowing({ kyoshitsuHenkoFlg: '2' })).toBe(true);
    expect(isKyoshitsuChangeAllFollowing({ kyoshitsuHenkoFlg: 1 })).toBe(false);
    expect(isKyoshitsuChangeAllFollowing({})).toBe(false);
  });
});
