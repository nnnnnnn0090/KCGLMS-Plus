import { afterEach, describe, expect, it, vi } from 'vitest';
import { describeFailure, reportFailure } from './report-failure';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('describeFailure', () => {
  it('keeps only the error name and message', () => {
    const error = new TypeError('Failed to fetch');
    expect(describeFailure(error)).toBe('TypeError: Failed to fetch');
    expect(describeFailure(error)).not.toContain('at ');
  });

  it('uses the name alone when there is no message', () => {
    expect(describeFailure(new Error())).toBe('Error');
  });

  it('turns non-Error values into text', () => {
    expect(describeFailure('503')).toBe('503');
    expect(describeFailure(undefined)).toBe('undefined');
  });

  it('cuts long messages', () => {
    const text = describeFailure(new Error('x'.repeat(500)));
    expect(text.length).toBeLessThanOrEqual(201);
    expect(text.endsWith('…')).toBe(true);
  });
});

describe('reportFailure', () => {
  it('warns in development builds', () => {
    vi.stubEnv('DEV', true);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    reportFailure('community', 'health check', new TypeError('Failed to fetch'));
    expect(warn).toHaveBeenCalledWith(
      '[kcg-portal] community: health check failed',
      'TypeError: Failed to fetch',
    );
    expect(debug).not.toHaveBeenCalled();
  });

  it('logs at debug level in distribution builds', () => {
    vi.stubEnv('DEV', false);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    reportFailure('sync', 'startup', new Error('boom'));
    expect(debug).toHaveBeenCalledWith('[kcg-portal] sync: startup failed', 'Error: boom');
    expect(warn).not.toHaveBeenCalled();
  });
});
