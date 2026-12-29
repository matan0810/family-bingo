/** Who is before whom. The rules are in DESIGN.md. */
import type { Win } from './config';
import { earlier, secs } from './times';
import type { Marks } from './types';

type Order<T> = (a: T, b: T) => number;
export type Placed<T> = T & { place: number };

/** Sorted, each with a place; rows that compare equal share one. */
export function withPlaces<T>(rows: readonly T[], order: Order<T>): Placed<T>[] {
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
  bingoAt: number;
  fullAt: number;
}

const first = (a: boolean, b: boolean) => Number(b) - Number(a);

/** A full card wins: the earliest first, then more marks, then a bingo, the earliest first. */
const byFull: Order<ScoreRow> = (a, b) =>
  first(a.blackout, b.blackout) ||
  (a.blackout ? earlier(a.fullAt, b.fullAt) : 0) ||
  b.n - a.n ||
  first(a.bingo, b.bingo) ||
  (a.bingo ? earlier(a.bingoAt, b.bingoAt) : 0);

/** The first line wins: a bingo, the earliest first, then more marks. */
const byLine: Order<ScoreRow> = (a, b) =>
  first(a.bingo, b.bingo) || (a.bingo ? earlier(a.bingoAt, b.bingoAt) : 0) || b.n - a.n;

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
        bingoAt: secs(m?.bingoAt),
        fullAt: secs(m?.blackoutAt),
      };
    }),
    win === 'line' ? byLine : byFull,
  );

/** Who is first, once anything is marked. */
export const winnersOf = <T extends { n: number; place: number }>(rows: readonly T[]) =>
  rows.filter((r) => r.place === 1 && r.n > 0);
