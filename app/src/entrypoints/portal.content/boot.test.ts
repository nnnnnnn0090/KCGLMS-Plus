// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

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
  it('preserves the title and removes host scripts before rendering', async () => {
    document.head.innerHTML = '<title>portal</title><script>void 0</script>';

    const { bootPortalContent } = await import('./boot');
    await bootPortalContent();

    expect(render).toHaveBeenCalledOnce();
    expect(document.head.querySelectorAll('script')).toHaveLength(0);
    expect(document.title).toBe('portal');
  });
});
