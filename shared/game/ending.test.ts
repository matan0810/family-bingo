import { describe, expect, it } from 'vitest';
import { cardFor, eventsFor, marksFor, PLAY_AT, PLAYERS, RATINGS } from '../../tests/fixtures.mjs';
import { byId, item, STARS } from '../../tests/items';
import { endStats } from './ending';
import { secs } from './times';
import type { Cards } from './types';

describe('the end of the game', () => {
  const end = (n: number, marked: Record<string, string[]>, ratings: typeof RATINGS) => {
    const cards: Cards = Object.fromEntries(PLAYERS.map((p) => [p, cardFor(p, n)]));
    return {
      onCards: [...new Set(Object.values(cards).flat())],
      stats: endStats({
        players: PLAYERS,
        byId,
        cards,
        marks: Object.fromEntries(Object.entries(marked).map(([p, m]) => [p, { marked: m }])),
        events: Object.fromEntries(eventsFor(n).map((e) => [`${e.item}_${e.player}`, e])),
        ratings,
        startAt: { seconds: PLAY_AT },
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
    const times = stats.journal.map((e) => secs(e.at));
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
