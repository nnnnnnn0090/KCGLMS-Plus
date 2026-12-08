// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messagesForLanguage } from '../../domain/i18n/messages';
import { SK } from '../../contract/storage-keys';
import type { KingLmsMessage } from '../../domain/king-lms/messages';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const t = messagesForLanguage('ja');
let stored: unknown;
let autoRun: unknown;
const listeners = new Map<string, (value: unknown) => void>();
const beginSync = vi.fn(async () => {});

vi.mock('../i18n', () => ({ useI18n: () => ({ language: 'ja', locale: 'ja', t }) }));
vi.mock('../../services/king-lms/course-sync', () => ({
  beginKingLmsMessagesSync: () => beginSync(),
}));
vi.mock('../../services/storage', () => ({
  default: {
    get: vi.fn(async () => ({ [SK.kingLmsMessages]: stored, [SK.kingLmsAutoSyncRun]: autoRun })),
  },
  subscribeStorageKey: (key: string, fn: (value: unknown) => void) => {
    listeners.set(key, fn);
    return () => {
      listeners.delete(key);
    };
  },
}));

function item(i: number, overrides: Partial<KingLmsMessage> = {}): KingLmsMessage {
  return {
    courseId: `_${i}_1`,
    courseName: `講座${i}`,
    isOrganization: false,
    conversationId: `_c${i}_1`,
    messageId: `_m${i}_1`,
    senderName: `送信者${i}`,
    postDate: `2026-10-${String(10 + i).padStart(2, '0')}T01:00:00.000Z`,
    unread: false,
    text: `件名${i}\n二行目`,
    fromMe: false,
    ...overrides,
  };
}

let root: ReturnType<typeof createRoot> | null = null;

async function render(): Promise<void> {
  document.body.innerHTML = '<div id="out"></div>';
  const { KingLmsMessagesPanel } = await import('./KingLmsMessagesPanel');
  root = createRoot(document.getElementById('out')!);
  await act(async () => {
    root!.render(<KingLmsMessagesPanel />);
  });
}

const all = (sel: string) => Array.from(document.querySelectorAll<HTMLElement>(`#out ${sel}`));
const one = (sel: string) => document.querySelector<HTMLElement>(`#out ${sel}`)!;

beforeEach(() => {
  stored = undefined;
  autoRun = undefined;
  beginSync.mockClear();
});

function runAt(step: 'assignments' | 'messages') {
  return {
    runId: 'r1',
    tabId: 7,
    steps: ['assignments', 'messages'],
    index: step === 'assignments' ? 0 : 1,
    startedAt: Date.now(),
  };
}

afterEach(() => {
  act(() => root?.unmount());
});

