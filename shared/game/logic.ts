/**
 * The game's logic, pure: no page, no server, no state of its own. Everything comes in as
 * arguments, randomness too, so the tests check it directly. The rules are in DESIGN.md.
 */
import { COLORS, EMOJIS, GOOD, STARS, type Win } from './config';
import type { Cards, Item, MarkEvent, Marks, MaybeStamp, Rating } from './types';

export type Random = () => number;
type Weight = (item: Item) => number;

// ---- predictions ----

/** The one a prediction counts for; the others in `about` are involved. None: a general event. */
export const subjectOf = (i: Pick<Item, 'about'>): string | undefined => i.about[0];
export const involves = (i: Pick<Item, 'about'>, p: string) => i.about.includes(p);

/** By or about a removed player: kept, but out of the rating and the cards. */
export const isActive = (i: Item, players: readonly string[]) =>
  players.includes(i.author) && i.about.every((x) => players.includes(x));

/** For sorting: a time still on its way comes last. */
export const secs = (t: MaybeStamp | undefined) => t?.seconds ?? Infinity;
// Two times still on their way are equal, not NaN.
const earlier = (a: number, b: number) => (a === b ? 0 : a - b);
/** The earliest first. */
export const byTime = (a: { at: MaybeStamp }, b: { at: MaybeStamp }) =>
  earlier(secs(a.at), secs(b.at));
export const without = <T>(list: readonly T[], x: T) => list.filter((y) => y !== x);

/** One more of `key`. */
const addOne = <K>(counts: Map<K, number>, key: K) => counts.set(key, (counts.get(key) ?? 0) + 1);

const FALLBACK_EMOJI = '🙂';

/** Without a chosen emoji: the one at the player's place in the list, past those taken. */
export function autoEmoji(p: string, players: readonly string[], looks: Record<string, string>) {
  const chosenBy = (x: string) => {
    const e = looks[x];
    return e !== undefined && COLORS.has(e) ? e : undefined;
  };
  const taken = new Set(players.map(chosenBy));
  for (const [k, x] of players.entries()) {
    if (chosenBy(x)) continue;
    const from = [...EMOJIS.slice(k), ...EMOJIS.slice(0, k)];
    const e = from.find(([one]) => !taken.has(one))?.[0] ?? FALLBACK_EMOJI;
    if (x === p) return e;
    taken.add(e);
  }
  return FALLBACK_EMOJI;
}

// ---- the board ----

/** Every row, column and both diagonals of an n × n board, as places on the card. */
export function lines(n: number): number[][] {
  const r = Array.from({ length: n }, (_, k) => k);
  return [
    ...r.flatMap((i) => [r.map((j) => i * n + j), r.map((j) => j * n + i)]),
    r.map((i) => i * n + i),
    r.map((i) => i * n + n - 1 - i),
  ];
}

const FREE = 'free:';
/** A place on someone's card whose prediction was deleted: it stands as marked. */
export const freeCell = (whose: string, place: number) => `${FREE}${whose}:${place}`;
/** Whether all of these are marked, and not only because they are all free: as marksOf() has it. */
const isMade = (cells: readonly (string | undefined)[], on: ReadonlySet<string>) =>
  cells.every((id) => id !== undefined && on.has(id)) && cells.some((id) => !id?.startsWith(FREE));

/** The places that are part of a finished line. */
export const bingoCells = (ids: readonly string[], on: ReadonlySet<string>, n: number) =>
  new Set(
    lines(n)
      .filter((line) =>
        isMade(
          line.map((k) => ids[k]),
          on,
        ),
      )
      .flat(),
  );
export const isBlackout = (ids: readonly string[], on: ReadonlySet<string>) => isMade(ids, on);

// ---- places ----

type Order<T> = (a: T, b: T) => number;
export type Placed<T> = T & { place: number };

/** Sorted, each with a place; rows that compare equal share one. */
function withPlaces<T>(rows: readonly T[], order: Order<T>): Placed<T>[] {
  const placed: Placed<T>[] = [];
  for (const [k, row] of [...rows].sort(order).entries()) {
    const above = placed[k - 1];
    placed.push({ ...row, place: above && !order(above, row) ? above.place : k + 1 });
  }
  return placed;
}

export interface ScoreRow {
  p: string;
  n: number;
  bingo: boolean;
  blackout: boolean;
  /** When the bingo and the full card were made. */
  bt: number;
  ft: number;
}

const first = (a: boolean, b: boolean) => Number(b) - Number(a);

/** A full card wins: the earliest first, then more marks, then a bingo, the earliest first. */
const byFull: Order<ScoreRow> = (a, b) =>
  first(a.blackout, b.blackout) ||
  (a.blackout ? earlier(a.ft, b.ft) : 0) ||
  b.n - a.n ||
  first(a.bingo, b.bingo) ||
  (a.bingo ? earlier(a.bt, b.bt) : 0);

