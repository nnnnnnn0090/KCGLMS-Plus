import { describe, expect, it } from 'vitest';
import { fetchInputUrl } from './request-url';

describe('fetchInputUrl', () => {
  it('reads strings, URLs and Requests', () => {
    expect(fetchInputUrl('/portal/api/x')).toBe('/portal/api/x');
    expect(fetchInputUrl(new URL('https://example.com/a?b=1'))).toBe('https://example.com/a?b=1');
    expect(fetchInputUrl(new Request('https://example.com/r'))).toBe('https://example.com/r');
  });
});
