// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { jaMessages } from '../../domain/i18n/locales/ja';
import { parseNewsDetail } from '../../domain/portal/news';
import { ReplySection } from './NewsReplySection';
import { NewsPage } from '../pages/NewsPage';

const api = vi.hoisted(() => ({
  markNewsReplyRead: vi.fn(),
  markNewsReplyUnread: vi.fn(),
  sendNewsReply: vi.fn(),
  fetchNewsList: vi.fn(),
  setNewsFavourite: vi.fn(),
}));
vi.mock('../../services/portal/news', () => api);
vi.mock('../layout/PageShell', () => ({
  PageShell: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('../home/KinoPanel', () => ({ KinoPanel: () => null }));
vi.mock('../hooks/usePortalMessage', () => ({ usePortalMessage: vi.fn() }));
vi.mock('../i18n', () => ({ useI18n: () => ({ language: 'ja', t: jaMessages }) }));

let root: ReturnType<typeof createRoot>;
const ok = { ok: true, status: 200, message: '' };
const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('confirm', () => true);
  document.body.innerHTML = '<main></main>';
  root = createRoot(get('main'));
  api.fetchNewsList.mockResolvedValue({
    ok: true,
    items: [{ id: '1', title: '試験', isFavourite: 1 }],
  });
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function renderReply(unread = false) {
  const detail = parseNewsDetail({
    id: 'n',
    canReply: true,
    messageList: [{ replyId: '42', readFlg: unread ? 0 : 1, text: '受信' }],
  })!;
  root.render(
    <ReplySection
      detail={detail}
      onChanged={() => renderReply(true)}
      onDownload={async () => true}
      setNotice={() => undefined}
    />,
  );
}
function change(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    input instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
it('送信中だけ本文・ファイルの変更を止め、失敗時に下書きを残す', async () => {
  let resolve!: (res: typeof ok) => void;
  api.sendNewsReply.mockReturnValue(
    new Promise((r) => {
      resolve = r;
    }),
  );
  act(() => renderReply());
  const text = get<HTMLTextAreaElement>('textarea');
  act(() => change(text, '提出します'));
  act(() => get('button[type=submit]').click());
  expect(text.disabled).toBe(true);
  expect(get<HTMLInputElement>('input[type=file]').disabled).toBe(true);
  expect(get<HTMLButtonElement>('.p-news-reply-actions button').disabled).toBe(true);
  await act(async () => resolve({ ...ok, ok: false }));
  expect(text.value).toBe('提出します');
  expect(text.disabled).toBe(false);
  api.sendNewsReply.mockResolvedValue(ok);
  await act(async () => get('button[type=submit]').click());
  expect(text.value).toBe('');
});

it('手動で未読にした返信は同じ画面で再び自動既読にしない', async () => {
  let see!: (ratio: number) => void;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private cb: (entries: unknown[]) => void) {}
      observe(target: Element) {
        see = (ratio) => this.cb([{ target, isIntersecting: true, intersectionRatio: ratio }]);
      }
      disconnect() {}
      unobserve() {}
    },
  );
  api.markNewsReplyRead.mockResolvedValue(ok);
  api.markNewsReplyUnread.mockResolvedValue(ok);
  act(() => renderReply());
  await act(async () => get('.p-news-reply-msg button').click());
  expect(api.markNewsReplyUnread).toHaveBeenCalledWith('n', '42');
  see(1);
  expect(api.markNewsReplyRead).not.toHaveBeenCalled();
  act(() => root.render(null));
  act(() => renderReply(true));
  see(0.1);
  expect(api.markNewsReplyRead).not.toHaveBeenCalled();
  see(1);
  expect(api.markNewsReplyRead).toHaveBeenCalledWith('42');
});

const openList = () => act(async () => root.render(<NewsPage />));
const choose = (index: number) =>
  act(async () => document.querySelectorAll<HTMLButtonElement>('.p-news-kind-btn')[index]!.click());
it('読み込み中・取得失敗・取得成功で0件を区別する', async () => {
  let finish!: (result: { ok: boolean; message: string }) => void;
  api.fetchNewsList.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  await openList();
  const body = () => get('#p-news-page-list').textContent;
  expect(body()).toContain(jaMessages.common.loading);
  await act(async () => finish({ ok: false, message: '再取得してください' }));
  expect(body()).toContain('再取得してください');
  expect(body()).not.toContain(jaMessages.newsPage.emptyFiltered);
  api.fetchNewsList.mockResolvedValueOnce({ ok: true, items: [] });
  await choose(5);
  expect(body()).toContain(jaMessages.newsPage.emptyPeriod);
});
it('スター欄では解除に失敗したら戻し、成功したら行も除く', async () => {
  await openList();
  await choose(5);
  api.setNewsFavourite.mockResolvedValueOnce({ ...ok, ok: false }).mockResolvedValueOnce(ok);
  await act(async () => get('.p-news-star').click());
  expect(get('.p-news-star').getAttribute('aria-pressed')).toBe('true');
  await act(async () => get('.p-news-star').click());
  expect(document.querySelector('article')).toBeNull();
  expect(get('.p-news-status-msg').textContent).toBe(jaMessages.newsPage.emptyPeriod);
});
it('期間指定からスターを経由して戻っても表示と検索条件が一致する', async () => {
  await openList();
  const select = get<HTMLSelectElement>('select.p-news-select');
  act(() => {
    select.value = 'search';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const dates = () =>
    Array.from(document.querySelectorAll<HTMLInputElement>('input[type=datetime-local]'));
  const values = ['2026-12-01T09:00', '2026-12-10T09:00'];
  act(() => dates().forEach((el, i) => change(el, values[i]!)));
  await act(async () => get('.p-news-date-search button').click());
  await choose(5);
  await choose(0);
  expect(dates().map((el) => el.value)).toEqual(values);
  expect(api.fetchNewsList).toHaveBeenLastCalledWith({
    kind: 'date',
    from: values[0],
    to: values[1],
    key: 'all',
  });
});
