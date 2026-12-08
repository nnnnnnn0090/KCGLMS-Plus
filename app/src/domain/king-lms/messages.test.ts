import { describe, expect, it } from 'vitest';
import {
  countUnreadKingLmsMessages,
  receivedKingLmsMessages,
  kingLmsMessageHtmlToText,
  kingLmsMessagesPageUrl,
  KING_LMS_MESSAGE_TEXT_MAX,
  kingLmsThreadMessages,
  parseKingLmsMessagesPayload,
  parseKingLmsMessageSummary,
  parseKingLmsThreadMessagesPage,
  parseKingLmsThreads,
  parseKingLmsUserId,
  shortKingLmsCourseName,
  splitKingLmsMessageText,
  sortKingLmsMessages,
  threadHasMoreMessages,
  type KingLmsMessage,
} from './messages';

const COURSE = { courseId: '_100_1', courseName: 'テスト講座', isOrganization: false };

function message(overrides: Partial<KingLmsMessage> = {}): KingLmsMessage {
  return {
    courseId: '_100_1',
    courseName: 'テスト講座',
    isOrganization: false,
    conversationId: '_1_1',
    messageId: '_10_1',
    senderName: '山田 太郎',
    postDate: '2026-10-01T00:00:00.000Z',
    unread: false,
    text: '本文',
    fromMe: false,
    ...overrides,
  };
}

describe('parseKingLmsMessageSummary', () => {
  it('keeps courses with messages and skips disabled or hidden ones', () => {
    const parsed = parseKingLmsMessageSummary({
      results: [
        { courseId: '_1_1', courseName: '講座A', isCourseMessagesEnabled: true },
        { courseId: '_2_1', courseName: 'HR', isCourseMessagesEnabled: true, isOrganization: true },
        { courseId: '_3_1', courseName: '使えない', isCourseMessagesEnabled: false },
        { courseId: '_4_1', courseName: '非表示', userHasHidden: true },
        { courseId: '_5_1', courseName: '利用不可', isUserAvailable: false },
        { courseName: 'IDなし' },
        'junk',
      ],
    });
    expect(parsed?.received).toBe(7);
    expect(parsed?.courses).toEqual([
      { courseId: '_1_1', courseName: '講座A', isOrganization: false },
      { courseId: '_2_1', courseName: 'HR', isOrganization: true },
    ]);
  });

  it('returns null for an unexpected shape', () => {
    expect(parseKingLmsMessageSummary({})).toBeNull();
    expect(parseKingLmsMessageSummary(null)).toBeNull();
  });
});

describe('kingLmsMessageHtmlToText', () => {
  it('keeps paragraphs and line breaks', () => {
    expect(kingLmsMessageHtmlToText('<p>一行目</p><p>二行目</p><br><p>三行目</p>')).toBe(
      '一行目\n二行目\n\n三行目',
    );
  });

  it('decodes entities and drops scripts and tags', () => {
    expect(
      kingLmsMessageHtmlToText(
        '<div>A &amp; B &lt;c&gt; &#x41;&#66;&nbsp;x</div><script>alert(1)</script><b>太字</b>',
      ),
    ).toBe('A & B <c> AB x\n太字');
  });

  it('turns list items into bullets', () => {
    expect(kingLmsMessageHtmlToText('<ul><li>一</li><li>二</li></ul>')).toBe('・一\n・二');
  });
});

describe('splitKingLmsMessageText', () => {
  it('uses the first line as the title and keeps the rest', () => {
    expect(splitKingLmsMessageText('\n件名の行\n\n本文一行目\n本文二行目')).toEqual({
      title: '件名の行',
      rest: '本文一行目\n本文二行目',
    });
  });

  it('handles one-line and empty text', () => {
    expect(splitKingLmsMessageText('一行だけ')).toEqual({ title: '一行だけ', rest: '' });
    expect(splitKingLmsMessageText('  \n ')).toEqual({ title: '', rest: '' });
  });
});

describe('shortKingLmsCourseName', () => {
  it('turns full-width letters half-width and drops the campus and period at the end', () => {
    expect(shortKingLmsCourseName('Ｗｅｂデザイン演習【駅前校】水3')).toBe('Webデザイン演習');
    expect(shortKingLmsCourseName('情報基礎Ｂ 【本校】 月12')).toBe('情報基礎B');
    expect(shortKingLmsCourseName('ゼミ【駅前校】')).toBe('ゼミ');
    expect(shortKingLmsCourseName('Ｃ＋＋演習２【駅前校】火12木12')).toBe('C++演習2');
    expect(shortKingLmsCourseName('演習【本校】月1・水2')).toBe('演習');
  });

  it('keeps names without a trailing campus tag', () => {
    expect(shortKingLmsCourseName('ホームルーム2026_A1')).toBe('ホームルーム2026_A1');
    expect(shortKingLmsCourseName('【お知らせ】')).toBe('【お知らせ】');
  });
});

