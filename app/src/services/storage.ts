/**
 * UI から storage を使うときの入口。ui は platform を直接参照しない決まりなので、
 * platform/storage の公開部分だけをここから渡す。
 * 「デモデータを使う」のときは、King LMS から取り込んだ値の代わりに架空の値を返す（`extension/portal-demo`）。
 */

import { storageClient } from '../platform/storage/client';
import { subscribeStorageKey as subscribePlatformKey } from '../platform/storage/repo';
import { withDemoStorageValues, withoutDemoKeyChanges } from './extension/portal-demo';
import { PORTAL_DEMO_DATA } from './extension/dev-modes';

const storage = PORTAL_DEMO_DATA ? withDemoStorageValues(storageClient) : storageClient;
export default storage;

export const subscribeStorageKey = PORTAL_DEMO_DATA
  ? withoutDemoKeyChanges(subscribePlatformKey)
  : subscribePlatformKey;
