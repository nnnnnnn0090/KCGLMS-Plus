/**
 * 授業カレンダー「追加予定」の React コンテキスト。
 *
 * 予定の一覧と「追加予定」帯の開け閉めを画面に渡す。一覧の作り替えは
 * `domain/calendar/custom-events-collection.ts`、保存とほかのタブ・同期からの変更の受け取りは
 * `services/calendar/custom-events-store.ts` が受け持つ。読み込みが終わるまで中身を描かない。
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  EMPTY_CUSTOM_CAL_EVENTS,
  parseCustomCalEventCollection,
  type CustomCalEvent,
  type CustomCalEventDraft,
  type StoredCustomCalEventCollection,
} from '../../domain/calendar/custom-events';
import {
  addCustomCalEvent,
  customCalBandCollapsed,
  isExplicitBandCollapsed,
  removeCustomCalEvent,
  replaceCustomCalEvent,
} from '../../domain/calendar/custom-events-collection';
import {
  readCustomCalEvents,
  saveCustomCalBandCollapsed,
  saveCustomCalEvents,
  subscribeCustomCalEvents,
} from '../../services/calendar/custom-events-store';
import { useSettings } from './settings';

/** 追加予定の入力（編集画面の値） */
export type CustomCalEventInput = CustomCalEventDraft;

/** {@link useCustomCalEvents} が返す値 */
interface CustomCalEventsContextValue {
  /** 追加予定の一覧 */
  events: CustomCalEvent[];
  /** 「追加予定」帯を閉じているか。利用者が選んでいなければ、予定がないときだけ閉じる */
  bandCollapsed: boolean;
  /** 帯を開け閉めする（利用者の選択として保存する） */
  setBandCollapsed: (collapsed: boolean) => void;
  /** 予定を足す。上限・入力の誤りで足せないときは null */
  addEvent: (input: CustomCalEventInput) => CustomCalEvent | null;
  /** 予定を書き換える。見つからない・入力の誤りのときは null */
  updateEvent: (id: string, input: CustomCalEventInput) => CustomCalEvent | null;
  /** 予定を消す */
  deleteEvent: (id: string) => void;
  /** 読み込んだ一覧で丸ごと差し替える（バックアップからの復元など） */
  replaceEvents: (collection: StoredCustomCalEventCollection) => void;
}

const CustomCalEventsContext = createContext<CustomCalEventsContextValue | null>(null);

/** 追加予定の一覧と帯の開け閉めを持ち、子に渡す */
export function CustomCalEventsProvider({ children }: { children: ReactNode }) {
  const { settingsReady } = useSettings();
  const [ready, setReady] = useState(false);
  const [collection, setCollection] =
    useState<StoredCustomCalEventCollection>(EMPTY_CUSTOM_CAL_EVENTS);
  const [bandCollapsed, setBandCollapsedState] = useState(true);
  // コールバックから最新の値を読むための控え（state の更新を待たずに続けて操作できるように）
  const collectionRef = useRef(collection);
  const bandCollapsedRef = useRef(bandCollapsed);
  const collapsedExplicitRef = useRef(false);

  const applyCollection = useCallback((next: StoredCustomCalEventCollection) => {
    collectionRef.current = next;
    setCollection(next);
  }, []);

  const applyCollapsed = useCallback((collapsed: boolean, explicit: boolean) => {
    bandCollapsedRef.current = collapsed;
    collapsedExplicitRef.current = explicit;
    setBandCollapsedState(collapsed);
  }, []);

  const persistCollection = useCallback(
    (next: StoredCustomCalEventCollection) => {
      applyCollection(next);
      saveCustomCalEvents(next);
    },
    [applyCollection],
  );

  /** 予定ができたので帯を開く（利用者の選択として保存する） */
  const openBandForEvents = useCallback(() => {
    applyCollapsed(false, true);
    saveCustomCalBandCollapsed(false);
  }, [applyCollapsed]);

  useEffect(() => {
    if (!settingsReady) return;
    let cancelled = false;
    // 読み込みの途中で届いた変更のほうが新しいので、読み込んだ値で上書きしない
    let eventsChangedDuringLoad = false;
    let collapsedChangedDuringLoad = false;

    const unsubscribe = subscribeCustomCalEvents({
      onEvents: (next) => {
        eventsChangedDuringLoad = true;
        applyCollection(next);
        if (!collapsedExplicitRef.current) {
          applyCollapsed(customCalBandCollapsed(undefined, next.events.length), false);
        }
      },
      onBandCollapsed: (raw) => {
        collapsedChangedDuringLoad = true;
        const explicit = isExplicitBandCollapsed(raw);
        applyCollapsed(explicit ? raw : bandCollapsedRef.current, explicit);
      },
    });

    void readCustomCalEvents().then(({ collection: next, collapsedRaw }) => {
      if (cancelled) return;
      if (!eventsChangedDuringLoad) applyCollection(next);
      if (!collapsedChangedDuringLoad) {
        const eventCount = eventsChangedDuringLoad
          ? collectionRef.current.events.length
          : next.events.length;
        applyCollapsed(
          customCalBandCollapsed(collapsedRaw, eventCount),
          isExplicitBandCollapsed(collapsedRaw),
        );
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [settingsReady, applyCollapsed, applyCollection]);

  const setBandCollapsed = useCallback(
    (collapsed: boolean) => {
      applyCollapsed(collapsed, true);
      saveCustomCalBandCollapsed(collapsed);
    },
    [applyCollapsed],
  );

  const addEvent = useCallback(
    (input: CustomCalEventInput) => {
      const previous = collectionRef.current;
      const change = addCustomCalEvent(previous, input);
      if (!change) return null;
      persistCollection(change.collection);
      if (previous.events.length === 0) openBandForEvents();
      return change.event;
    },
    [openBandForEvents, persistCollection],
  );

  const updateEvent = useCallback(
    (id: string, input: CustomCalEventInput) => {
      const change = replaceCustomCalEvent(collectionRef.current, id, input);
      if (!change) return null;
      persistCollection(change.collection);
      return change.event;
    },
    [persistCollection],
  );

  const deleteEvent = useCallback(
    (id: string) => {
      const next = removeCustomCalEvent(collectionRef.current, id);
      if (next) persistCollection(next);
    },
    [persistCollection],
  );

  const replaceEvents = useCallback(
    (nextRaw: StoredCustomCalEventCollection) => {
      const next = parseCustomCalEventCollection(nextRaw);
      persistCollection(next);
      if (next.events.length > 0) openBandForEvents();
    },
    [openBandForEvents, persistCollection],
  );

  const value = useMemo(
    () => ({
      events: collection.events,
      bandCollapsed,
      setBandCollapsed,
      addEvent,
      updateEvent,
      deleteEvent,
      replaceEvents,
    }),
    [
      collection.events,
      bandCollapsed,
      setBandCollapsed,
      addEvent,
      updateEvent,
      deleteEvent,
      replaceEvents,
    ],
  );

  return (
    <CustomCalEventsContext.Provider value={value}>
      {ready ? children : null}
    </CustomCalEventsContext.Provider>
  );
}

/** 追加予定の一覧と操作。{@link CustomCalEventsProvider} の中で使う */
export function useCustomCalEvents(): CustomCalEventsContextValue {
  const ctx = useContext(CustomCalEventsContext);
  if (!ctx) throw new Error('useCustomCalEvents は CustomCalEventsProvider の中で使ってください');
  return ctx;
}
