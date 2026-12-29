/** What is told at the end of a game. */
import { addOne } from '../lists';
import { withPlaces } from './places';
import { subjectOf } from './predictions';
import { averageStars } from './stars';
import { byTime, secs } from './times';
import type { Cards, Item, MarkEvent, Marks, MaybeStamp, Rating } from './types';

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
