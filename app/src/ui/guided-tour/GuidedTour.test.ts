/** @vitest-environment jsdom */

import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGE, SK } from '../../contract/storage-keys';
import { jaMessages } from '../../domain/i18n/locales/ja';
import { DEFAULT_SETTINGS } from '../../domain/settings/settings';
import { DOCK_EXIT_MS, FINISH_FADE_MS, FINISH_WAIT_MS, STEPS } from './constants';
import { GuidedTour } from './GuidedTour';

vi.mock('../i18n', () => ({ useI18n: () => ({ language: 'ja', t: jaMessages }) }));
vi.mock('../context/settings', () => ({ useSettings: () => ({ settings: DEFAULT_SETTINGS }) }));
vi.mock('../context/portalDom', () => ({ usePortalDom: () => ({ overlayRoot: document.body }) }));
vi.mock('../../services/storage', () => ({
  default: { get: async () => ({ [SK.portalLanguagePickerDone]: true }), set: vi.fn() },
}));
vi.mock('../../services/sync/settings-sync', () => ({
  detectPortalSyncData: async () => false,
  getPortalMyLinksSyncEnabled: async () => false,
}));
vi.mock('../../services/appearance/font', () => ({ loadUiFontPreviews: vi.fn() }));

describe('GuidedTour completion', () => {
  let root: Root;
  const motion = { matches: false };
  const draw = vi.fn();
  const click = (selector: string) =>
    act(() => document.querySelector<HTMLButtonElement>(selector)!.click());
  const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
  const confetti = () => document.querySelector('.p-tour-confetti');

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', () => motion);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    motion.matches = false;
    draw.mockClear();
    const context: Partial<CanvasRenderingContext2D> = {
      scale() {},
      clearRect() {},
      save() {},
      translate() {},
      rotate() {},
      fillRect: draw,
      restore() {},
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as CanvasRenderingContext2D,
    );
    document.body.scrollTo = vi.fn();
    const container = document.createElement('div');
    document.body.replaceChildren(container);
    root = createRoot(container);
    await act(async () => {
      root.render(createElement(GuidedTour, { route: { page: PAGE.HOME }, settingsReady: true }));
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  async function startPortal() {
    for (const _step of STEPS) {
      click('.p-tour-primary');
      await act(async () => vi.advanceTimersByTimeAsync(DOCK_EXIT_MS));
    }
    click('.p-tour-done-start');
  }

  it('launches confetti only after the final card disappears, then removes it', async () => {
    await startPortal();
    advance(FINISH_WAIT_MS + FINISH_FADE_MS - 1);
    expect(document.querySelector('.p-tour-root.is-finishing')).not.toBeNull();
    expect(confetti()).toBeNull();
    advance(1);
    expect(document.querySelector('.p-tour-root')).toBeNull();
    expect(confetti()?.getAttribute('aria-hidden')).toBe('true');
    advance(300);
    expect(draw).toHaveBeenCalled();
    advance(3000);
    expect(confetti()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('skips the effect when motion is reduced', async () => {
    motion.matches = true;
    await startPortal();
    advance(FINISH_WAIT_MS);
    expect(document.querySelector('.p-tour-root')).toBeNull();
    expect(confetti()).toBeNull();
    expect(draw).not.toHaveBeenCalled();
  });

  it('does not celebrate a skipped tour', () => {
    click('.p-tour-skip');
    advance(FINISH_WAIT_MS + FINISH_FADE_MS);
    expect(confetti()).toBeNull();
    expect(draw).not.toHaveBeenCalled();
  });

  it('cancels the pending effect when Escape dismisses the fading card', async () => {
    await startPortal();
    advance(FINISH_WAIT_MS);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    advance(FINISH_FADE_MS);
    expect(document.querySelector('.p-tour-root')).toBeNull();
    expect(confetti()).toBeNull();
    expect(draw).not.toHaveBeenCalled();
  });
});
