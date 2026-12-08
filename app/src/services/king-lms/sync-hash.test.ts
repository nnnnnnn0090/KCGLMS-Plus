/** @vitest-environment jsdom */

import { beforeEach, describe, expect, it } from 'vitest';
import { SK } from '../../contract/storage-keys';
import { SYNC_HASH } from '../../contract/sync';
import { messagesForLanguage } from '../../domain/i18n/messages';
import { installChromeStorageMock } from '../../test-support/chrome-storage-mock';
import { resolveKingLmsMountToastMessage } from './sync-hash';

const t = messagesForLanguage('ja').sync;
let stored: Record<string, unknown>;

beforeEach(() => {
  stored = { [SK.language]: 'ja' };
  installChromeStorageMock(stored);
  location.hash = '';
});

describe('resolveKingLmsMountToastMessage', () => {
  it('turns the return hash into a message and clears the hash', async () => {
    location.hash = `#${SYNC_HASH.messagesDone}`;
    await expect(resolveKingLmsMountToastMessage()).resolves.toBe(t.messagesDone);
    expect(location.hash).toBe('');
  });

  it('says nothing for an unknown hash and leaves it alone', async () => {
    location.hash = '#something-else';
    await expect(resolveKingLmsMountToastMessage()).resolves.toBe('');
    expect(location.hash).toBe('#something-else');
  });

  it('uses the short "saved" message once after a quiet course sync', async () => {
    stored[SK.kingLmsCourseSyncToastQuiet] = true;
    location.hash = `#${SYNC_HASH.courseDone}`;
    await expect(resolveKingLmsMountToastMessage()).resolves.toBe(t.courseSaved);
    expect(stored[SK.kingLmsCourseSyncToastQuiet]).toBe(false);
  });
});
