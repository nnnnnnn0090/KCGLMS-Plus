/** @vitest-environment jsdom */
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COMMUNITY_API_ORIGIN } from '../../contract/origins';
import { MSG } from '../../contract/messages';
import { pushHomePortalMessage } from '../portal/inbox';
import { getCommunityDisclaimerAccepted } from './access';
import { establishCommunityStudentGate } from './student-gate';
import { hashGateCandidates } from '../../domain/community/student-key-hash';

vi.mock('./access', () => ({ getCommunityDisclaimerAccepted: vi.fn() }));

const nonce = 'a'.repeat(64);
const request = vi.fn<typeof fetch>();
const submit = () => establishCommunityStudentGate(COMMUNITY_API_ORIGIN);

beforeEach(() => {
  request.mockReset();
  vi.stubGlobal('fetch', request);
  vi.mocked(getCommunityDisclaimerAccepted).mockResolvedValue(true);
  pushHomePortalMessage({
    type: MSG.userHtmlLink,
    items: [
      { kubun: 0, midashi: 'Example A', url: 'https://a.example/' },
      { kubun: 0, midashi: 'Example B', url: 'https://b.example/' },
      { kubun: 1, midashi: 'Private', url: 'https://private.example/' },
    ],
  });
  pushHomePortalMessage({
    type: MSG.newsTopCountHome,
    items: [
      { sender: ' Example　Sender ', title: 'Private title' },
      { sender: 'Example Sender', title: 'Duplicate' },
    ],
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('community gate', () => {
  it('sends only fresh hashes of assigned links and distinct senders', async () => {
    request
      .mockResolvedValueOnce(Response.json({ nonce }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    expect(await submit()).toEqual({ ok: true });
    expect(request).toHaveBeenCalledTimes(2);
    const hash = (kind: string, label: string) =>
      createHash('sha256')
        .update(JSON.stringify(['v3', nonce, kind, label]))
        .digest('hex');
    const options = request.mock.calls[1]![1]!;
    expect(options).toMatchObject({
      method: 'POST',
      credentials: 'include',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    });
    expect(JSON.parse(String(options.body))).toEqual({
      nonce,
      links: [hash('link', 'Example A'), hash('link', 'Example B')].sort(),
      senders: [hash('sender', 'Example Sender')],
    });
  });

  it('changes every digest when the challenge changes', async () => {
    const first = await hashGateCandidates(nonce, ['A'], ['A']);
    const second = await hashGateCandidates('b'.repeat(64), ['A'], ['A']);
    expect(first.links).not.toEqual(first.senders);
    expect(first.links).not.toEqual(second.links);
    expect(first.senders).not.toEqual(second.senders);
  });

  it('requires current consent and the allowed server before any request', async () => {
    await establishCommunityStudentGate('https://other.example');
    vi.mocked(getCommunityDisclaimerAccepted).mockResolvedValue(false);
    expect((await submit()).ok).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it('stops if the portal changes during the request', async () => {
    request.mockImplementationOnce(async () => {
      pushHomePortalMessage({ type: MSG.newsTopCountHome, items: [] });
      return Response.json({ nonce });
    });
    expect((await submit()).ok).toBe(false);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('never falls back to a static proof', async () => {
    request.mockResolvedValueOnce(Response.json({ nonce: 'bad' }));
    expect((await submit()).ok).toBe(false);
    expect(request).toHaveBeenCalledTimes(1);
  });
});