/** The first line wins: a bingo, the earliest first, then more marks. */
const byLine: Order<ScoreRow> = (a, b) =>
  first(a.bingo, b.bingo) || (a.bingo ? earlier(a.bt, b.bt) : 0) || b.n - a.n;

export const scoreRows = (
  players: readonly string[],
  marks: Record<string, Partial<Marks>>,
  win: Win = 'full',
) =>
  withPlaces(
    players.map((p): ScoreRow => {
      const m = marks[p];
      return {
        p,
        n: m?.marked?.length ?? 0,
        bingo: m?.bingo ?? false,
        blackout: m?.blackout ?? false,
        bt: secs(m?.bingoAt),
        ft: secs(m?.blackoutAt),
      };
    }),
    win === 'line' ? byLine : byFull,
  );

/** Who is first, once anything is marked. */
export const winnersOf = <T extends { n: number; place: number }>(rows: readonly T[]) =>
  rows.filter((r) => r.place === 1 && r.n > 0);

// ---- ratings and drawing ----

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

const average = (list: readonly number[]) =>
  list.length ? list.reduce((sum, x) => sum + x, 0) / list.length : 0;

/** What sets of cards feel like: cells two cards share, and the most one person gets on a card. */
export function cardStats(
  deals: readonly (readonly string[][])[],
  byId: ReadonlyMap<string, Item>,
) {
  const shared: number[] = [];
  const top: number[] = [];
  for (const cards of deals)
    for (const [x, card] of cards.entries()) {
      for (const other of cards.slice(x + 1))
        shared.push(card.filter((id) => other.includes(id)).length);
      const per = new Map<string, number>();
      for (const id of card) {
        const i = byId.get(id);
        const p = i && subjectOf(i);
        if (p) addOne(per, p);
      }
      top.push(Math.max(0, ...per.values()));
    }
  return { shared: average(shared), top: average(top) };
}

/** Whether the smallest pool a card draws from is enough for an n × n board. */
export const enough = (least: number, n: number) =>
  least >= Math.ceil(GOOD * n * n) ? '✅' : least >= n * n ? '👌' : '❌';

// ---- the end of the game ----

export interface GameData {
  players: readonly string[];
  byId: ReadonlyMap<string, Item>;
  cards: Cards;
  marks: Record<string, Pick<Marks, 'marked'>>;
  events: Record<string, MarkEvent>;
  ratings: readonly Rating[];
  startAt: MaybeStamp | undefined;
}

/** The prophets (a point to the author of what came true), the reveal, the journal, the awards. */
export function endStats({ players, byId, cards, marks, events, ratings, startAt }: GameData) {
  const known = (ids: Iterable<string>) =>
    [...ids].flatMap((id) => {
      const i = byId.get(id);
      return i ? [i] : [];
    });
  const isMarked = (p: string, id: string) => marks[p]?.marked.includes(id) ?? false;
  const reveal = known(new Set(Object.values(cards).flat()))
    .map((item) => ({ item, by: players.filter((p) => isMarked(p, item.id)) }))
    .sort((a, b) => b.by.length - a.by.length);
  const came = reveal.filter((r) => r.by.length).map((r) => r.item);
  const count = (key: (i: Item) => string | undefined) => {
    const total = new Map<string, number>();
    for (const i of came) {
      const k = key(i);
      if (k) addOne(total, k);
    }
    return total;
  };

  const points = count((i) => i.author);
  const prophets = withPlaces(
    players.map((p) => ({ p, n: points.get(p) ?? 0 })),
    (a, b) => b.n - a.n,
  );

  // Marks still on, by time. One made offline is timed when it reached the server.
  const journal = Object.values(events)
    .flatMap((e) => {
      const item = byId.get(e.item);
      return item && isMarked(e.player, e.item) ? [{ item, player: e.player, at: e.at }] : [];
    })
    .sort(byTime);
  const quickest = journal[0];
  const mins = quickest ? Math.round((secs(quickest.at) - secs(startAt)) / 60) : NaN;

  const topSubject = [...count(subjectOf)].sort(([, a], [, b]) => b - a)[0];
  const averages = averageStars(ratings);
  const missed = reveal
    .filter((r) => !r.by.length)
    .flatMap(({ item }) => {
      const stars = averages.get(item.id);
      return stars === undefined ? [] : [{ item, stars }];
    })
    .sort((a, b) => b.stars - a.stars)[0];
  const crowd = reveal[0];

  return {
    prophets,
    reveal,
    journal,
    fastest: quickest && {
      item: quickest.item,
      player: quickest.player,
      mins: Number.isFinite(mins) && mins >= 0 ? mins : null,
    },
    crowd: crowd && crowd.by.length > 1 ? crowd : null,
    predictable: topSubject ? { p: topSubject[0], n: topSubject[1] } : null,
    missed: missed ?? null,
  };
}