describe('parseKingLmsUserId', () => {
  it('reads only the id', () => {
    expect(parseKingLmsUserId({ id: '_5_1', familyName: '山田' })).toBe('_5_1');
    expect(parseKingLmsUserId(null)).toBe('');
  });
});

describe('parseKingLmsThreads', () => {
  it('reads each thread with its counts', () => {
    expect(
      parseKingLmsThreads({
        results: [
          {
            id: '_7_1',
            totalCount: 3,
            unreadCount: 1,
            updatedDate: '2026-10-02T00:00:00.000Z',
            messages: [{ id: '_71_1' }],
          },
          { id: '_8_1' },
          { messages: [{ id: '_90_1' }] },
          'x',
        ],
      }),
    ).toEqual([
      {
        conversationId: '_7_1',
        totalCount: 3,
        unreadCount: 1,
        messages: [{ id: '_71_1' }],
        updatedDate: '2026-10-02T00:00:00.000Z',
      },
      { conversationId: '_8_1', totalCount: 0, unreadCount: 0, messages: [], updatedDate: '' },
    ]);
  });

  it('returns null for an unexpected shape', () => {
    expect(parseKingLmsThreads({ results: 'x' })).toBeNull();
    expect(parseKingLmsThreads(null)).toBeNull();
  });
});

describe('threadHasMoreMessages', () => {
  const thread = (totalCount: number, messages: unknown[]) => ({
    conversationId: '_1_1',
    totalCount,
    unreadCount: 0,
    messages,
    updatedDate: '',
  });

  it('is true only when the list holds fewer messages than the thread', () => {
    expect(threadHasMoreMessages(thread(3, [{}]))).toBe(true);
    expect(threadHasMoreMessages(thread(1, [{}]))).toBe(false);
    expect(threadHasMoreMessages(thread(0, []))).toBe(false);
  });
});

describe('parseKingLmsThreadMessagesPage', () => {
  it('reads the messages and whether another page follows', () => {
    expect(
      parseKingLmsThreadMessagesPage({
        results: [{ id: '_1_1' }],
        paging: { nextPage: '/learn/api/v1/x?offset=50' },
      }),
    ).toEqual({ messages: [{ id: '_1_1' }], hasMore: true });
    expect(parseKingLmsThreadMessagesPage({ results: [], paging: { nextPage: '' } })).toEqual({
      messages: [],
      hasMore: false,
    });
    expect(parseKingLmsThreadMessagesPage({ results: [] })).toEqual({
      messages: [],
      hasMore: false,
    });
  });

  it('returns null for an unexpected shape', () => {
    expect(parseKingLmsThreadMessagesPage({ results: 'x' })).toBeNull();
  });
});

