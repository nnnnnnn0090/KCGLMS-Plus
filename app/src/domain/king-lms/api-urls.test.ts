import { describe, expect, it } from 'vitest';
import {
  isKingLmsCalendarItemsUrl,
  isKingLmsCalendarPage,
  isKingLmsMembershipsUrl,
  isKingLmsMessagesPage,
  KING_LMS_CALENDAR_ITEMS_PATH,
} from './api-urls';

const base = 'https://lms.example.com/ultra/stream';

describe('King LMS URL checks', () => {
  it('recognises the memberships API, relative or absolute', () => {
    expect(isKingLmsMembershipsUrl('/learn/api/v1/users/_1_1/memberships?x=1', base)).toBe(true);
    expect(isKingLmsMembershipsUrl('/learn/api/v1/users/_1_1/memberships/_2_1', base)).toBe(true);
    expect(isKingLmsMembershipsUrl('/learn/api/v1/users/_1_1/membershipsX', base)).toBe(false);
    expect(isKingLmsMembershipsUrl('http://[', base)).toBe(false);
  });

  it('recognises the calendar items API by its exact path', () => {
    expect(isKingLmsCalendarItemsUrl(`${KING_LMS_CALENDAR_ITEMS_PATH}?since=1`, base)).toBe(true);
    expect(isKingLmsCalendarItemsUrl(`${KING_LMS_CALENDAR_ITEMS_PATH}/1`, base)).toBe(false);
    expect(isKingLmsCalendarItemsUrl('http://[', base)).toBe(false);
  });

  it('recognises the calendar and messages pages', () => {
    expect(isKingLmsCalendarPage('/ultra/calendar')).toBe(true);
    expect(isKingLmsCalendarPage('/ultra/stream')).toBe(false);
    expect(isKingLmsMessagesPage('/ultra/messages')).toBe(true);
    expect(isKingLmsMessagesPage('/ultra/messages/')).toBe(true);
    expect(isKingLmsMessagesPage('/ultra/messages/_1_1')).toBe(false);
  });
});
