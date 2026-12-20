/**
 * 「デモデータを使う」のときに services が使う差し替え。呼ぶ側は `PORTAL_DEMO_DATA` で囲む。
 *
 * - storage: King LMS から取り込んで置くはずの値（課題・メッセージ）を、保存されている値の代わりに返す。
 *   画面はふだんと同じく storage を読むだけで、デモかどうかを知らない。本物の値は書き換えない
 * - 添付ファイル: ページの移動で受け取るので架空の API の答えにはできず、その場で作った文書を保存させる
 *
 * どの関数も、配布用ビルドでは中身ごと消えるよう `PORTAL_DEV_BUILD` を自分で確かめる
 * （呼ぶ側の `PORTAL_DEMO_DATA` は、ビルドでは別のモジュールの値として残ることがあるため）。
 */

import { PORTAL_DEV_BUILD } from '../../contract/distribution-build';
import { SK } from '../../contract/storage-keys';
import { demoAssignments, demoKingLmsMessages } from '../../domain/extension/portal-demo/king-lms';
import type { storageClient } from '../../platform/storage/client';
import type { subscribeStorageKey } from '../../platform/storage/repo';

type StorageClient = typeof storageClient;
type SubscribeStorageKey = typeof subscribeStorageKey;

function demoStorageValues(): Readonly<Record<string, unknown>> {
  return {
    [SK.kingLmsAssignmentDue]: demoAssignments(),
    [SK.kingLmsMessages]: demoKingLmsMessages(),
  };
}

/** 読むときだけ、デモの値で上書きする storage */
export function withDemoStorageValues(client: StorageClient): StorageClient {
  if (!PORTAL_DEV_BUILD) return client;
  const values = demoStorageValues();
  return {
    ...client,
    async get(keys) {
      const data = { ...(await client.get(keys)) };
      for (const key of typeof keys === 'string' ? [keys] : keys) {
        if (key in values) data[key] = values[key];
      }
      return data;
    },
  };
}

/** デモの値を返すキーは、本物の値が書き換わっても知らせない */
export function withoutDemoKeyChanges(subscribe: SubscribeStorageKey): SubscribeStorageKey {
  if (!PORTAL_DEV_BUILD) return subscribe;
  const keys = new Set(Object.keys(demoStorageValues()));
  return (key, listener) => (keys.has(key) ? () => undefined : subscribe(key, listener));
}

/** 架空の添付ファイルの代わりに、その場で作った文書を保存させる */
export function saveDemoAttachment(filename: string): void {
  if (!PORTAL_DEV_BUILD) return;
  const blob = new Blob([`KCGLMS+ デモ用の添付ファイル（${filename}）\n`], {
    type: 'text/plain',
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${filename}.txt`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
