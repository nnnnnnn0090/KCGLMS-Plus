import { describe, expect, it, vi } from 'vitest';

import { SK } from '../../contract/storage-keys';
import type { storageClient } from '../../platform/storage/client';
import { withDemoStorageValues, withoutDemoKeyChanges } from './portal-demo';

function fakeClient(stored: Record<string, unknown>): typeof storageClient {
  return {
    get: vi.fn(async (keys: string | string[]) => {
      const out: Record<string, unknown> = {};
      for (const key of typeof keys === 'string' ? [keys] : keys) {
        if (key in stored) out[key] = stored[key];
      }
      return out;
    }),
    set: vi.fn(async () => undefined),
  } as unknown as typeof storageClient;
}

describe('デモデータの storage', () => {
  it('King LMS の値だけデモの値で返し、ほかは保存された値のまま', async () => {
    const client = fakeClient({ [SK.kingLmsMessages]: { items: [], capturedAt: 1 }, other: 'x' });
    const data = await withDemoStorageValues(client).get([SK.kingLmsMessages, 'other']);
    expect((data[SK.kingLmsMessages] as { items: unknown[] }).items.length).toBeGreaterThan(0);
    expect(data.other).toBe('x');
    const due = await withDemoStorageValues(client).get(SK.kingLmsAssignmentDue);
    expect((due[SK.kingLmsAssignmentDue] as { items: unknown[] }).items.length).toBeGreaterThan(0);
  });

  it('書き込みは本物の storage へそのまま渡す', async () => {
    const client = fakeClient({});
    await withDemoStorageValues(client).set({ a: 1 });
    expect(client.set).toHaveBeenCalledWith({ a: 1 });
  });

  it('デモの値を返すキーは、変更を知らせない', () => {
    const subscribe = vi.fn(() => () => undefined);
    const wrapped = withoutDemoKeyChanges(subscribe);
    wrapped(SK.kingLmsMessages, () => undefined);
    wrapped('other', () => undefined);
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(subscribe).toHaveBeenCalledWith('other', expect.any(Function));
  });
});
