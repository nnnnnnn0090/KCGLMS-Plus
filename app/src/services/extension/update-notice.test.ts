import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SK } from '../../contract/storage-keys';
import { messagesForLanguage } from '../../domain/i18n/messages';

let stored: Record<string, unknown> = {};
let version = '8.3.0';
const notifyInstall = vi.fn(async (_version: string) => {});
const notifyUpdate = vi.fn(async (_from: string, _to: string) => {});

vi.mock('./version', () => ({ readExtensionVersion: () => version }));
vi.mock('./notify-update', () => ({
  notifyExtensionInstallToWeb: (v: string) => notifyInstall(v),
  notifyExtensionUpdateToWeb: (from: string, to: string) => notifyUpdate(from, to),
}));
vi.mock('../storage', () => ({
  default: {
    get: vi.fn(async (keys: string[]) => Object.fromEntries(keys.map((k) => [k, stored[k]]))),
    set: vi.fn(async (values: Record<string, unknown>) => {
      stored = { ...stored, ...values };
    }),
  },
}));

const { consumeExtensionUpdateToastMessage } = await import('./update-notice');

beforeEach(() => {
  stored = {};
  version = '8.3.0';
  notifyInstall.mockClear();
  notifyUpdate.mockClear();
});

describe('consumeExtensionUpdateToastMessage', () => {
  it('only records the version on the first run', async () => {
    await expect(consumeExtensionUpdateToastMessage('ja')).resolves.toBe('');
    expect(stored[SK.extensionVersionSeen]).toBe('8.3.0');
    expect(notifyInstall).toHaveBeenCalledWith('8.3.0');
  });

  it('announces an update once', async () => {
    stored[SK.extensionVersionSeen] = '8.2.1';
    await expect(consumeExtensionUpdateToastMessage('ja')).resolves.toBe(
      messagesForLanguage('ja').sync.updated('8.3.0'),
    );
    expect(notifyUpdate).toHaveBeenCalledWith('8.2.1', '8.3.0');
    await expect(consumeExtensionUpdateToastMessage('ja')).resolves.toBe('');
  });

  it('stays quiet after a downgrade but remembers the version', async () => {
    stored[SK.extensionVersionSeen] = '9.0.0';
    await expect(consumeExtensionUpdateToastMessage('ja')).resolves.toBe('');
    expect(stored[SK.extensionVersionSeen]).toBe('8.3.0');
    expect(notifyUpdate).not.toHaveBeenCalled();
  });

  it('shares one run between calls made at the same time', async () => {
    stored[SK.extensionVersionSeen] = '8.2.1';
    const [a, b] = await Promise.all([
      consumeExtensionUpdateToastMessage('ja'),
      consumeExtensionUpdateToastMessage('ja'),
    ]);
    expect(a).toBe(b);
    expect(notifyUpdate).toHaveBeenCalledTimes(1);
  });
});
