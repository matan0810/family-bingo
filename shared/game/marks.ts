import { freeCell, lines } from './board.ts';
import type { Marks, MaybeStamp } from './types.ts';

/** A place on a card: its prediction (none once deleted) and when it was marked, in ms. */
export interface CardCell {
  prediction: string | null;
  markedAt: number | null;
}

const stamp = (ms: number): MaybeStamp => (Number.isFinite(ms) ? { seconds: ms / 1000 } : null);

/**
 * What a card's marks come to. A line is made by the last of its marks, and the bingo is the
 * first line made. A cell whose prediction was deleted is free: it counts as marked and asks for
 * nothing, so nobody's game is stuck on it. Worked out each time from the marks alone, so it cannot disagree with them.
 */
export function marksOf(card: readonly CardCell[], n: number): Marks {
  const madeAt = (places: readonly number[]) => {
    const live = places.flatMap((k) => (card[k]?.prediction ? [card[k]] : []));
    return live.length ? Math.max(...live.map((c) => c.markedAt ?? Infinity)) : Infinity;
  };
  const bingo = Math.min(...lines(n).map(madeAt));
  const full = madeAt([...card.keys()]);
  return {
    marked: card.flatMap(({ prediction, markedAt }, k) =>
      prediction === null ? [freeCell('', k)] : markedAt === null ? [] : [prediction],
    ),
    bingo: bingo < Infinity,
    blackout: full < Infinity,
    bingoAt: stamp(bingo),
    blackoutAt: stamp(full),
  };
}
