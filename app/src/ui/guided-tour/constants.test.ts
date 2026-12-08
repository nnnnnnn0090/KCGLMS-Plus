import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../domain/settings/settings';
import { DEFAULT_THEME, THEMES } from '../../domain/themes/definitions';
import {
  EXISTING_SYNC_STEP_ID,
  tourProgressWidth,
  RECOMMENDED_THEME_KEYS,
  STEPS,
  tourSteps,
} from './constants';

describe('first-run tutorial', () => {
  it('asks about sync after the other first-run settings', () => {
    const ids = STEPS.map((step) => step.id);
    expect(ids).toEqual(['welcome', 'theme', 'font', 'week-start', 'character', 'sync']);
  });

  it('asks about sync right after the welcome only when existing settings are on the portal', () => {
    expect(tourSteps(false)).toBe(STEPS);
    expect(tourSteps(true).map((step) => step.id)).toEqual([
      'welcome',
      EXISTING_SYNC_STEP_ID,
      'theme',
      'font',
      'week-start',
      'character',
    ]);
    expect(tourSteps(true)).toHaveLength(STEPS.length);
  });

  it('fills the progress bar in proportion to the step', () => {
    expect(tourProgressWidth(1, 6)).toBe('16.6667%');
    expect(tourProgressWidth(3, 6)).toBe('50%');
    expect(tourProgressWidth(6, 6)).toBe('100%');
    expect(tourProgressWidth(2, 5)).toBe('40%');
    expect(tourProgressWidth(1, 7)).toBe('14.2857%');
  });

  it('shows a full bar for out-of-range steps', () => {
    expect(tourProgressWidth(8, 7)).toBe('100%');
    expect(tourProgressWidth(1, 0)).toBe('100%');
  });

  it('defaults to the powder theme and recommends it first', () => {
    expect(DEFAULT_THEME).toBe('powder');
    expect(THEMES[DEFAULT_THEME]).toBeDefined();
    expect(DEFAULT_SETTINGS.theme).toBe('powder');
    expect(RECOMMENDED_THEME_KEYS[0]).toBe('powder');
    for (const key of RECOMMENDED_THEME_KEYS) expect(THEMES[key]).toBeDefined();
  });
});
