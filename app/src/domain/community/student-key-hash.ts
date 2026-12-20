/** 使い捨て乱数とポータルの候補から入室確認用のハッシュを作る。 */

import { GATE_HEX, gateHashInput } from '@community-boundary/gate';

export async function hashGateCandidates(nonce: string, links: string[], senders: string[]) {
  if (!GATE_HEX.test(nonce)) throw new Error('Invalid community challenge');
  async function hash(kind: 'link' | 'sender', label: string): Promise<string> {
    const data = new TextEncoder().encode(gateHashInput(nonce, kind, label));
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join(
      '',
    );
  }
  const [linkHashes, senderHashes] = await Promise.all([
    Promise.all(links.map((value) => hash('link', value))),
    Promise.all(senders.map((value) => hash('sender', value))),
  ]);
  return { nonce, links: linkHashes.sort(), senders: senderHashes.sort() };
}
