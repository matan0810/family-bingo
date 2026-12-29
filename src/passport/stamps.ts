/** What this person has from their trips: a stamp for each finished game, and the sums. */
import type { StampDesign } from '../../shared/game/stamps';
import type { GroupSummary } from '../../shared/view';
import type { Print } from './Stamp';

export interface Stamped extends Print {
  key: string;
  design: StampDesign;
}

/** `isCovered` tells whether the results of a group's last game are still to be uncovered. */
export function passportOf(
  groups: readonly GroupSummary[],
  isCovered: (group: GroupSummary) => boolean,
) {
  const stamps: Stamped[] = [];
  let marks = 0;
  for (const group of groups) {
    const past = group.past ?? [];
    const last = Math.max(...past.map((game) => game.at));
    const covered = isCovered(group);
    if (group.status === 'play') marks += group.card?.filter(Boolean).length ?? 0;
    for (const { title, symbols = [], stamp, at, place, n } of past) {
      const hidden = covered && at === last;
      marks += n;
      stamps.push({
        key: `${group.id} ${at}`,
        title,
        symbols,
        design: stamp,
        at,
        place: hidden ? null : place,
        won: !hidden && place === 1 && n > 0,
      });
    }
  }
  // The first trip's first, as stamps fill a passport: one never moves when others come.
  stamps.sort((a, b) => a.at - b.at);
  return { stamps, marks, trips: stamps.length, wins: stamps.filter((s) => s.won).length };
}

export const PER_PAGE = 6;
/** The stamps by pages; the first page is there with none too. */
export const pagesOf = <T>(stamps: readonly T[]): T[][] =>
  Array.from({ length: Math.max(1, Math.ceil(stamps.length / PER_PAGE)) }, (_, k) =>
    stamps.slice(k * PER_PAGE, (k + 1) * PER_PAGE),
  );

const TILTS = [-8, 7, -5, 9, -7, 6];
/** By when it was stamped, so that a stamp keeps its tilt. */
export const tiltOf = (at: number) => `${TILTS[Math.floor(at / 1000) % TILTS.length] ?? 0}deg`;
