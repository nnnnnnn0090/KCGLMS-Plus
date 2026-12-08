import { describe, expect, it } from 'vitest';
import { parseChangelogJson } from './changelog';

describe('parseChangelogJson', () => {
  it('reads releases, trims fields and drops blank lines', () => {
    expect(
      parseChangelogJson({
        releases: [
          {
            version: ' 8.3.0 ',
            date: '2026-12-01',
            title: ' T ',
            highlights: ['a', ' ', 1],
            notes: ['n'],
          },
          { version: '' },
          'bad',
          { version: '8.2.0' },
        ],
      }),
    ).toEqual([
      { version: '8.3.0', date: '2026-12-01', title: 'T', highlights: ['a'], notes: ['n'] },
      { version: '8.2.0', date: '', title: '', highlights: [], notes: [] },
    ]);
  });

  it('returns null when there is nothing to show', () => {
    expect(parseChangelogJson(null)).toBeNull();
    expect(parseChangelogJson({})).toBeNull();
    expect(parseChangelogJson({ releases: [{ version: ' ' }] })).toBeNull();
  });
});
