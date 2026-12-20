import { describe, expect, it } from 'vitest';
import { portalDateDisplay } from './date-display';

describe('portalDateDisplay', () => {
  it('writes the date part with slashes and keeps the time', () => {
    expect(portalDateDisplay('2026-12-21')).toBe('2026/12/21');
    expect(portalDateDisplay('2026-12-18 11:00')).toBe('2026/12/18 11:00');
  });

  it('leaves other values as they are', () => {
    expect(portalDateDisplay('2026/12/21')).toBe('2026/12/21');
    expect(portalDateDisplay('【期限：終了】')).toBe('【期限：終了】');
    expect(portalDateDisplay(null)).toBe('');
  });
});
