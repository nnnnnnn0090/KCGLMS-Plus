import { describe, expect, it } from 'vitest';
import {
  CUSTOM_CAL_EVENTS_MAX,
  EMPTY_CUSTOM_CAL_EVENTS,
  type CustomCalEventDraft,
  type StoredCustomCalEventCollection,
} from './custom-events';
import {
  addCustomCalEvent,
  customCalBandCollapsed,
  removeCustomCalEvent,
  replaceCustomCalEvent,
} from './custom-events-collection';

const draft = (title: string): CustomCalEventDraft => ({
  kind: 'recurring',
  title,
  weekday: 1,
  timeStart: '09:00',
  timeEnd: '10:30',
});

describe('addCustomCalEvent', () => {
  it('appends a new event without changing the original list', () => {
    const change = addCustomCalEvent(EMPTY_CUSTOM_CAL_EVENTS, draft('ゼミ'));
    expect(change?.collection.events).toHaveLength(1);
    expect(change?.event.title).toBe('ゼミ');
    expect(EMPTY_CUSTOM_CAL_EVENTS.events).toHaveLength(0);
  });

  it('refuses past the limit', () => {
    let collection: StoredCustomCalEventCollection = EMPTY_CUSTOM_CAL_EVENTS;
    for (let i = 0; i < CUSTOM_CAL_EVENTS_MAX; i++) {
      collection = addCustomCalEvent(collection, draft(`予定${i}`))!.collection;
    }
    expect(addCustomCalEvent(collection, draft('多すぎ'))).toBeNull();
  });
});

describe('replaceCustomCalEvent / removeCustomCalEvent', () => {
  const first = addCustomCalEvent(EMPTY_CUSTOM_CAL_EVENTS, draft('A'))!;

  it('rewrites the matching event only', () => {
    const change = replaceCustomCalEvent(first.collection, first.event.id, draft('B'));
    expect(change?.collection.events.map((e) => e.title)).toEqual(['B']);
    expect(replaceCustomCalEvent(first.collection, 'missing', draft('B'))).toBeNull();
  });

  it('removes the matching event and reports a miss as null', () => {
    expect(removeCustomCalEvent(first.collection, first.event.id)?.events).toEqual([]);
    expect(removeCustomCalEvent(first.collection, 'missing')).toBeNull();
  });
});

describe('customCalBandCollapsed', () => {
  it('follows the user choice, otherwise closes only when empty', () => {
    expect(customCalBandCollapsed(true, 3)).toBe(true);
    expect(customCalBandCollapsed(false, 0)).toBe(false);
    expect(customCalBandCollapsed(undefined, 0)).toBe(true);
    expect(customCalBandCollapsed('x', 2)).toBe(false);
  });
});
