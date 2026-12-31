/** How wide a text is at the size of 1. */
export type Measure = (text: string) => number;
interface Line {
  text: string;
  y: number;
}
export interface Fitted {
  lines: Line[];
  size: number;
}
/** Where a title may be: between two heights, as wide as `half` says at each height. */
export interface Room {
  top: number;
  bottom: number;
  half: (y: number) => number;
}

/** From one line's middle to the next one's, and how much of a line its letters take. */
const LEADING = 1.02;
const LETTERS = 0.74;
const MOST_LINES = 3;
const LONGEST_WORD = 14;

/** Every way to part the words into so many lines. */
function* partings(words: readonly string[], lines: number): Generator<string[]> {
  if (lines === 1) {
    yield [words.join(' ')];
    return;
  }
  for (let k = 1; k <= words.length - lines + 1; k++)
    for (const rest of partings(words.slice(k), lines - 1))
      yield [words.slice(0, k).join(' '), ...rest];
}
/** A word no line would hold is cut. */
const cut = (word: string) => {
  const letters = Array.from(word);
  return letters.length <= LONGEST_WORD
    ? [word]
    : Array.from({ length: Math.ceil(letters.length / LONGEST_WORD) }, (_, k) =>
        letters.slice(k * LONGEST_WORD, (k + 1) * LONGEST_WORD).join(''),
      );
};

/** The title in one to three lines, by whichever lets it be the largest, up to `most`. */
export function fitTitle(
  title: string,
  { top, bottom, half }: Room,
  most: number,
  width: Measure,
): Fitted {
  const words = title.split(/\s+/).filter(Boolean).flatMap(cut);
  const middle = (top + bottom) / 2;
  let best: Fitted = { lines: [], size: 0 };
  for (let count = 1; count <= Math.min(MOST_LINES, words.length); count++) {
    const tallest = Math.min(most, (bottom - top) / ((count - 1) * LEADING + LETTERS));
    for (const texts of partings(words, count)) {
      // Lines nearer each other have other widths, so the size is found in a few steps.
      let size = tallest;
      const yOf = (k: number) => middle + (k - (count - 1) / 2) * LEADING * size;
      for (let step = 0; step < 3; step++) {
        const fits = texts.map((text, k) => {
          const edge = (LETTERS / 2) * size;
          const room = 2 * Math.min(half(yOf(k) - edge), half(yOf(k) + edge));
          return room / Math.max(width(text), 0.01);
        });
        size = Math.min(size, ...fits);
      }
      // A line more is worth it only for letters clearly larger.
      if (size > best.size * (best.lines.length < count ? 1.12 : 1))
        best = { size, lines: texts.map((text, k) => ({ text, y: yOf(k) })) };
    }
  }
  return best;
}

export interface RingLetter {
  letter: string;
  x: number;
  y: number;
  /** Degrees. */
  turn: number;
}
/**
 * Letters round a stamp's ring, each set by itself: browsers do not agree on Hebrew along a path.
 * Along the top, or along the bottom and still upright. `widths` are the letters' own.
 */
export function ring(
  text: string,
  widths: readonly number[],
  { radius, rtl = false, bottom = false }: { radius: number; rtl?: boolean; bottom?: boolean },
): RingLetter[] {
  const total = widths.reduce((sum, w) => sum + w, 0);
  let at = -total / 2;
  return Array.from(text, (letter, k) => {
    const width = widths[k] ?? 0;
    const along = ((at + width / 2) / radius) * (rtl ? -1 : 1);
    at += width;
    const angle = bottom ? Math.PI - along : along;
    return {
      letter,
      x: 100 + radius * Math.sin(angle),
      y: 100 - radius * Math.cos(angle),
      turn: ((bottom ? -along : along) * 180) / Math.PI,
    };
  });
}
