import { describe, expect, it } from 'vitest';
import { PLAYERS } from '../../tests/fixtures.mjs';
import { byId, deal, item, ITEMS, range, seeded, STARS } from '../../tests/items';
import { addOne } from '../lists';
import { draw, shuffle } from './cards';
import { SIZES, TUNE } from './config';
import { subjectOf } from './predictions';
import { weightOf } from './stars';
import type { Item } from './types';

const weight = (i: Item) => weightOf(i, STARS, TUNE.stars[1]);
const subject = (i: Item) => subjectOf(i) ?? '';
const perSubject = (items: readonly Item[]) => {
  const per = new Map<string, number>();
  for (const i of items) addOne(per, subject(i));
  return Math.max(...per.values());
};

describe('drawing cards', () => {
  it('draws by weight, with no repeats, keeping what is on the card', () => {
    const card = draw(ITEMS, 20, [], 2, weight, seeded(7));
    expect(new Set(card).size).toBe(20);
    // Past the cap for every subject it gives way, instead of leaving gaps.
    expect(perSubject(card) <= 2 || new Set(ITEMS.map(subject)).size * 2 < 20).toBe(true);
    const more = draw(ITEMS, 3, card.slice(0, 5), Infinity, weight, seeded(8));
    const whole = new Set([...card.slice(0, 5), ...more]);
    expect(whole.size).toBe(8);
    const heavy = ITEMS[1];
    const first = range(50).map(
      (k) => draw(ITEMS, 1, [], Infinity, (i) => (i === heavy ? 1000 : 1), seeded(k + 1))[0],
    );
    expect(first.filter((i) => i === heavy).length).toBeGreaterThan(40);
  });

  it('shuffles without losing any', () => {
    const ids = [...byId.keys()];
    const mixed = shuffle(ids, seeded(3));
    expect(mixed).not.toEqual(ids);
    expect([...mixed].sort()).toEqual([...ids].sort());
  });

  it.each(SIZES)('deals full cards of %i, never about or involving their owner', (n) => {
    const cards = deal(n * n);
    expect(Object.keys(cards)).toEqual(PLAYERS);
    for (const [p, ids] of Object.entries(cards)) {
      expect(ids).toHaveLength(n * n);
      expect(new Set(ids).size).toBe(n * n);
      expect(ids.some((id) => item(id).about.includes(p))).toBe(false);
    }
  });

  it('keeps each subject to its share of a card', () => {
    const N = 16;
    for (const [p, ids] of Object.entries(deal(N, 1, 2))) {
      const pool = ITEMS.filter((i) => !i.about.includes(p));
      const share = Math.ceil(N / new Set(pool.map(subject)).size);
      expect(perSubject(ids.map(item))).toBeLessThanOrEqual(share);
    }
  });
});
