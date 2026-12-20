/** @vitest-environment jsdom */
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MSG } from '../../contract/messages';
import { COMMUNITY_API_ORIGIN } from '../../contract/origins';
import {
  acceptCommunityDisclaimer,
  fetchCommunityAccess,
  getCommunityDisclaimerAccepted,
} from '../../services/community/access';
import { urls } from '../../services/portal/api';
import { pushHomePortalMessage } from '../../services/portal/inbox';
import { pageFetch } from '../../services/portal/page-fetch';
import { flushAsync, renderHook } from '../../test-support/render-hook';
import { useCommunityEntry } from './useCommunityEntry';

vi.mock('../../services/community/access', () => ({
  acceptCommunityDisclaimer: vi.fn(),
  fetchCommunityAccess: vi.fn(),
  getCommunityDisclaimerAccepted: vi.fn(),
}));
vi.mock('../../services/portal/page-fetch', () => ({ pageFetch: vi.fn() }));

const office = { midashi: 'Example A', kubun: 0, url: 'https://a.example/' };
const lms = { midashi: 'Example B', kubun: 0, url: 'https://b.example/' };
const notice = { sender: 'Example Sender', title: 'お知らせ' };

function links(...items: unknown[]) {
  act(() => pushHomePortalMessage({ type: MSG.userHtmlLink, items }));
}

function news(...items: unknown[]) {
  act(() => pushHomePortalMessage({ type: MSG.newsTopCountHome, items }));
}

let unmount: () => void;
function mount(source: 'portal' | 'home2-mail' = 'portal') {
  const hook = renderHook(() => useCommunityEntry(source));
  unmount = hook.unmount;
  return hook.result;
}

beforeEach(() => {
  vi.resetAllMocks();
  history.replaceState(null, '', '/portal/');
  links();
  news();
  vi.mocked(fetchCommunityAccess).mockResolvedValue({
    enabled: true,
    apiOrigin: COMMUNITY_API_ORIGIN,
  });
  vi.mocked(getCommunityDisclaimerAccepted).mockResolvedValue(true);
});

afterEach(() => {
  unmount();
});

describe('useCommunityEntry', () => {
  it('waits for both assigned links and the sender before opening a deep link', async () => {
    history.replaceState(null, '', '/portal/?ca=1');
    const entry = mount();
    await flushAsync();
    links(lms, office);
    await flushAsync();
    expect(entry.current.showEntry).toBe(false);
    expect(getCommunityDisclaimerAccepted).not.toHaveBeenCalled();
    news(notice);
    await flushAsync();
    expect(entry.current).toMatchObject({ showEntry: true, activityOpen: true });
    expect(pageFetch).not.toHaveBeenCalled();
    news();
    expect(entry.current).toMatchObject({ showEntry: false, activityOpen: false });
  });

  it.each([
    { name: 'office missing', items: [lms], row: notice },
    { name: 'LMS missing', items: [office], row: notice },
    { name: 'custom shortcut', items: [office, { ...lms, kubun: 1 }], row: notice },
    { name: 'unknown link type', items: [lms, { ...office, kubun: undefined }], row: notice },
    { name: 'duplicate link', items: [office, office], row: notice },
    { name: 'title only', items: [office, lms], row: { sender: '', title: 'Example Sender' } },
    { name: 'invalid sender', items: [office, lms], row: { sender: ['Example Sender'] } },
  ])('keeps the entry closed for $name', async ({ items, row }) => {
    history.replaceState(null, '', '/portal/?ca=1');
    links(...items);
    news(row);
    const entry = mount();
    await flushAsync();
    await act(() => entry.current.open());
    await act(() => entry.current.accept());
    expect(entry.current).toMatchObject({
      showEntry: false,
      activityOpen: false,
      consentOpen: false,
    });
    expect(acceptCommunityDisclaimer).not.toHaveBeenCalled();
    expect(getCommunityDisclaimerAccepted).not.toHaveBeenCalled();
  });

  it('checks the same sources on non-home pages and still requires consent', async () => {
    history.replaceState(null, '', '/portal/News');
    vi.mocked(getCommunityDisclaimerAccepted).mockResolvedValue(false);
    const entry = mount();
    await flushAsync();
    expect(vi.mocked(pageFetch).mock.calls).toEqual([
      [urls.userHtmlLink()],
      [urls.newsTopCountHome()],
    ]);
    news(notice);
    links(office, lms);
    await flushAsync();
    await act(() => entry.current.open());
    expect(entry.current).toMatchObject({
      showEntry: true,
      consentOpen: true,
      activityOpen: false,
    });
    await act(() => entry.current.accept());
    expect(entry.current.activityOpen).toBe(true);
    links(office);
    expect(entry.current).toMatchObject({ showEntry: false, activityOpen: false });
  });

  it.each(['portal', 'home2-mail'] as const)(
    'does not fetch extra data when inactive on %s',
    async (source) => {
      history.replaceState(null, '', '/portal/News?ca=1');
      if (source === 'portal')
        vi.mocked(fetchCommunityAccess).mockResolvedValue({ enabled: false, apiOrigin: '' });
      links(office, lms);
      news(notice);
      const entry = mount(source);
      await flushAsync();
      expect(entry.current.showEntry).toBe(false);
      expect(pageFetch).not.toHaveBeenCalled();
    },
  );
});
