import { makeCards, rulesFor } from '../shared/game/cards';
import type { Level } from '../shared/game/config';
import { averageStars } from '../shared/game/stars';
import type { Item } from '../shared/game/types';
import { ITEMS as RAW, PLAYERS, RATINGS } from './fixtures.mjs';

// What the tests know comes from the shared fixtures; randomness is seeded, so every run is the same.
export const ITEMS: Item[] = RAW.map((i) => ({
  ...i,
  weight: 1,
  at: { seconds: i.at },
}));
export const byId = new Map(ITEMS.map((i) => [i.id, i]));
export const item = (id: string): Item => {
  const found = byId.get(id);
  if (!found) throw new Error(`no item ${id}`);
  return found;
};
/** A small seeded generator (mulberry32). */
export const seeded = (seed = 1) => {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const range = (n: number) => [...Array(n).keys()];

export const STARS = averageStars(RATINGS);
/** Everyone's cards of `N` cells, the same for the same seed. */
export const deal = (N: number, shared: Level = 1, mix: Level = 1, seed = 1) =>
  makeCards({
    ...rulesFor(ITEMS, Math.sqrt(N), { shared, mix, stars: 1 }, STARS),
    players: PLAYERS,
    rand: seeded(seed),
  });
