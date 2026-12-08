import { describe, expect, it } from 'vitest';
import { semverGreater } from './semver';

describe('semverGreater', () => {
  it('compares numeric segments', () => {
    expect(semverGreater('6.0.0', '5.0.2')).toBe(true);
    expect(semverGreater('5.0.2', '6.0.0')).toBe(false);
    expect(semverGreater('6.0.0', '6.0.0')).toBe(false);
  });
});
