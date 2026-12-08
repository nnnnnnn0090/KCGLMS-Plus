// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messagesForLanguage } from '../../domain/i18n/messages';
import { SK } from '../../contract/storage-keys';
import { developerNoticeContentKey } from '../../services/developer/content';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const t = messagesForLanguage('ja');
let storedKey: unknown;
let noticeJson: Record<string, unknown>;
const listeners = new Map<string, (value: unknown) => void>();
const setStorage = vi.fn(async (_items: Record<string, unknown>) => {});

vi.mock('../i18n', () => ({ useI18n: () => ({ language: 'ja', locale: 'ja', t }) }));
vi.mock('../../services/storage', () => ({
  default: {
    get: vi.fn(async () => ({ [SK.developerNoticeCollapsed]: storedKey })),
    set: (items: Record<string, unknown>) => setStorage(items),
  },
  subscribeStorageKey: (key: string, fn: (value: unknown) => void) => {
    listeners.set(key, fn);
    return () => {
      listeners.delete(key);
    };
  },
}));
vi.mock('../../services/developer/content', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/developer/content')>()),
  fetchDeveloperNoticeJson: async () => new Response(JSON.stringify(noticeJson)),
}));

const NOTICE = { title: 'アップデートのお知らせ', message: '新しい機能を追加しました。' };
const KEY = developerNoticeContentKey(NOTICE);

let root: ReturnType<typeof createRoot> | null = null;

async function render(): Promise<void> {
  document.body.innerHTML = '<div id="out"></div>';
  const { useDeveloperNotice } = await import('../hooks/useDeveloperNotice');
  const { DeveloperNoticePanel } = await import('./DeveloperNoticePanel');
  function Harness() {
    const { notice, lang, collapsed, toggleCollapsed } = useDeveloperNotice('ja');
    return notice ? (
      <DeveloperNoticePanel
        notice={notice}
        lang={lang}
        collapsed={collapsed}
        onToggle={toggleCollapsed}
      />
    ) : null;
  }
  root = createRoot(document.getElementById('out')!);
  await act(async () => {
    root!.render(<Harness />);
  });
}

const toggle = () => document.querySelector<HTMLButtonElement>('#out .p-developer-notice-toggle');
const body = () => document.querySelector<HTMLElement>('#out #p-developer-notice')!;
/** 本文が開いているか（閉じているときは inert で操作と読み上げから外れる） */
const bodyOpen = () => body().classList.contains('is-open') && !body().hasAttribute('inert');

beforeEach(() => {
  storedKey = undefined;
  noticeJson = { ...NOTICE };
  setStorage.mockClear();
});

afterEach(() => {
  act(() => root?.unmount());
});

describe('DeveloperNoticePanel', () => {
  it('shows a new notice open, with a header that collapses it', async () => {
    await render();
    expect(toggle()?.getAttribute('aria-expanded')).toBe('true');
    expect(toggle()?.getAttribute('aria-controls')).toBe('p-developer-notice');
    expect(toggle()?.textContent).toContain(NOTICE.title);
    expect(toggle()?.textContent).toContain(t.developerNotice.collapse);
    expect(bodyOpen()).toBe(true);
    expect(body().textContent).toContain(NOTICE.message);
  });

  it('remembers the collapsed notice by its content', async () => {
    await render();
    act(() => toggle()!.click());
    expect(toggle()?.getAttribute('aria-expanded')).toBe('false');
    expect(toggle()?.textContent).toContain(t.developerNotice.expand);
    expect(bodyOpen()).toBe(false);
    expect(setStorage).toHaveBeenLastCalledWith({ [SK.developerNoticeCollapsed]: KEY });

    act(() => toggle()!.click());
    expect(bodyOpen()).toBe(true);
    expect(setStorage).toHaveBeenLastCalledWith({ [SK.developerNoticeCollapsed]: '' });
  });

  it('stays collapsed while the content is the same', async () => {
    storedKey = KEY;
    await render();
    expect(toggle()?.getAttribute('aria-expanded')).toBe('false');
    expect(bodyOpen()).toBe(false);
  });

  it('opens again when the content changes', async () => {
    storedKey = KEY;
    noticeJson = { ...NOTICE, message: '別の機能も追加しました。' };
    await render();
    expect(toggle()?.getAttribute('aria-expanded')).toBe('true');
    expect(bodyOpen()).toBe(true);
    expect(setStorage).not.toHaveBeenCalled();
  });

  it('follows a collapse made in another tab', async () => {
    await render();
    act(() => listeners.get(SK.developerNoticeCollapsed)?.(KEY));
    expect(bodyOpen()).toBe(false);
    act(() => listeners.get(SK.developerNoticeCollapsed)?.(''));
    expect(bodyOpen()).toBe(true);
  });

  it('has nothing to collapse when there is only a title', async () => {
    noticeJson = { title: NOTICE.title };
    await render();
    expect(toggle()).toBeNull();
    expect(document.querySelector('#out .p-developer-notice-head-title')?.textContent).toBe(
      NOTICE.title,
    );
  });
});
