import { describe, expect, it } from 'vitest';
import { asksNotToCount, readCounted } from './counted';

const NOW = Date.UTC(2026, 11, 23, 12);

describe('what a device counted today', () => {
  it("reads today's list, and nothing of another day or a bad one", () => {
    const saved = (value: unknown) => readCounted(JSON.stringify(value), NOW).uses;
    expect(saved({ day: '2026-12-23', uses: ['visit', 'x', 5] })).toEqual(['visit']);
    expect(saved({ day: '2026-12-22', uses: ['visit'] })).toEqual([]);
    expect(saved({ day: '2026-12-23', uses: 'visit' })).toEqual([]);
    for (const bad of [null, '{', '[]']) expect(readCounted(bad, NOW).uses).toEqual([]);
  });

  it('counts nothing for a browser that asks not to be followed', () => {
    expect(asksNotToCount({ globalPrivacyControl: true })).toBe(true);
    expect(asksNotToCount({ doNotTrack: '1' })).toBe(true);
    expect(asksNotToCount({ doNotTrack: null })).toBe(false);
  });
});
