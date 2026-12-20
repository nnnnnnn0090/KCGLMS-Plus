/** @vitest-environment jsdom */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FETCH_HOOK, MSG } from '../../contract/messages';

const postReplayRequest = vi.hoisted(() => vi.fn());
vi.mock('../../platform/messaging/page-bus', () => ({ postReplayRequest }));

type Inbox = typeof import('./inbox');
let inbox: Inbox;

function receive(data: unknown, origin = location.origin) {
  window.dispatchEvent(new MessageEvent('message', { data, origin }));
}

beforeEach(async () => {
  vi.resetModules();
  postReplayRequest.mockReset();
  inbox = await import('./inbox');
});

describe('subscribePortalInbox', () => {
  it('asks for a replay when the first subscriber arrives', () => {
    const stopA = inbox.subscribePortalInbox(() => undefined);
    inbox.subscribePortalInbox(() => undefined);
    expect(postReplayRequest).toHaveBeenCalledTimes(1);
    stopA();
  });

  it('passes on trusted messages of the asked types only', () => {
    const all = vi.fn();
    const onlyNews = vi.fn();
    inbox.subscribePortalInbox(all);
    const stop = inbox.subscribePortalInbox(onlyNews, { msgTypes: [MSG.newsTopCountHome] });

    const news = { type: MSG.newsTopCountHome, source: FETCH_HOOK.source, items: [] };
    receive(news);
    receive({ type: MSG.newsImportantHome, source: FETCH_HOOK.source, items: [] });
    receive({ ...news, source: 'someone-else' });
    receive(news, 'https://evil.example');
    receive({ type: FETCH_HOOK.replayRequest, source: FETCH_HOOK.source });

    expect(all).toHaveBeenCalledTimes(2);
    expect(onlyNews).toHaveBeenCalledWith(news);
    expect(onlyNews).toHaveBeenCalledTimes(1);

    stop();
    receive(news);
    expect(onlyNews).toHaveBeenCalledTimes(1);
  });
});

describe('home inbox store', () => {
  it('updates the snapshot and tells subscribers only when something changed', () => {
    const onChange = vi.fn();
    const stop = inbox.subscribeHomePortalInbox(onChange);
    const before = inbox.getHomePortalInboxSnapshot();

    receive({ type: MSG.newsImportantHome, source: FETCH_HOOK.source, items: [{ id: 1 }] });
    expect(inbox.getHomePortalInboxSnapshot().importantNews).toEqual([{ id: 1 }]);
    expect(inbox.getHomePortalInboxSnapshot()).not.toBe(before);
    expect(onChange).toHaveBeenCalledTimes(1);

    receive({ type: MSG.kyukoInfo, source: FETCH_HOOK.source, items: [] });
    expect(onChange).toHaveBeenCalledTimes(1);

    inbox.pushHomePortalMessage({ type: MSG.newsTopCountHome, items: [{ id: 2 }] });
    expect(inbox.getHomePortalInboxSnapshot().latestNews).toEqual([{ id: 2 }]);
    expect(onChange).toHaveBeenCalledTimes(2);

    stop();
    inbox.pushHomePortalMessage({ type: MSG.newsTopCountHome, items: [] });
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
