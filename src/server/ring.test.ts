import { describe, expect, it } from 'vitest';
import { ring } from './ring';

const read = (letters: ReturnType<typeof ring>) =>
  [...letters]
    .sort((a, b) => a.x - b.x)
    .map(({ letter }) => letter)
    .join('');

describe('ring', () => {
  it('reads along the top from the left, and from the right in Hebrew', () => {
    expect(read(ring('abc', { step: 10 }))).toBe('abc');
    expect(read(ring('אבג', { step: 10, rtl: true }))).toBe('גבא');
  });

  it('reads along the bottom from the left, and upright', () => {
    const letters = ring('123', { step: 10, bottom: true });
    expect(read(letters)).toBe('123');
    expect(letters.every(({ y }) => y > 100)).toBe(true);
    expect(letters.map(({ turn }) => turn + 0)).toEqual([10, 0, -10]);
  });

  it('is centred', () => {
    const [first, , last] = ring('abc', { step: 10 });
    expect((first?.x ?? 0) + (last?.x ?? 0)).toBeCloseTo(200);
    expect(first?.y).toBe(last?.y);
  });
});
