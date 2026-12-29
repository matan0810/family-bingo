/** Drawing the cards. The rules are in DESIGN.md; randomness comes in, so the tests repeat it. */
import { TUNE, type Tuning } from './config';
import { addOne } from '../lists';
import { involves, subjectOf } from './predictions';
import { weightOf } from './stars';
import type { Cards, Item } from './types';

export type Random = () => number;
type Weight = (item: Item) => number;

/** What the cap counts by; general events are one subject of their own. */
const bucketOf = (i: Item) => subjectOf(i) ?? '';

/**
 * `card` and `k` more predictions, drawn by weight with no repeats, at most `cap` a subject for
 * as long as the pool allows it: a cell is never left empty for variety's sake.
 */
export function draw(
  pool: readonly Item[],
  k: number,
  card: readonly Item[],
  cap: number,
  weight: Weight,
  rand: Random = Math.random,
): Item[] {
  const drawn = [...card];
  const per = new Map<string, number>();
  for (const i of card) addOne(per, bucketOf(i));
  const left = new Map(pool.filter((i) => !card.includes(i)).map((i) => [i, weight(i)]));
  for (let n = 0; n < k && left.size; n++) {
    const under = [...left].filter(([i]) => (per.get(bucketOf(i)) ?? 0) < cap);
    const from = under.length ? under : [...left];
    let r = rand() * from.reduce((sum, [, w]) => sum + w, 0);
    const picked = (from.find(([, w]) => (r -= w) < 0) ?? from.at(-1))?.[0];
    if (!picked) break;
    left.delete(picked);
    drawn.push(picked);
    addOne(per, bucketOf(picked));
  }
  return drawn;
}

export function shuffle<T>(list: readonly T[], rand: Random = Math.random): T[] {
  return list
    .map((x) => ({ x, r: rand() }))
    .sort((a, b) => a.r - b.r)
    .map(({ x }) => x);
}

export interface CardRules {
  players: readonly string[];
  /** The active predictions. */
  items: readonly Item[];
  /** Cells on a card. */
  N: number;
  shared: { f: number; h: number };
  mix: number;
  weight: Weight;
  rand?: Random;
}

/** The rules as the admins set them, for a board of `size`; `stars` are the averages it is drawn by. */
export const rulesFor = (
  items: readonly Item[],
  size: number,
  tune: Tuning,
  stars: ReadonlyMap<string, number>,
): Omit<CardRules, 'players'> => ({
  items,
  N: size ** 2,
  shared: TUNE.shared[tune.shared],
  mix: TUNE.mix[tune.mix],
  weight: (i) => weightOf(i, stars, TUNE.stars[tune.stars]),
});

/**
 * A card each: first some from a small set all the cards share, so that some moments make
 * several players shout at once, then the rest by weight, with a cap per subject so that every
 * card laughs at everyone. Places are shuffled: drawing puts the strongest first.
 */
export function makeCards({ players, items, N, shared, mix, weight, rand }: CardRules): Cards {
  const k = Math.max(1, Math.round(N * shared.f));
  const hot = draw(items, Math.max(k, Math.round(k * shared.h)), [], Infinity, weight, rand);
  return Object.fromEntries(
    players.map((p) => {
      const pool = items.filter((i) => !involves(i, p));
      const cap = Math.ceil(N / new Set(pool.map(bucketOf)).size) + mix;
      const start = draw(
        pool.filter((i) => hot.includes(i)),
        k,
        [],
        cap,
        weight,
        rand,
      );
      const card = draw(pool, N - start.length, start, cap, weight, rand);
      return [
        p,
        shuffle(
          card.map((i) => i.id),
          rand,
        ),
      ];
    }),
  );
}

const TRIES = 6;
/** Another card for one player: of a few draws, the one that differs most from the old. */
export function anotherCard(p: string, old: readonly string[], rules: Omit<CardRules, 'players'>) {
  const kept = new Set(old);
  const same = (card: readonly string[]) => card.filter((id) => kept.has(id)).length;
  const deals = Array.from({ length: TRIES }, () => makeCards({ ...rules, players: [p] })[p] ?? []);
  return deals.reduce((best, card) => (same(card) < same(best) ? card : best));
}