describe('KingLmsMessagesPanel', () => {
  it('asks to import when nothing is saved yet', async () => {
    await render();
    expect(one('.p-empty').textContent).toBe(t.kingLmsMessages.noData);
    expect(all('.p-lms-msg')).toHaveLength(0);
  });

  it('shows 5, then 10 with unread first, then links to King LMS for the rest', async () => {
    stored = {
      capturedAt: Date.now(),
      items: Array.from({ length: 14 }, (_, i) => item(i, { unread: i === 1 || i === 4 })),
    };
    await render();
    const courses = (list: HTMLElement) =>
      Array.from(list.querySelectorAll('.p-lms-msg__course')).map((el) => el.textContent);
    let [unreadList, recentList] = all('.p-lms-msgs__list');
    expect(unreadList.getAttribute('aria-label')).toBe(t.kingLmsMessages.unread);
    expect(recentList.getAttribute('aria-label')).toBe(t.kingLmsMessages.recent);
    expect(courses(unreadList)).toEqual(['講座4', '講座1']);
    expect(courses(recentList)).toEqual(['講座13', '講座12', '講座11']);
    expect(one('.p-lms-msgs__unread').textContent).toBe(t.kingLmsMessages.unreadCount(2));
    expect(one('.p-lms-msgs__more').textContent).toBe(t.kingLmsMessages.showMore);

    act(() => one('button.p-lms-msgs__more').click());
    [unreadList, recentList] = all('.p-lms-msgs__list');
    expect(courses(unreadList)).toEqual(['講座4', '講座1']);
    expect(courses(recentList)).toHaveLength(8);
    expect(all('.p-lms-msg')).toHaveLength(10);
    expect(document.querySelector('button.p-lms-msgs__more')).toBeNull();
    const link = one('a.p-lms-msgs__more') as HTMLAnchorElement;
    expect(link.textContent).toBe(t.kingLmsMessages.openAll(14));
    expect(new URL(link.href).searchParams.get('redirectUrl')).toBe(
      'https://king-lms.kcg.edu/ultra/messages',
    );
    expect(link.target).toBe('_blank');
  });

  it('shows everything after "show more" when there are 10 or fewer', async () => {
    stored = { capturedAt: Date.now(), items: Array.from({ length: 7 }, (_, i) => item(i)) };
    await render();
    expect(all('.p-lms-msg')).toHaveLength(5);
    act(() => one('button.p-lms-msgs__more').click());
    expect(all('.p-lms-msg')).toHaveLength(7);
    expect(document.querySelector('.p-lms-msgs__more')).toBeNull();
  });

  it('says when nothing is unread', async () => {
    stored = { capturedAt: Date.now(), items: [item(1), item(2)] };
    await render();
    expect(one('.p-lms-msgs__none').textContent).toBe(t.kingLmsMessages.noUnread);
    expect(all('.p-lms-msg')).toHaveLength(2);
    expect(document.querySelector('.p-lms-msgs__more')).toBeNull();
  });

  it('shows the first line as the title, a short course name and the sender', async () => {
    stored = {
      capturedAt: Date.now(),
      items: [
        item(1, {
          text: '件名の行\n\n本文です',
          courseName: 'Ｗｅｂ演習【駅前校】水3',
        }),
      ],
    };
    await render();
    expect(one('.p-lms-msg__title').textContent).toBe('件名の行');
    expect(one('.p-lms-msg__course').textContent).toBe('Web演習');
    expect(one('.p-lms-msg__course').getAttribute('title')).toBe('Ｗｅｂ演習【駅前校】水3');
    expect(one('.p-lms-msg__sender').textContent).toBe('送信者1');
    // 閉じているあいだは本文を inert にして、操作と読み上げから外す（閉じる動きのため DOM には残す）
    const detail = () => one('.p-lms-msg .p-collapsible');
    expect(detail().hasAttribute('inert')).toBe(true);
    expect(detail().classList.contains('is-open')).toBe(false);
    // 最初の表示では見出しを動かさない
    expect(one('.p-lms-msg__main').classList.contains('is-swapped')).toBe(false);

    act(() => one('.p-lms-msg__toggle').click());
    expect(one('.p-lms-msg__toggle').getAttribute('aria-expanded')).toBe('true');
    expect(detail().hasAttribute('inert')).toBe(false);
    expect(detail().classList.contains('is-open')).toBe(true);
    // 一度押したら、見出しの入れ替わりはふわっと出す
    expect(one('.p-lms-msg__main').classList.contains('is-swapped')).toBe(true);
    // 1 行目も本文の一部として枠の中に出し、見出しはコース・送信者と年・時刻入りの日時にする
    expect(one('.p-lms-msg__text').textContent).toBe('件名の行\n\n本文です');
    expect(document.querySelector('.p-lms-msg__title')).toBeNull();
    expect(document.querySelector('.p-lms-msg__sub')).toBeNull();
    expect(one('.p-lms-msg__from .p-lms-msg__course').textContent).toBe('Web演習');
    expect(one('.p-lms-msg__from .p-lms-msg__sender').textContent).toBe('送信者1');
    expect(one('.p-lms-msg__date').textContent).toBe(one('.p-lms-msg__date').getAttribute('title'));
    expect(one('.p-lms-msg__date').textContent).toMatch(/2026/);
    // King LMS へのサインインを経由して、そのコースのメッセージを開く
    const open = new URL(one('.p-lms-msg__open').getAttribute('href')!);
    expect(open.pathname).toBe('/auth-saml/saml/login');
    expect(open.searchParams.get('redirectUrl')).toBe(
      'https://king-lms.kcg.edu/ultra/courses/_1_1/messages',
    );

    act(() => one('.p-lms-msg__toggle').click());
    expect(one('.p-lms-msg__title').textContent).toBe('件名の行');
    expect(detail().hasAttribute('inert')).toBe(true);
    expect(detail().classList.contains('is-open')).toBe(false);
  });

  it('leaves out threads where I sent the last message', async () => {
    stored = {
      capturedAt: Date.now(),
      items: [
        item(1),
        item(2, { fromMe: true }),
        item(3),
        // いちばん新しい 3 件（19〜21）は自分が最後に送ったもの
        ...Array.from({ length: 12 }, (_, i) => item(10 + i, { fromMe: i >= 9 })),
      ],
    };
    await render();
    const titles = () => all('.p-lms-msg__title').map((el) => el.textContent);
    expect(titles()).toEqual(['件名18', '件名17', '件名16', '件名15', '件名14']);
    act(() => one('button.p-lms-msgs__more').click());
    expect(all('.p-lms-msg')).toHaveLength(10);
    // King LMS で見られる件数も、自分が最後に送ったものを除いて数える（2 + 9 件）
    expect(one('a.p-lms-msgs__more').textContent).toBe(t.kingLmsMessages.openAll(11));
  });

  it('says there are no messages when every thread ended with mine', async () => {
    stored = { capturedAt: Date.now(), items: [item(1, { fromMe: true })] };
    await render();
    expect(one('.p-empty').textContent).toBe(t.kingLmsMessages.empty);
  });

  it('shows when the list was last updated next to the button', async () => {
    stored = { capturedAt: Date.now(), items: [item(1)] };
    await render();
    expect(one('.p-lms-msgs__updated').textContent).toBe(
      t.kingLmsMessages.updated(t.calendar.justNow),
    );
  });

  it('updates when the bridge saves new messages', async () => {
    await render();
    act(() => listeners.get(SK.kingLmsMessages)?.({ capturedAt: Date.now(), items: [] }));
    expect(one('.p-empty').textContent).toBe(t.kingLmsMessages.empty);
  });

  it('shows that the background tab is updating the messages', async () => {
    stored = { capturedAt: Date.now() - 3_600_000, items: [item(1)] };
    autoRun = runAt('messages');
    await render();
    const button = one('.p-lms-msgs-refresh') as HTMLButtonElement;
    expect(button.textContent).toBe(t.kingLmsMessages.autoUpdating);
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-label')).toBe(t.kingLmsMessages.autoUpdatingAria);
    expect(all('.p-lms-msgs__updated')).toHaveLength(0);

    act(() => listeners.get(SK.kingLmsAutoSyncRun)?.(undefined));
    expect(one('.p-lms-msgs-refresh').textContent).toBe(t.kingLmsMessages.refresh);
    expect(all('.p-lms-msgs__updated')).toHaveLength(1);
  });

  it('keeps the button usable while only assignments are being updated', async () => {
    autoRun = runAt('assignments');
    await render();
    const button = one('.p-lms-msgs-refresh') as HTMLButtonElement;
    expect(button.textContent).toBe(t.kingLmsMessages.refresh);
    expect(button.disabled).toBe(false);
  });

  it('ignores an old leftover record of an automatic update', async () => {
    autoRun = { ...runAt('messages'), startedAt: Date.now() - 60 * 60_000 };
    await render();
    expect(one('.p-lms-msgs-refresh').textContent).toBe(t.kingLmsMessages.refresh);
  });

  it('starts the King LMS sync from the update button', async () => {
    await render();
    await act(async () => one('.p-lms-msgs-refresh').click());
    expect(beginSync).toHaveBeenCalledOnce();
    expect(one('.p-lms-msgs-refresh').getAttribute('aria-busy')).toBe('true');
  });
});

