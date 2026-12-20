import { describe, expect, it } from 'vitest';
import {
  filterNewsList,
  firstUnreadReplyId,
  isNewsDeadlineEnded,
  isNewsMonthDuration,
  localizedBilingualLabel,
  newsCategoryColor,
  newsImportance,
  parseNewsAttachments,
  parseNewsDetail,
  parseNewsListResponse,
  parseNewsReplyMessages,
  portalDownloadId,
  portalUserMessage,
  sameNewsListQuery,
  toPortalSearchDateTime,
  withNewsFavourite,
} from './news';

describe('news list helpers', () => {
  it('reads importance codes (02 important, 03 urgent)', () => {
    expect(newsImportance({ importanceCd: '01' })).toBe('normal');
    expect(newsImportance({ importanceCd: '02' })).toBe('important');
    expect(newsImportance({ importanceCd: '03' })).toBe('urgent');
    expect(newsImportance({})).toBe('normal');
  });

  it('accepts only the portal month durations', () => {
    expect(isNewsMonthDuration(6)).toBe(true);
    expect(isNewsMonthDuration('12')).toBe(true);
    expect(isNewsMonthDuration(3)).toBe(false);
  });

  it('converts datetime-local values to the portal search format', () => {
    expect(toPortalSearchDateTime('2026-12-01T09:05')).toBe('2026/12/01 09:05');
    expect(toPortalSearchDateTime('2026-12-01')).toBe('2026/12/01 00:00');
    expect(toPortalSearchDateTime('bad')).toBe('');
  });

  it('compares list queries', () => {
    expect(
      sameNewsListQuery(
        { kind: 'month', months: 6, key: 'all' },
        { kind: 'month', months: 6, key: 'all' },
      ),
    ).toBe(true);
    expect(
      sameNewsListQuery(
        { kind: 'month', months: 6, key: 'all' },
        { kind: 'month', months: 12, key: 'all' },
      ),
    ).toBe(false);
    expect(sameNewsListQuery({ kind: 'favourites' }, { kind: 'favourites' })).toBe(true);
    expect(
      sameNewsListQuery({ kind: 'keyword', keyword: 'a' }, { kind: 'keyword', keyword: 'b' }),
    ).toBe(false);
  });

  it('marks ended deadlines and keeps only safe category colours', () => {
    expect(isNewsDeadlineEnded({ deadline: '【期限：終了】' })).toBe(true);
    expect(isNewsDeadlineEnded({ deadline: '【期限：12/25】' })).toBe(false);
    expect(newsCategoryColor({ catFontColor: '#c00' })).toBe('#c00');
    expect(newsCategoryColor({ catFontColor: 'rgb(1, 2, 3)' })).toBe('rgb(1, 2, 3)');
    expect(newsCategoryColor({ catFontColor: 'red;background:url(x)' })).toBeUndefined();
    expect(newsCategoryColor({ catFontColor: null })).toBeUndefined();
  });

  it('toggles the star on the matching row only', () => {
    const rows = [
      { id: 1, isFavourite: 0 },
      { id: 2, isFavourite: 1 },
    ];
    expect(withNewsFavourite(rows, '1', true)).toEqual([
      { id: 1, isFavourite: 1 },
      { id: 2, isFavourite: 1 },
    ]);
  });

  it('filters by tab, sender, category, importance, unread and keyword', () => {
    const rows = [
      {
        id: 1,
        title: '拾得物のお知らせ',
        sender: 'A',
        categoryCd: '001',
        importanceCd: '01',
        readFlg: '1',
      },
      { id: 2, title: '休講', sender: 'A', categoryCd: '003', importanceCd: '02', readFlg: '0' },
      { id: 3, title: '成績', sender: 'B', categoryCd: '005', importanceCd: '03', readFlg: '1' },
    ];
    const base = {
      tab: 'general' as const,
      senders: new Set<string>(),
      categories: new Set<string>(),
      importances: new Set<string>(),
      unreadOnly: false,
      keyword: '',
    };
    expect(filterNewsList(rows, base).map((r) => r.id)).toEqual([2, 3]);
    expect(filterNewsList(rows, { ...base, tab: 'lostProperty' }).map((r) => r.id)).toEqual([1]);
    expect(filterNewsList(rows, { ...base, senders: new Set(['B']) }).map((r) => r.id)).toEqual([
      3,
    ]);
    expect(
      filterNewsList(rows, { ...base, importances: new Set(['02']) }).map((r) => r.id),
    ).toEqual([2]);
    expect(filterNewsList(rows, { ...base, unreadOnly: true }).map((r) => r.id)).toEqual([2]);
    expect(filterNewsList(rows, { ...base, keyword: '成績' }).map((r) => r.id)).toEqual([3]);
  });

  it('accepts only arrays of objects as list responses', () => {
    expect(parseNewsListResponse([{ id: 1 }, 'x', null])).toEqual([{ id: 1 }]);
    expect(parseNewsListResponse({ items: [] })).toBeNull();
  });
});

