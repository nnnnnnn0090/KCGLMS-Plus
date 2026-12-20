/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEV_FLAGS, readDevFlag, syncDevFlag } from './dev-modes';

afterEach(() => {
  localStorage.clear();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('開発用の切り替え', () => {
  it('写しが無ければオフ', () => {
    expect(readDevFlag(DEV_FLAGS.portalDemoData)).toBe(false);
  });

  it('storage の値に写しを合わせ、変わったときだけ true を返す', () => {
    expect(syncDevFlag(DEV_FLAGS.portalDemoData, true)).toBe(true);
    expect(readDevFlag(DEV_FLAGS.portalDemoData)).toBe(true);
    expect(syncDevFlag(DEV_FLAGS.portalDemoData, true)).toBe(false);
    expect(syncDevFlag(DEV_FLAGS.portalDemoData, false)).toBe(true);
    expect(readDevFlag(DEV_FLAGS.portalDemoData)).toBe(false);
  });

  it('切り替えはそれぞれ別に覚える', () => {
    syncDevFlag(DEV_FLAGS.ignoreMasterSwitch, true);
    expect(readDevFlag(DEV_FLAGS.ignoreMasterSwitch)).toBe(true);
    expect(readDevFlag(DEV_FLAGS.portalDemoData)).toBe(false);
  });

  it('デモデータのモードは、読み込んだときの写しで決まる', async () => {
    localStorage.setItem(DEV_FLAGS.portalDemoData.localKey, '1');
    vi.resetModules();
    expect((await import('./dev-modes')).PORTAL_DEMO_DATA).toBe(true);
  });

  it('配布用ビルドでは写しがあってもオフで、書き換えもしない', async () => {
    localStorage.setItem(DEV_FLAGS.portalDemoData.localKey, '1');
    vi.stubEnv('VITE_PORTAL_DISTRIBUTION_BUILD', '1');
    vi.resetModules();
    const dist = await import('./dev-modes');
    expect(dist.PORTAL_DEMO_DATA).toBe(false);
    expect(dist.readDevFlag(dist.DEV_FLAGS.portalDemoData)).toBe(false);
    expect(dist.syncDevFlag(dist.DEV_FLAGS.portalDemoData, false)).toBe(false);
    expect(localStorage.getItem(DEV_FLAGS.portalDemoData.localKey)).toBe('1');
  });
});
