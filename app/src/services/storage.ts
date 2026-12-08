/**
 * UI から storage を使うときの入口。ui は platform を直接参照しない決まりなので、
 * platform/storage の公開部分だけをここから渡す。
 */

export { storageClient as default } from '../platform/storage/client';
export { subscribeStorageKey } from '../platform/storage/repo';
