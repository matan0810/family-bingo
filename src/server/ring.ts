export interface RingLetter {
  letter: string;
  x: number;
  y: number;
  /** Degrees. */
  turn: number;
}

/** Halfway between the stamp's rings, whose middle is 100, 100. */
const RADIUS = 77;

/**
 * Letters round a stamp's ring, each set by itself: browsers do not agree on Hebrew along a path.
 * Along the top, or along the bottom and still upright. `step` is the degrees between two.
 */
export function ring(
  text: string,
  { step, rtl = false, bottom = false }: { step: number; rtl?: boolean; bottom?: boolean },
): RingLetter[] {
  const letters = [...text];
  return letters.map((letter, k) => {
    const along = (k - (letters.length - 1) / 2) * step * (rtl ? -1 : 1);
    const angle = bottom ? 180 - along : along;
    const place = (n: number) => Math.round((100 + RADIUS * n) * 10) / 10;
    return {
      letter,
      x: place(Math.sin((angle * Math.PI) / 180)),
      y: place(-Math.cos((angle * Math.PI) / 180)),
      turn: bottom ? -along : along,
    };
  });
}
