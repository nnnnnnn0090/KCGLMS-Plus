/** @vitest-environment jsdom */

import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIMING } from '../../contract/timing';
import { renderHook } from '../../test-support/render-hook';
import { syncToastDurationMs, useToast } from './useToast';

function stubReducedMotion(reduced: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduced, media: query }));
}

beforeEach(() => {
  vi.useFakeTimers();
  stubReducedMotion(false);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useToast', () => {
  it('shows, starts closing after the duration, and hides after the fallback', () => {
    const { result, unmount } = renderHook(useToast);
    act(() => result.current.show('saved', { placement: 'top' }));
    expect(result.current.toast).toEqual({
      message: 'saved',
      placement: 'top',
      visible: true,
      closing: false,
    });

    act(() => vi.advanceTimersByTime(TIMING.toastDefaultMs));
    expect(result.current.toast.closing).toBe(true);

    act(() => vi.advanceTimersByTime(TIMING.toastCloseFallbackMs));
    expect(result.current.toast.visible).toBe(false);
    unmount();
  });

  it('hides at once when motion is reduced', () => {
    stubReducedMotion(true);
    const { result, unmount } = renderHook(useToast);
    act(() => result.current.show('saved', { durationMs: 100 }));
    act(() => vi.advanceTimersByTime(100));
    expect(result.current.toast).toMatchObject({ visible: false, closing: false });
    unmount();
  });

  it('restarts the timer when shown again', () => {
    const { result, unmount } = renderHook(useToast);
    act(() => result.current.show('first', { durationMs: 100 }));
    act(() => vi.advanceTimersByTime(80));
    act(() => result.current.show('second', { durationMs: 100 }));
    act(() => vi.advanceTimersByTime(80));
    expect(result.current.toast).toMatchObject({ message: 'second', closing: false });
    unmount();
  });

  it('hides when the closing animation ends, ignoring other animations', () => {
    const { result, unmount } = renderHook(useToast);
    act(() => result.current.show('saved', { durationMs: 100 }));
    act(() => vi.advanceTimersByTime(100));
    const end = (animationName: string) =>
      act(() =>
        result.current.onAnimationEnd({ animationName } as React.AnimationEvent<HTMLDivElement>),
      );
    end('p-toast-in');
    expect(result.current.toast.visible).toBe(true);
    end('p-toast-out');
    expect(result.current.toast.visible).toBe(false);
    unmount();
  });
});

describe('syncToastDurationMs', () => {
  it('gives long messages more time', () => {
    expect(syncToastDurationMs('short')).toBeUndefined();
    expect(syncToastDurationMs('x'.repeat(49))).toBe(TIMING.toastSyncLongMs);
  });
});