describe('news detail', () => {
  const raw = {
    id: '25065',
    title: ' 件名 ',
    newsDate: '2026-12-03 17:34',
    displayPeriod: '2026-12-23 17:00',
    displayPeriodExpired: false,
    deadline: '',
    sender: '教務課',
    category: '学校より',
    importanceCd: '02',
    haishinBusho: '教務部',
    naiyo: '本文',
    naiyoHtml: null,
    attachmentFiles: [{ fileId: '9', filename: 'a.pdf' }, { filename: '' }, 'b.pdf'],
    isFavourite: 1,
    newsDeleteFlg: 0,
    replyFlg: 1,
    canReply: true,
    replyToNm: '担当',
    replySendKubun: 0,
    messageList: [
      { id: 'm1', replyId: '1', selfFlg: 1, deleteFlg: 0, readFlg: 1, text: 'hi', canDelete: 1 },
      { id: 'm2', replyId: '2', selfFlg: 0, deleteFlg: 1, readFlg: 0, text: '' },
      { id: 'm3', replyId: '3', selfFlg: 0, deleteFlg: 0, readFlg: 0, text: 'yo', requestReply: 1 },
    ],
  };

  it('reads the detail fields', () => {
    const d = parseNewsDetail(raw);
    expect(d).toMatchObject({
      id: '25065',
      title: '件名',
      displayPeriod: '2026-12-23 17:00',
      haishinBusho: '教務部',
      naiyoHtml: null,
      favourite: true,
      deleted: false,
      replyable: true,
      canReply: true,
      replyToNm: '担当',
      replySendKubun: '0',
    });
    expect(d?.attachments).toEqual([
      { fileId: '9', filename: 'a.pdf' },
      { fileId: '', filename: 'b.pdf' },
    ]);
    expect(parseNewsDetail({ title: 'no id' })).toBeNull();
    expect(parseNewsDetail({ id: 1, naiyoHtml: '  ' })?.naiyoHtml).toBeNull();
  });

  it('reads replies and finds the first unread one from others', () => {
    const replies = parseNewsReplyMessages(raw.messageList);
    expect(replies.map((r) => [r.self, r.deleted, r.unread])).toEqual([
      [true, false, false],
      [false, true, true],
      [false, false, true],
    ]);
    expect(replies[0]?.canDelete).toBe(true);
    expect(replies[2]?.requestReply).toBe(true);
    expect(firstUnreadReplyId(replies)).toBe('3');
    expect(parseNewsAttachments(undefined)).toEqual([]);
  });

  it('reads portal messages and download ids', () => {
    expect(portalUserMessage({ userMessage: ' ok ' })).toBe('ok');
    expect(portalUserMessage(null)).toBe('');
    expect(portalDownloadId({ id: 'abc' })).toBe('abc');
    expect(portalDownloadId({})).toBe('');
  });
});

describe('localizedBilingualLabel', () => {
  it('picks the side that matches the display language', () => {
    expect(localizedBilingualLabel('学校より / School Announcements', 'ja')).toBe('学校より');
    expect(localizedBilingualLabel('学校より / School Announcements', 'en')).toBe(
      'School Announcements',
    );
    expect(localizedBilingualLabel('システム室/System Dep', 'en')).toBe('システム室/System Dep');
    expect(localizedBilingualLabel('重要', 'en')).toBe('重要');
  });
});
