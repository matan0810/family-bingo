/** The board: its lines, its free cells, and what is made on it. */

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
