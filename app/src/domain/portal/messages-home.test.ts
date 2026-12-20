import { describe, expect, it } from 'vitest';
import { MSG } from '../../contract/messages';
import {
  applyHomePortalMessage,
  homeReplyNews,
  INITIAL_HOME_PORTAL_INBOX,
  isKinoMessagePayload,
  type HomePortalInboxState,
} from './messages-home';

const empty: HomePortalInboxState = INITIAL_HOME_PORTAL_INBOX;

describe('isKinoMessagePayload', () => {
  it('accepts objects whose title and message are strings or missing', () => {
    expect(isKinoMessagePayload({})).toBe(true);
    expect(isKinoMessagePayload({ title: 'a', message: 'b' })).toBe(true);
    expect(isKinoMessagePayload({ title: 1 })).toBe(false);
    expect(isKinoMessagePayload({ message: null })).toBe(false);
    expect(isKinoMessagePayload('x')).toBe(false);
  });
});

describe('homeReplyNews', () => {
  it('puts news with replies first and drops duplicates', () => {
    const a = applyHomePortalMessage(empty, {
      type: MSG.newsHomeReplies,
      items: [{ id: 1 }, { id: 2 }],
    });
    const b = applyHomePortalMessage(a, {
      type: MSG.newsTopCountReplyable,
      items: [{ id: 2 }, { id: 3 }],
    });
    expect(homeReplyNews(b).map((i) => i.id)).toEqual([1, 2, 3]);
  });
});

describe('applyHomePortalMessage', () => {
  it('stores the kino message only when it has the right shape', () => {
    const next = applyHomePortalMessage(empty, { type: MSG.kinoMessage, data: { title: 'T' } });
    expect(next.kinoData).toEqual({ title: 'T' });
    expect(applyHomePortalMessage(empty, { type: MSG.kinoMessage, data: 3 })).toBe(empty);
  });

  it('keeps only object rows of the news lists', () => {
    const rows = [{ id: 1 }, 'bad', null, { id: 2 }];
    expect(
      applyHomePortalMessage(empty, { type: MSG.newsImportantHome, items: rows }).importantNews,
    ).toEqual([{ id: 1 }, { id: 2 }]);
    expect(
      applyHomePortalMessage(empty, { type: MSG.newsHomeReplies, items: rows }).replyNews,
    ).toHaveLength(2);
    expect(
      applyHomePortalMessage(empty, { type: MSG.newsTopCountReplyable, items: rows }).replyableNews,
    ).toHaveLength(2);
    expect(
      applyHomePortalMessage(empty, { type: MSG.newsTopCountHome, items: rows }).latestNews,
    ).toHaveLength(2);
  });

  it('narrows shortcut links and drops broken ones', () => {
    const next = applyHomePortalMessage(empty, {
      type: MSG.userHtmlLink,
      items: [
        { midashi: 'A', url: 'https://a.example/', biko: 'memo', kubun: 1 },
        { midashi: 'B', url: 'https://b.example/', biko: 3, kubun: '1' },
        { midashi: 'C' },
      ],
    });
    expect(next.linkItems).toEqual([
      { midashi: 'A', url: 'https://a.example/', biko: 'memo', kubun: 1 },
      { midashi: 'B', url: 'https://b.example/', biko: undefined, kubun: undefined },
    ]);
  });

  it('reads the user own links', () => {
    const next = applyHomePortalMessage(empty, {
      type: MSG.userHtmlLinkMe,
      items: [{ id: 'x', midashi: ' A ', url: ' https://a.example/ ', linkNo: '2' }, { url: 'x' }],
    });
    expect(next.userLinkRecords).toEqual([
      {
        id: 'x',
        version: '',
        linkNo: 2,
        midashi: 'A',
        url: 'https://a.example/',
        biko: '',
        order: 0,
        delFlg: false,
      },
    ]);
  });

  it('ignores other messages and lists without items', () => {
    expect(applyHomePortalMessage(empty, { type: MSG.kyukoInfo, items: [{}] })).toBe(empty);
    expect(applyHomePortalMessage(empty, { type: MSG.newsTopCountHome } as never)).toBe(empty);
  });
});
