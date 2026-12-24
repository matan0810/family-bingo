import { describe, expect, it } from 'vitest';
import { dayOfUse, parseUses, USES } from './usage';

describe('what a device counts', () => {
  it('reads each known thing once', () => {
    expect(parseUses({ uses: [...USES] })).toEqual([...USES]);
    expect(parseUses({ uses: ['visit', 'visit'] })).toEqual(['visit']);
  });

  it('refuses anything else, whole', () => {
    for (const bad of [
      null,
      {},
      { uses: [] },
      { uses: 'visit' },
      { uses: ['visit', 'other'] },
      { uses: ['visit'], user: 'me' },
      { uses: Array.from({ length: USES.length + 1 }, () => 'visit') },
    ])
      expect(parseUses(bad), JSON.stringify(bad)).toBeUndefined();
  });

  it('names a day', () => expect(dayOfUse(Date.UTC(2026, 11, 23, 23, 59))).toBe('2026-12-23'));
});
