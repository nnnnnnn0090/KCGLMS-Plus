import { describe, expect, it } from 'vitest';
import { parseStoredFlag } from './parsers';

describe('parseStoredFlag', () => {
  it('is on only when true is stored', () => {
    expect(parseStoredFlag(true)).toBe(true);
    expect(parseStoredFlag(false)).toBe(false);
    expect(parseStoredFlag(undefined)).toBe(false);
    expect(parseStoredFlag('true')).toBe(false);
    expect(parseStoredFlag(1)).toBe(false);
  });
});
