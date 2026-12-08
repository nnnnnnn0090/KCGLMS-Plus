/**
 * 授業カレンダー「追加予定」の保存と読み出し。
 *
 * 予定の一覧と帯の開け閉めは、どちらもマイリンクで端末間同期するキー。ほかのタブや同期で
 * 変わったときは {@link subscribeCustomCalEvents} で受け取る。
 */

import { SK } from '../../contract/storage-keys';
import {
  parseCustomCalEventCollection,
  type StoredCustomCalEventCollection,
} from '../../domain/calendar/custom-events';
import { storageClient } from '../../platform/storage/client';

/** 保存されている追加予定と、帯の開け閉め（未設定なら undefined） */
export interface StoredCustomCalEventsState {
  /** 追加予定の一覧 */
  collection: StoredCustomCalEventCollection;
  /** 帯の開け閉めの保存値（読み方は `customCalBandCollapsed`） */
  collapsedRaw: unknown;
}

/** 保存されている追加予定と帯の開け閉めを読む */
export async function readCustomCalEvents(): Promise<StoredCustomCalEventsState> {
  const data = await storageClient.get([SK.customCalEvents, SK.customCalBandCollapsed]);
  return {
    collection: parseCustomCalEventCollection(data[SK.customCalEvents]),
    collapsedRaw: data[SK.customCalBandCollapsed],
  };
}

/** 追加予定の一覧を保存する（待たない） */
export function saveCustomCalEvents(collection: StoredCustomCalEventCollection): void {
  void storageClient.set({ [SK.customCalEvents]: collection });
}

/** 帯の開け閉めを保存する（待たない） */
export function saveCustomCalBandCollapsed(collapsed: boolean): void {
  void storageClient.set({ [SK.customCalBandCollapsed]: collapsed });
}

/** {@link subscribeCustomCalEvents} に渡す受け取り口 */
export interface CustomCalEventsListener {
  /** 追加予定の一覧が変わった */
  onEvents: (collection: StoredCustomCalEventCollection) => void;
  /** 帯の開け閉めの保存値が変わった */
  onBandCollapsed: (raw: unknown) => void;
}

/**
 * ほかのタブや同期で変わった追加予定・帯の開け閉めを受け取る。
 *
 * @returns 受け取りをやめる関数
 */
export function subscribeCustomCalEvents(listener: CustomCalEventsListener): () => void {
  return storageClient.onChanged((changes) => {
    if (changes[SK.customCalEvents]) {
      listener.onEvents(parseCustomCalEventCollection(changes[SK.customCalEvents].newValue));
    }
    if (changes[SK.customCalBandCollapsed]) {
      listener.onBandCollapsed(changes[SK.customCalBandCollapsed].newValue);
    }
  });
}