describe('kingLmsThreadMessages', () => {
  const thread = {
    conversationId: '_7_1',
    totalCount: 3,
    unreadCount: 1,
    messages: [],
    updatedDate: '2026-10-03T00:00:00.000Z',
  };
  const messages = [
    {
      id: '_70_1',
      isRead: true,
      postDate: '2026-10-01T00:00:00.000Z',
      sender: { id: '_200_1', familyName: '佐藤', givenName: '花子' },
      body: { rawText: '<p>古い</p>' },
    },
    {
      id: '_71_1',
      isRead: false,
      postDate: '2026-10-02T00:00:00.000Z',
      sender: { id: '_200_1', familyName: '佐藤', givenName: '花子' },
      body: { rawText: '<p>新しい</p>' },
    },
    {
      id: '_72_1',
      isRead: true,
      sender: { id: '_300_1', familyName: '鈴木', givenName: '一郎' },
      body: { rawText: '<p>返信</p>' },
    },
  ];

  it('makes one row for each message in the thread', () => {
    expect(kingLmsThreadMessages(thread, messages, COURSE, '_300_1')).toEqual([
      {
        ...COURSE,
        conversationId: '_7_1',
        messageId: '_70_1',
        senderName: '佐藤 花子',
        postDate: '2026-10-01T00:00:00.000Z',
        unread: false,
        text: '古い',
        fromMe: false,
      },
      {
        ...COURSE,
        conversationId: '_7_1',
        messageId: '_71_1',
        senderName: '佐藤 花子',
        postDate: '2026-10-02T00:00:00.000Z',
        unread: true,
        text: '新しい',
        fromMe: false,
      },
      {
        ...COURSE,
        conversationId: '_7_1',
        messageId: '_72_1',
        senderName: '鈴木 一郎',
        // 日時がないときはスレッドの更新日時
        postDate: '2026-10-03T00:00:00.000Z',
        unread: false,
        text: '返信',
        fromMe: true,
      },
    ]);
  });

  it('skips messages without an id and the same message twice', () => {
    const rows = kingLmsThreadMessages(
      thread,
      [messages[0], messages[0], { body: { rawText: 'x' } }, 'x'],
      COURSE,
    );
    expect(rows.map((row) => row.messageId)).toEqual(['_70_1']);
  });

  it('marks the newest message from someone else unread when only the thread says so', () => {
    const noFlags = messages.map(({ isRead: _isRead, ...rest }) => rest);
    const rows = kingLmsThreadMessages(thread, noFlags, COURSE, '_300_1');
    expect(rows.filter((row) => row.unread).map((row) => row.messageId)).toEqual(['_71_1']);
  });

  it('leaves everything read when the thread has nothing unread', () => {
    const noFlags = messages.map(({ isRead: _isRead, ...rest }) => rest);
    const rows = kingLmsThreadMessages({ ...thread, unreadCount: 0 }, noFlags, COURSE);
    expect(rows.some((row) => row.unread)).toBe(false);
  });

  it('cuts very long text', () => {
    const rows = kingLmsThreadMessages(
      thread,
      [{ id: '_1_1', body: { rawText: 'あ'.repeat(KING_LMS_MESSAGE_TEXT_MAX + 50) } }],
      COURSE,
    );
    expect(rows[0].text.length).toBe(KING_LMS_MESSAGE_TEXT_MAX + 1);
  });
});

describe('stored payload', () => {
  it('reads valid items newest first and drops broken ones', () => {
    const parsed = parseKingLmsMessagesPayload({
      capturedAt: 123,
      items: [
        message({ conversationId: '_1_1', postDate: '2026-10-01T00:00:00.000Z' }),
        { courseId: '_1_1' },
        message({ conversationId: '_2_1', postDate: '2026-10-03T00:00:00.000Z', unread: true }),
      ],
    });
    expect(parsed?.capturedAt).toBe(123);
    expect(parsed?.items.map((item) => item.conversationId)).toEqual(['_2_1', '_1_1']);
    expect(countUnreadKingLmsMessages(parsed!.items)).toBe(1);
  });

  it('reads data saved before the sender check as not sent by me', () => {
    const { fromMe: _omit, ...old } = message();
    expect(parseKingLmsMessagesPayload({ capturedAt: 1, items: [old] })?.items[0].fromMe).toBe(
      false,
    );
    expect(
      parseKingLmsMessagesPayload({ capturedAt: 1, items: [message({ fromMe: true })] })?.items[0]
        .fromMe,
    ).toBe(true);
  });

  it('rejects data without a capture time', () => {
    expect(parseKingLmsMessagesPayload({ items: [] })).toBeUndefined();
    expect(parseKingLmsMessagesPayload(null)).toBeUndefined();
  });

  it('sorts without changing the input', () => {
    const items = [message({ postDate: '2026-01-01' }), message({ postDate: '2026-02-01' })];
    expect(sortKingLmsMessages(items)[0].postDate).toBe('2026-02-01');
    expect(items[0].postDate).toBe('2026-01-01');
  });
});

describe('kingLmsMessagesPageUrl', () => {
  it('uses the organization path for organizations', () => {
    expect(kingLmsMessagesPageUrl('_1_1', false)).toBe(
      'https://king-lms.kcg.edu/ultra/courses/_1_1/messages',
    );
    expect(kingLmsMessagesPageUrl('_2_1', true)).toBe(
      'https://king-lms.kcg.edu/ultra/organizations/_2_1/messages',
    );
  });
});

describe('receivedKingLmsMessages', () => {
  it('leaves out threads where I sent the last message', () => {
    const items = [
      message({ conversationId: '_1_1', fromMe: false }),
      message({ conversationId: '_2_1', fromMe: true }),
    ];
    expect(receivedKingLmsMessages(items).map((item) => item.conversationId)).toEqual(['_1_1']);
  });
});
