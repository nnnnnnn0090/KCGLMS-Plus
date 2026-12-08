/**
 * UI から storage を使うときの入口。ui は platform を直接参照しない決まりなので、
 * platform/storage の公開部分だけをここから渡す。
 */

export { default } from '../platform/storage/client';
export { storageClient } from '../platform/storage/client';
export { storageRepo, subscribeStorageKey } from '../platform/storage/repo';
