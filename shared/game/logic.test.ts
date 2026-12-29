import { describe, expect, it } from 'vitest';
import {
  ITEMS as RAW,
  PLAYERS,
  PLAY_AT,
  RATINGS,
  ROLE,
  cardFor,
  eventsFor,
  marksFor,
} from '../../tests/fixtures.mjs';
import { EMOJIS, GOOD, SIZES, TUNE, type Level } from './config';
import * as L from './logic';
import type { Cards, Item } from './types';

// What the tests know comes from the shared fixtures; randomness is seeded, so every run is the same.
const ITEMS: Item[] = RAW.map((i) => ({
  ...i,
  weight: 1,
  at: { seconds: i.at },
}));
const byId = new Map(ITEMS.map((i) => [i.id, i]));
const item = (id: string): Item => {
  const found = byId.get(id);
  if (!found) throw new Error(`no item ${id}`);
  return found;
};
/** A small seeded generator (mulberry32). */
const seeded = (seed = 1) => {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const at = (seconds: number) => ({ seconds });
const STARS = L.averageStars(RATINGS);
const weight = (i: Item) => L.weightOf(i, STARS, TUNE.stars[1]);
const range = (n: number) => [...Array(n).keys()];
const subject = (i: Item) => L.subjectOf(i) ?? '';
const perSubject = (items: readonly Item[]) => {
  const per = new Map<string, number>();
  for (const i of items) per.set(subject(i), (per.get(subject(i)) ?? 0) + 1);
  return Math.max(...per.values());
};

describe('who is in a prediction', () => {
  it('leaves out predictions by or about removed players', () => {
    const rest = PLAYERS.filter((p) => p !== ROLE.removed);
    for (const i of ITEMS)
      expect(L.isActive(i, rest)).toBe(![i.author, ...i.about].includes(ROLE.removed));
    expect(ITEMS.every((i) => L.isActive(i, PLAYERS))).toBe(true);
  });

  it('gives emojis by place in the list, skipping the taken ones', () => {
    expect(PLAYERS.map((p) => L.autoEmoji(p, PLAYERS, {}))).toEqual(
      EMOJIS.slice(0, PLAYERS.length).map(([e]) => e),
    );
    const [first, second] = PLAYERS;
    const [taken = '', next] = EMOJIS.map(([e]) => e);
    // The second player chose the first one's emoji: the first moves on to the next free one.
    const looks = { [second]: taken };
    expect(L.autoEmoji(first, PLAYERS, looks)).toBe(next);
    const all = PLAYERS.map((p) => looks[p] ?? L.autoEmoji(p, PLAYERS, looks));
    expect(new Set(all).size).toBe(PLAYERS.length);
  });
});

describe('lines, bingo and places', () => {
  it.each(SIZES)('has every row, column and both diagonals of %i', (n) => {
    const lines = L.lines(n);
    expect(new Set(lines.map(String)).size).toBe(2 * n + 2);
    for (const line of lines) {
      expect(new Set(line).size).toBe(n);
      expect(line.every((k) => k >= 0 && k < n * n)).toBe(true);
    }
  });

  it.each(SIZES)('knows a bingo and a full card of %i', (n) => {
    const card = cardFor(ROLE.owner, n);
    const cells = range(n).map((k) => k * n + k);
    const diagonal = card.filter((_, k) => cells.includes(k));
    expect([...L.bingoCells(card, new Set(diagonal), n)].sort((a, b) => a - b)).toEqual(cells);
    expect(L.bingoCells(card, new Set(diagonal.slice(1)), n).size).toBe(0);
    expect(L.isBlackout(card, new Set(card))).toBe(true);
    expect(L.isBlackout(card, new Set(card.slice(1)))).toBe(false);
    expect(L.isBlackout([], new Set())).toBe(false);
  });

  it('a line, or a card, of free cells alone is nobody’s bingo', () => {
    const free = range(9).map((k) => L.freeCell('someone', k));
    const card = [...free.slice(0, 3), ...ITEMS.slice(0, 6).map((i) => i.id)];
    expect(L.bingoCells(card, new Set(free), 3).size).toBe(0);
    expect(L.isBlackout(free, new Set(free))).toBe(false);
    // With one mark of mine in it, it is.
    const [, , , mine = ''] = card;
    const mixed = [mine, ...free.slice(1)];
    expect([...L.bingoCells(mixed, new Set(mixed), 3)]).toContain(0);
  });

  it('places by a full card, marks, then bingo; or by the first line; ties share', () => {
    const full = ['x', 'y', 'z'];
    const marks = {
      a: { marked: ['x'] },
      b: { marked: full, blackout: true, blackoutAt: at(20), bingo: true, bingoAt: at(5) },
      c: { marked: full, blackout: true, blackoutAt: at(10), bingo: true, bingoAt: at(9) },
      d: { marked: ['x', 'y'], bingo: true, bingoAt: at(8) },
      e: { marked: ['x', 'y'], bingo: true, bingoAt: at(3) },
      f: { marked: ['x'] },
    };
    const places = (win?: 'full' | 'line') =>
      L.scoreRows(Object.keys(marks), marks, win)
        .map((r) => r.p + r.place)
        .join(' ');
    expect(places()).toBe('c1 b2 e3 d4 a5 f5');
    expect(places('full')).toBe(places());
    expect(places('line')).toBe('e1 b2 d3 c4 a5 f5');
  });

  it('puts a bingo whose time is still on its way after those with a time', () => {
    const marks = {
      a: { marked: ['x'], bingo: true, bingoAt: null },
      b: { marked: ['x'], bingo: true, bingoAt: at(50) },
    };
    expect(L.scoreRows(['a', 'b'], marks, 'line').map((r) => r.p)).toEqual(['b', 'a']);
  });
});

describe('order by time', () => {
  it('puts the earliest first, and a time still on its way last', () => {
    const at = (seconds: number | null) => ({ at: seconds === null ? null : { seconds } });
    const list = [at(null), at(5), at(null), at(2)];
    expect([...list].sort(L.byTime)).toEqual([at(2), at(5), at(null), at(null)]);
    expect([...list].sort((a, b) => L.byTime(b, a))).toEqual([at(null), at(null), at(5), at(2)]);
  });
});

describe('drawing cards', () => {
  it('weighs by the stars: 1.5 when unrated, and only 0 to 3 count', () => {
    const one = { id: 'x', weight: 1 };
    const rated = (...stars: number[]) =>
      L.weightOf(one, L.averageStars(stars.map((n) => ({ item: 'x', stars: n }))), 2);
    expect(L.averageStars([]).get('x')).toBeUndefined();
    expect([rated(), rated(3), rated(0), rated(9, -4)]).toEqual([4, 12.25, 0.25, 4]);
    expect(L.weightOf({ ...one, weight: 2 }, new Map(), 2)).toBe(8);
    for (const power of TUNE.stars) expect(L.weightOf(one, new Map(), power)).toBe(2 ** power);
  });

  it('draws by weight, with no repeats, keeping what is on the card', () => {
    const card = L.draw(ITEMS, 20, [], 2, weight, seeded(7));
    expect(new Set(card).size).toBe(20);
    // Past the cap for every subject it gives way, instead of leaving gaps.
    expect(perSubject(card) <= 2 || new Set(ITEMS.map(subject)).size * 2 < 20).toBe(true);
    const more = L.draw(ITEMS, 3, card.slice(0, 5), Infinity, weight, seeded(8));
    const whole = new Set([...card.slice(0, 5), ...more]);
    expect(whole.size).toBe(8);
    const heavy = ITEMS[1];
    const first = range(50).map(
      (k) => L.draw(ITEMS, 1, [], Infinity, (i) => (i === heavy ? 1000 : 1), seeded(k + 1))[0],
    );
    expect(first.filter((i) => i === heavy).length).toBeGreaterThan(40);
  });

  it('shuffles without losing any', () => {
    const ids = [...byId.keys()];
    const mixed = L.shuffle(ids, seeded(3));
    expect(mixed).not.toEqual(ids);
    expect([...mixed].sort()).toEqual([...ids].sort());
  });

  const deal = (N: number, shared: Level = 1, mix: Level = 1, seed = 1) =>
    L.makeCards({
      players: PLAYERS,
      items: ITEMS,
      N,
      shared: TUNE.shared[shared],
      mix: TUNE.mix[mix],
      weight,
      rand: seeded(seed),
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

  it('shares more cells between cards the more crossings are asked for', () => {
    const shared = (level: Level) =>
      L.cardStats(
        range(20).map((k) => Object.values(deal(16, level, 1, k + 1))),
        byId,
      ).shared;
    expect(shared(0)).toBeLessThan(shared(1));
    expect(shared(1)).toBeLessThan(shared(2));
  });

  it('counts shared cells and the most about one person', () => {
    const about = (p?: string) => ITEMS.filter((i) => L.subjectOf(i) === p).map((i) => i.id);
    const [a = '', b = ''] = about(PLAYERS[0]);
    const [c = ''] = about(PLAYERS[1]);
    const [g = ''] = about();
    expect(
      L.cardStats(
        [
          [
            [a, b, c],
            [a, c, g],
          ],
        ],
        byId,
      ),
    ).toEqual({ shared: 2, top: 1.5 });
  });

  it.each(SIZES)('says whether there are enough predictions for %i', (n) => {
    const N = n * n;
    expect(L.enough(Math.ceil(GOOD * N), n)).toBe('✅');
    expect(L.enough(Math.ceil(GOOD * N) - 1, n)).toBe('👌');
    expect(L.enough(N, n)).toBe('👌');
    expect(L.enough(N - 1, n)).toBe('❌');
  });
});

describe('the end of the game', () => {
  const end = (n: number, marked: Record<string, string[]>, ratings: typeof RATINGS) => {
    const cards: Cards = Object.fromEntries(PLAYERS.map((p) => [p, cardFor(p, n)]));
    return {
      onCards: [...new Set(Object.values(cards).flat())],
      stats: L.endStats({
        players: PLAYERS,
        byId,
        cards,
        marks: Object.fromEntries(Object.entries(marked).map(([p, m]) => [p, { marked: m }])),
        events: Object.fromEntries(eventsFor(n).map((e) => [`${e.item}_${e.player}`, e])),
        ratings,
        startAt: at(PLAY_AT),
      }),
    };
  };

  it('names the prophets, tells who wrote what, and gives the awards', () => {
    const n = 3;
    const marked = marksFor(n);
    const { onCards, stats } = end(n, marked, RATINGS);
    const came = onCards.filter((id) => PLAYERS.some((p) => marked[p]?.includes(id)));
    const points = PLAYERS.map((p) => ({
      p,
      n: came.filter((id) => item(id).author === p).length,
    })).sort((a, b) => b.n - a.n);
    expect(stats.prophets).toEqual(
      points.map((r) => ({ ...r, place: 1 + points.filter((x) => x.n > r.n).length })),
    );
    expect(stats.reveal.map((r) => r.item.id).sort()).toEqual([...onCards].sort());
    const counts = stats.reveal.map((r) => r.by.length);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    const times = stats.journal.map((e) => L.secs(e.at));
    expect(times).toEqual(eventsFor(n).map((e) => e.at.seconds));

    const [first] = eventsFor(n);
    expect(stats.fastest).toMatchObject({
      item: { id: first?.item },
      player: first?.player,
      mins: Math.round(((first?.at.seconds ?? 0) - PLAY_AT) / 60),
    });
    expect(stats.crowd?.by.length).toBe(Math.max(...counts));
    expect(stats.predictable?.n).toBeGreaterThan(0);
    const stars = (id: string) => STARS.get(id) ?? -1;
    const best = onCards
      .filter((id) => !came.includes(id) && stars(id) >= 0)
      .sort((a, b) => stars(b) - stars(a))[0];
    expect(stats.missed?.item.id).toBe(best);
  });

  it('leaves an undone mark out of the journal, and gives no awards for nothing', () => {
    const { stats } = end(2, {}, []);
    expect(stats.journal).toEqual([]);
    expect([stats.fastest, stats.crowd, stats.predictable, stats.missed].some(Boolean)).toBe(false);
    expect(stats.prophets.every((r) => r.n === 0 && r.place === 1)).toBe(true);
  });
});
