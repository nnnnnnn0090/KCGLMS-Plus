import { describe, expect, it } from 'vitest';
import { KING_LMS_ASSIGNMENT_SYNC_URL, KING_LMS_MESSAGES_SYNC_URL } from '../../contract/sync';
import {
  activeKingLmsAutoSyncStep,
  isKingLmsAutoSyncRunStale,
  KING_LMS_AUTO_SYNC_MIN_INTERVAL_MS,
  kingLmsAutoSyncStepUrl,
  kingLmsAutoSyncTimeoutMs,
  parseKingLmsAutoSyncRun,
  parseKingLmsAutoSyncTimes,
  planKingLmsAutoSync,
  storedCapturedAt,
  type KingLmsAutoSyncRun,
} from './auto-sync';

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const both = { assignments: true, messages: true };

describe('planKingLmsAutoSync', () => {
  it('does nothing while both switches are off', () => {
    expect(
      planKingLmsAutoSync({
        nowMs: NOW,
        enabled: { assignments: false, messages: false },
        capturedAt: {},
        attemptedAt: {},
      }),
    ).toEqual([]);
  });

  it('imports assignments first, then messages', () => {
    expect(
      planKingLmsAutoSync({ nowMs: NOW, enabled: both, capturedAt: {}, attemptedAt: {} }),
    ).toEqual(['assignments', 'messages']);
  });

  it('only imports what is switched on', () => {
    expect(
      planKingLmsAutoSync({
        nowMs: NOW,
        enabled: { assignments: false, messages: true },
        capturedAt: {},
        attemptedAt: {},
      }),
    ).toEqual(['messages']);
  });

  it('skips data imported less than 15 minutes ago', () => {
    expect(
      planKingLmsAutoSync({
        nowMs: NOW,
        enabled: both,
        capturedAt: { assignments: NOW - 14 * MIN, messages: NOW - 15 * MIN },
        attemptedAt: {},
      }),
    ).toEqual(['messages']);
  });

  it('does not retry within 15 minutes of the last automatic try, even if it failed', () => {
    expect(
      planKingLmsAutoSync({
        nowMs: NOW,
        enabled: both,
        capturedAt: { assignments: NOW - 60 * MIN },
        attemptedAt: { assignments: NOW - 5 * MIN, messages: NOW - 20 * MIN },
      }),
    ).toEqual(['messages']);
  });

  it('treats a time in the future (clock moved back) as not recent', () => {
    expect(
      planKingLmsAutoSync({
        nowMs: NOW,
        enabled: both,
        capturedAt: { assignments: NOW + 5 * MIN },
        attemptedAt: { messages: NOW + KING_LMS_AUTO_SYNC_MIN_INTERVAL_MS },
      }),
    ).toEqual(['assignments', 'messages']);
  });
});

describe('stored values', () => {
  it('reads when saved data was captured', () => {
    expect(storedCapturedAt({ items: [], capturedAt: 123 })).toBe(123);
    expect(storedCapturedAt({ items: [] })).toBeUndefined();
    expect(storedCapturedAt(null)).toBeUndefined();
    expect(storedCapturedAt({ capturedAt: Number.NaN })).toBeUndefined();
  });

  it('reads the last automatic tries and drops anything else', () => {
    expect(parseKingLmsAutoSyncTimes({ assignments: 1, messages: '2', other: 3 })).toEqual({
      assignments: 1,
    });
    expect(parseKingLmsAutoSyncTimes([1, 2])).toEqual({});
  });

  it('opens the sign-in link that leads to each page', () => {
    expect(kingLmsAutoSyncStepUrl('assignments')).toBe(KING_LMS_ASSIGNMENT_SYNC_URL);
    expect(kingLmsAutoSyncStepUrl('messages')).toBe(KING_LMS_MESSAGES_SYNC_URL);
  });
});

describe('run record', () => {
  const run: KingLmsAutoSyncRun = {
    runId: 'r1',
    tabId: 12,
    steps: ['assignments', 'messages'],
    index: 1,
    startedAt: NOW,
  };

  it('parses a valid record', () => {
    expect(parseKingLmsAutoSyncRun(run)).toEqual(run);
  });

  it('rejects broken records', () => {
    expect(parseKingLmsAutoSyncRun(null)).toBeNull();
    expect(parseKingLmsAutoSyncRun({ ...run, runId: '' })).toBeNull();
    expect(parseKingLmsAutoSyncRun({ ...run, steps: [] })).toBeNull();
    expect(parseKingLmsAutoSyncRun({ ...run, steps: ['grades'] })).toBeNull();
    expect(parseKingLmsAutoSyncRun({ ...run, index: 2 })).toBeNull();
    expect(parseKingLmsAutoSyncRun({ ...run, index: 0.5 })).toBeNull();
    expect(parseKingLmsAutoSyncRun({ ...run, tabId: '12' })).toBeNull();
  });

  it('gives each step the same time limit as a manual import, plus a margin', () => {
    expect(kingLmsAutoSyncTimeoutMs(2)).toBe(2 * 120_000 + 30_000);
    expect(kingLmsAutoSyncTimeoutMs(0)).toBe(120_000 + 30_000);
  });

  it('tells the step in progress until the record goes stale', () => {
    expect(activeKingLmsAutoSyncStep(run, NOW + MIN)).toBe('messages');
    expect(activeKingLmsAutoSyncStep(run, NOW - 30_000)).toBe('messages');
    expect(activeKingLmsAutoSyncStep(run, NOW + kingLmsAutoSyncTimeoutMs(2) + 1)).toBeNull();
    expect(activeKingLmsAutoSyncStep(null, NOW)).toBeNull();
    expect(isKingLmsAutoSyncRunStale(run, NOW - 2 * MIN)).toBe(true);
  });
});
