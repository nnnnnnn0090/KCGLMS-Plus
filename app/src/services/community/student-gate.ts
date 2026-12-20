/** 同意を確認し、入室ごとに新しい乱数を取得してコミュニティと照合する。 */

import { GATE_HEX } from '@community-boundary/gate';
import { COMMUNITY_BOUNDARY_TIMING } from '@community-boundary/timing';
import { isAllowedCommunityApiOrigin, normalizeCommunityApiOrigin } from '../../contract/origins';
import { hashGateCandidates } from '../../domain/community/student-key-hash';
import { getCommunityDisclaimerAccepted } from './access';
import { gateCandidates } from './portal-labels';

type CommunityGateFailure = 'network' | 'forbidden' | 'timeout';
const forbidden = { ok: false, reason: 'forbidden' } as const;

async function requestNonce(url: string, options: RequestInit): Promise<string | null> {
  const challenge = await fetch(url, { ...options, credentials: 'omit' });
  if (challenge.status !== 200) return null;
  const { nonce } = (await challenge.json()) as { nonce?: unknown };
  return typeof nonce === 'string' && GATE_HEX.test(nonce) ? nonce : null;
}

/** 同意後に毎回新しい乱数を使う。正解は保持せず、候補の原文も送らない。 */
export async function establishCommunityStudentGate(
  origin: string,
  signal?: AbortSignal,
): Promise<{ ok: true } | { ok: false; reason: CommunityGateFailure }> {
  if (normalizeCommunityApiOrigin(origin) !== origin || !isAllowedCommunityApiOrigin(origin))
    return forbidden;
  const candidates = gateCandidates();
  if (!candidates || !(await getCommunityDisclaimerAccepted().catch(() => false))) return forbidden;
  const timeout = AbortSignal.timeout(COMMUNITY_BOUNDARY_TIMING.gateTimeoutMs);
  const options = {
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  } as const;
  try {
    const url = origin + '/api/gate';
    const nonce = await requestNonce(url, options);
    if (!nonce) return forbidden;
    const body = await hashGateCandidates(nonce, candidates.links, candidates.senders);
    if (!candidates.stillCurrent() || options.signal.aborted) return forbidden;
    const response = await fetch(url, {
      ...options,
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (response.status === 204 && candidates.stillCurrent()) return { ok: true };
    if (response.status === 403) return forbidden;
    return { ok: false, reason: 'network' };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return { ok: false, reason: 'timeout' };
    }
    return { ok: false, reason: 'network' };
  }
}
