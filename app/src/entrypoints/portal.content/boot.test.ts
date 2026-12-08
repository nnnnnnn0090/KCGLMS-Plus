// @vitest-environment jsdom
/**
 * 起動処理の順番を確かめる。入室確認に使う警告文は <head> にあり、起動処理は <head> を空にするので、
 * 空にする前に控えておかないと「みんなの活動」のボタンが出なくなる（実際に起きた不具合）。
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DUMMY_GATE_PROOF, DUMMY_GATE_SCRIPT } from '../../services/community/student-key.fixture';

const render = vi.fn();

vi.mock('../../services/extension/runtime', () => ({
  startExtensionOperationalWatch: vi.fn(),
  isExtensionBlocked: () => false,
}));
vi.mock('../../domain/portal/router', () => ({ matchPortalRoute: () => ({ kind: 'home' }) }));
vi.mock('../../domain/portal/portal-location-url', () => ({ ensureCanonicalPortalUrl: vi.fn() }));
vi.mock('../../services/sync/settings-sync', () => ({
  ensurePortalExtensionBootstrapped: async () => {},
}));
vi.mock('../../services/king-lms/sync-hash', () => ({
  resolveKingLmsMountToastMessage: async () => '',
}));
vi.mock('../../platform/storage/repo', () => ({
  storageRepo: {
    getThemeChoice: async () => ({
      theme: 'default',
      customThemes: { schemaVersion: 1, themes: [] },
    }),
    getFont: async () => '',
  },
}));
vi.mock('../../services/appearance/theme', () => ({
  appendPortalOverlayShell: () => {
    const overlay = document.createElement('div');
    const scroller = document.createElement('div');
    overlay.appendChild(scroller);
    document.body.appendChild(overlay);
    return { overlay, scroller };
  },
  removePortalBackdrop: vi.fn(),
  retainPortalBackdropAfterFrames: vi.fn(),
  syncPortalTheme: vi.fn(),
}));
vi.mock('../../services/appearance/font', () => ({ syncPortalFont: vi.fn() }));
vi.mock('react-dom/client', () => ({ createRoot: () => ({ render }) }));
vi.mock('../../ui/app/PortalApp', () => ({ PortalApp: () => null }));

afterEach(() => {
  document.head.innerHTML = '';
  document.body.innerHTML = '';
  render.mockClear();
});

describe('bootPortalContent', () => {
  it('keeps the gate warning messages that live in <head> after emptying it', async () => {
    document.head.innerHTML = `<title>portal</title><script>${DUMMY_GATE_SCRIPT}</script>`;
    // <body> にも browsermesg はあるが、文字列ではないので鍵の元にはならない
    document.body.innerHTML = `<script>var browsermesg = checkBrowser();</script>`;

    const { bootPortalContent } = await import('./boot');
    await bootPortalContent();

    expect(render).toHaveBeenCalledOnce();
    expect(document.head.querySelectorAll('script')).toHaveLength(0);
    const { readPortalStudentKeyProof } = await import('../../services/community/student-key');
    await expect(readPortalStudentKeyProof()).resolves.toBe(DUMMY_GATE_PROOF);
  });
});
