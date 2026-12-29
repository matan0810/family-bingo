export type Point = readonly [x: number, y: number];
const round = (n: number) => Math.round(n * 10) / 10;

/** The points as an SVG path. */
export const pathOf = (points: readonly Point[], closed = false) =>
  `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}${closed ? 'Z' : ''}`;

/** The points of `at` for `steps` even parts of 0 to 1. */
export const sample = (steps: number, at: (part: number) => Point): Point[] =>
  Array.from({ length: steps + 1 }, (_, k) => at(k / steps));

const TURN = 2 * Math.PI;
/** The fine woven rose of banknotes: the same wavy ring, turned a little each time. */
export function rosette(
  [x, y]: Point,
  radius: number,
  petals: number,
  waves: number,
  rings: number,
) {
  return Array.from({ length: rings }, (_, k) => {
    const shift = ((k / rings) * TURN) / petals;
    return pathOf(
      sample(360, (part) => {
        const a = part * TURN;
        const far =
          radius *
          (0.68 +
            0.22 * Math.sin(petals * (a + shift)) +
            0.1 * Math.cos(waves * a - petals * shift));
        return [x + far * Math.cos(a), y + far * Math.sin(a)];
      }),
      true,
    );
  }).join('');
}
