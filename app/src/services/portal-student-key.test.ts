/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { extractPortalStudentGateMaterial } from '../contract/portal-student-key';
import { PORTAL_DOM } from '../contract/dom';
import { readPortalStudentKeyProof } from './portal-student-key';
import { DUMMY_GATE_PROOF, DUMMY_GATE_SCRIPT } from './portal-student-key.fixture';

function setHostScripts(html: string): void {
  document.body.innerHTML = html;
}

afterEach(() => {
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});

describe('portal-student-key', () => {
  it('extracts the warning messages in order and joins them', () => {
    expect(extractPortalStudentGateMaterial([DUMMY_GATE_SCRIPT])).toBe(
      'ダミーの警告文その1。PCを使ってください。\nダミーの警告文その2。',
    );
  });

  it('hashes the extracted messages into the pv proof', async () => {
    setHostScripts(`<script>${DUMMY_GATE_SCRIPT}</script>`);
    await expect(readPortalStudentKeyProof()).resolves.toBe(DUMMY_GATE_PROOF);
  });

  it('returns null on pages without the warning messages', async () => {
    setHostScripts(`<script>var browsermesg = '';</script><script>var x = 1;</script>`);
    await expect(readPortalStudentKeyProof()).resolves.toBeNull();
  });

  it('keeps the messages captured before the boot empties <head>', async () => {
    // 控えた値はモジュールに残るので、ほかのテストに漏れないよう読み込み直したものを使う
    vi.resetModules();
    const fresh = await import('./portal-student-key');
    document.head.innerHTML = `<script>${DUMMY_GATE_SCRIPT}</script>`;
    setHostScripts(`<script>var browsermesg = checkBrowser();</script>`);
    fresh.capturePortalStudentGateMaterial();
    document.head.replaceChildren();
    await expect(fresh.readPortalStudentKeyProof()).resolves.toBe(DUMMY_GATE_PROOF);
  });

  it('ignores scripts inside the extension overlay', async () => {
    setHostScripts(
      `<div id="${PORTAL_DOM.overlayRoot}"><script>${DUMMY_GATE_SCRIPT}</script></div>`,
    );
    await expect(readPortalStudentKeyProof()).resolves.toBeNull();
  });
});
