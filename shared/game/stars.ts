/** What the raters' stars come to. */
import { STARS } from './config';
import type { Item, Rating } from './types';

/** What a prediction nobody rated counts as. */
const UNRATED = 1.5;
const MAX_STARS = Math.max(...STARS);

/** The average stars of each prediction that was rated, 0 to 3. */
export function averageStars(
  ratings: readonly Pick<Rating, 'item' | 'stars'>[],
): ReadonlyMap<string, number> {
  const all = new Map<string, { sum: number; n: number }>();
  for (const { item, stars } of ratings) {
    const { sum, n } = all.get(item) ?? { sum: 0, n: 0 };
    all.set(item, { sum: sum + Math.min(MAX_STARS, Math.max(0, stars)), n: n + 1 });
  }
  return new Map([...all].map(([id, { sum, n }]) => [id, sum / n]));
}

/** How likely a prediction is to be drawn. item.weight is the hook for a manual priority. */
export const weightOf = (
  i: Pick<Item, 'id' | 'weight'>,
  stars: ReadonlyMap<string, number>,
  power = 2,
) => i.weight * ((stars.get(i.id) ?? UNRATED) + 0.5) ** power;
