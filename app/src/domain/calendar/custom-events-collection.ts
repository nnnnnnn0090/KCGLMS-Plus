/**
 * 授業カレンダー「追加予定」の一覧を変える純粋な関数と、帯を閉じておくかの決まり。
 *
 * どれも元の一覧を変えずに新しい一覧を返す。保存は `services/calendar/custom-events-store.ts`、
 * 画面の状態は `ui/context/custom-cal-events.tsx` が持つ。
 */

import {
  CUSTOM_CAL_EVENTS_MAX,
  CUSTOM_CAL_EVENTS_SCHEMA_VERSION,
  createCustomCalEvent,
  updateCustomCalEvent,
  type CustomCalEvent,
  type CustomCalEventDraft,
  type StoredCustomCalEventCollection,
} from './custom-events';

/** 一覧を変えた結果と、作った・変えた予定 */
export interface CustomCalEventChange {
  /** 変えたあとの一覧 */
  collection: StoredCustomCalEventCollection;
  /** 作った・変えた予定 */
  event: CustomCalEvent;
}

/** 予定を末尾に足す。上限に達している・入力が正しくないときは null */
export function addCustomCalEvent(
  collection: StoredCustomCalEventCollection,
  input: CustomCalEventDraft,
): CustomCalEventChange | null {
  if (collection.events.length >= CUSTOM_CAL_EVENTS_MAX) return null;
  const created = createCustomCalEvent(input);
  if (!created) return null;
  return {
    collection: {
      schemaVersion: CUSTOM_CAL_EVENTS_SCHEMA_VERSION,
      events: [...collection.events, created],
    },
    event: created,
  };
}

/** 予定を書き換える。見つからない・入力が正しくないときは null */
export function replaceCustomCalEvent(
  collection: StoredCustomCalEventCollection,
  id: string,
  input: CustomCalEventDraft,
): CustomCalEventChange | null {
  const target = collection.events.find((event) => event.id === id);
  if (!target) return null;
  const updated = updateCustomCalEvent(target, input);
  if (!updated) return null;
  return {
    collection: {
      schemaVersion: CUSTOM_CAL_EVENTS_SCHEMA_VERSION,
      events: collection.events.map((event) => (event.id === id ? updated : event)),
    },
    event: updated,
  };
}

/** 予定を消す。見つからないときは null */
export function removeCustomCalEvent(
  collection: StoredCustomCalEventCollection,
  id: string,
): StoredCustomCalEventCollection | null {
  if (!collection.events.some((event) => event.id === id)) return null;
  return {
    schemaVersion: CUSTOM_CAL_EVENTS_SCHEMA_VERSION,
    events: collection.events.filter((event) => event.id !== id),
  };
}

/** 利用者が帯の開け閉めを選んだか（保存された値が真偽値か） */
export function isExplicitBandCollapsed(raw: unknown): raw is boolean {
  return raw === true || raw === false;
}

/**
 * 「追加予定」の帯を閉じておくか。
 * 利用者が選んでいればそれに従い、選んでいなければ、予定がないときだけ閉じる（予定があれば見せる）。
 */
export function customCalBandCollapsed(raw: unknown, eventCount: number): boolean {
  if (isExplicitBandCollapsed(raw)) return raw;
  return eventCount === 0;
}