describe('formatKingLmsMessageDate', () => {
  const now = new Date(2026, 11, 8, 15, 0).getTime();
  const at = (...parts: [number, number, number, number?, number?]) =>
    new Date(...(parts as [number, number, number, number, number])).toISOString();

  it('uses today, yesterday, the month and day, or the full date', async () => {
    const { formatKingLmsMessageDate } = await import('./KingLmsMessageRow');
    expect(formatKingLmsMessageDate(at(2026, 11, 8, 9, 12), 'ja', now)).toBe('今日 9:12');
    expect(formatKingLmsMessageDate(at(2026, 11, 7, 23, 0), 'ja', now)).toBe('昨日');
    expect(formatKingLmsMessageDate(at(2026, 10, 30, 10, 0), 'ja', now)).toBe('11/30');
    expect(formatKingLmsMessageDate(at(2025, 9, 23, 10, 0), 'ja', now)).toBe('2025/10/23');
    expect(formatKingLmsMessageDate('not a date', 'ja', now)).toBe('');
  });
});

describe('formatKingLmsUpdatedAgo', () => {
  it('rounds to minutes, hours or days', async () => {
    const { formatKingLmsUpdatedAgo } = await import('./KingLmsMessagesPanel');
    const now = 10_000_000_000;
    expect(formatKingLmsUpdatedAgo(now - 30_000, 'ja', now, 'たった今')).toBe('たった今');
    expect(formatKingLmsUpdatedAgo(now - 3 * 60_000, 'ja', now, 'たった今')).toBe('3 分前');
    expect(formatKingLmsUpdatedAgo(now - 2 * 3_600_000, 'ja', now, 'たった今')).toBe('2 時間前');
    expect(formatKingLmsUpdatedAgo(now - 3 * 86_400_000, 'en', now, 'just now')).toBe('3 days ago');
  });
});
