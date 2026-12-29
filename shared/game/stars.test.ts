import { expect, it } from 'vitest';
import { TUNE } from './config';
import { averageStars, weightOf } from './stars';

it('weighs by the stars: 1.5 when unrated, and only 0 to 3 count', () => {
  const one = { id: 'x', weight: 1 };
  const rated = (...stars: number[]) =>
    weightOf(one, averageStars(stars.map((n) => ({ item: 'x', stars: n }))), 2);
  expect(averageStars([]).get('x')).toBeUndefined();
  expect([rated(), rated(3), rated(0), rated(9, -4)]).toEqual([4, 12.25, 0.25, 4]);
  expect(weightOf({ ...one, weight: 2 }, new Map(), 2)).toBe(8);
  for (const power of TUNE.stars) expect(weightOf(one, new Map(), power)).toBe(2 ** power);
});
