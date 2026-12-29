/** The outlines of the stamps, in a square of 200, each the same on both sides of its middle. */
import type { StampDesign } from '../../shared/game/stamps';
import { sample, type Point } from './draw';

export type Shape = StampDesign['shape'];
const TURN = 2 * Math.PI;

const ellipse = (rx: number, ry: number, wave = 0) =>
  sample(wave ? 440 : 96, (part) => {
    const a = part * TURN;
    const more = wave * Math.cos(a * 22);
    return [100 + (rx + more) * Math.sin(a), 100 - (ry + more) * Math.cos(a)];
  });
const polygon = (sides: number, r: number, turn = 0): Point[] =>
  Array.from({ length: sides }, (_, k) => {
    const a = (k / sides) * TURN + turn;
    return [100 + r * Math.sin(a), 100 - r * Math.cos(a)];
  });
/** Part of a circle, from one angle to another, clockwise from the top. */
const arc = (x: number, y: number, r: number, from: number, to: number) =>
  sample(12, (part) => {
    const a = from + (to - from) * part;
    return [x + r * Math.sin(a), y - r * Math.cos(a)];
  });
const curve = ([x0, y0]: Point, [x1, y1]: Point, [x2, y2]: Point) =>
  sample(16, (p) => [
    (1 - p) ** 2 * x0 + 2 * p * (1 - p) * x1 + p ** 2 * x2,
    (1 - p) ** 2 * y0 + 2 * p * (1 - p) * y1 + p ** 2 * y2,
  ]);
/** The right half, from the top down, and the same on the left. */
const mirrored = (right: Point[]): Point[] => [
  ...right,
  ...right.toReversed().map(([x, y]): Point => [200 - x, y]),
];
const Q = TURN / 4;

/** Round bites along a stamp's side, as of a stamp torn from its sheet. */
function perforated(): Point[] {
  const [left, top, right, bottom, bite] = [12, 26, 188, 174, 4.5] as const;
  const bites = (length: number, count: number) =>
    Array.from({ length: count }, (_, k) => (length * (k + 0.5)) / count);
  return [
    [left, top],
    ...bites(right - left, 11).flatMap((x) => arc(left + x, top, bite, -Q, -3 * Q)),
    [right, top],
    ...bites(bottom - top, 9).flatMap((y) => arc(right, top + y, bite, 0, -2 * Q)),
    [right, bottom],
    ...bites(right - left, 11).flatMap((x) => arc(right - x, bottom, bite, Q, -Q)),
    [left, bottom],
    ...bites(bottom - top, 9).flatMap((y) => arc(left, bottom - y, bite, 2 * Q, 0)),
  ];
}

/** The outline `inset` inside the outermost one. The edge of the seal and of the post stamp is plain further in. */
export function outline(shape: Shape, inset: number): Point[] {
  const i = inset;
  switch (shape) {
    case 'circle':
      return ellipse(96 - i, 96 - i);
    case 'seal':
      return i < 7 ? ellipse(93 - i, 93 - i, 4) : ellipse(94 - i, 94 - i);
    case 'oval':
      return ellipse(98 - i, 74 - i);
    case 'octagon':
      return polygon(8, 102 - i * 1.08, TURN / 16);
    case 'hexagon':
      return polygon(6, 99 - i * 1.15);
    case 'wide':
      return mirrored([
        [154 - i * 0.6, 34 + i],
        [194 - i * 1.15, 100],
        [154 - i * 0.6, 166 - i],
      ]);
    case 'rect':
      return mirrored([
        ...arc(182 - i / 2, 48 + i / 2, 12 - i / 2, 0, Q),
        ...arc(182 - i / 2, 152 - i / 2, 12 - i / 2, Q, 2 * Q),
      ]);
    case 'ticket':
      return mirrored([
        [194 - i, 40 + i],
        ...arc(194, 100, 16 + i * 0.6, 0, -2 * Q).filter(([x]) => x < 194 - i),
        [194 - i, 160 - i],
      ]);
    case 'post':
      return i < 5
        ? perforated()
        : mirrored([
            [186 - i * 0.7, 28 + i * 0.7],
            [186 - i * 0.7, 172 - i * 0.7],
          ]);
    case 'shield':
      return mirrored([
        ...curve([100, 6 + i], [140, 24 + i], [180 - i, 22 + i]),
        ...curve([180 - i, 100], [180 - i, 160 - i], [100, 196 - i * 1.2]),
      ]);
    case 'arch':
      return mirrored([...arc(100, 88, 80 - i, 0, Q), [180 - i, 188 - i]]);
    case 'triangle':
      return mirrored([
        ...curve([100, 11 + i * 2], [103, 11 + i * 2], [107, 20 + i * 2]),
        ...curve([193 - i * 1.75, 164 - i], [197 - i * 1.7, 174 - i], [186 - i * 1.6, 174 - i]),
      ]);
  }
}

/** How far a line of text at `y` may go to each side of the middle. */
export function halfAt(points: readonly Point[], y: number): number {
  let least = 0;
  let found = false;
  for (const [k, [x0, y0]] of points.entries()) {
    const [x1, y1] = points[(k + 1) % points.length] ?? [x0, y0];
    if (y0 <= y === y1 <= y) continue;
    const far = Math.abs(x0 + ((x1 - x0) * (y - y0)) / (y1 - y0) - 100);
    if (!found || far < least) least = far;
    found = true;
  }
  return least;
}
