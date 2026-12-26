/** What this person has from their trips: a stamp for each finished game, and the sums. */
import type { GroupSummary } from '../../shared/view';

export interface Stamp {
  key: string;
  title: string;
  symbols: readonly string[];
  at: number;
  /** Null while the results were not uncovered on this device: a stamp must not tell first. */
  place: number | null;
  won: boolean;
  /** Counted from my first trip, so that a stamp keeps its ink and its tilt when others come. */
  nth: number;
}

/** `isCovered` tells whether the results of a group's last game are still to be uncovered. */
export function passportOf(
  groups: readonly GroupSummary[],
  isCovered: (group: GroupSummary) => boolean,
) {
  const found: Omit<Stamp, 'nth'>[] = [];
  let marks = 0;
  for (const group of groups) {
    const past = group.past ?? [];
    const last = Math.max(...past.map((game) => game.at));
    const covered = isCovered(group);
    if (group.status === 'play') marks += group.card?.filter(Boolean).length ?? 0;
    for (const { title, symbols = [], at, place, n } of past) {
      const hidden = covered && at === last;
      marks += n;
      found.push({
        key: `${group.id} ${at}`,
        title,
        symbols,
        at,
        place: hidden ? null : place,
        won: !hidden && place === 1 && n > 0,
      });
    }
  }
  found.sort((a, b) => b.at - a.at);
  const stamps: Stamp[] = found.map((stamp, k) => ({ ...stamp, nth: found.length - 1 - k }));
  return { stamps, marks, trips: stamps.length, wins: stamps.filter((s) => s.won).length };
}
