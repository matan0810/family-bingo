/** The landscapes behind the passport's pages, as lines: engraved ridges, one behind the other. */
import { chain } from '../../shared/design';
import type { PassportDesign } from '../../shared/passport';
import { pathOf, sample } from './draw';

export type SceneName = PassportDesign['scene'];
export const PAGE = { width: 340, height: 500 } as const;
const { width: W, height: H } = PAGE;

type Height = (x: number) => number;
interface Ridge {
  color: string;
  /** How high on the page, and how far it goes up and down. */
  y: number;
  rise: number;
}
interface Scene {
  /** From the top down, by day and by night. */
  day: readonly [string, string, string];
  night: readonly [string, string, string];
  land: (ridge: Ridge, k: number) => Height;
  ridges: readonly Ridge[];
}

const four = (seed: number) => {
  const next = chain(seed);
  return [next(), next(), next(), next()] as const;
};
/** Peaks and passes, joined by straight slopes with a little roughness. */
function mountains({ y, rise }: Ridge, k: number): Height {
  const next = chain(k * 77 + 52);
  const points: [number, number][] = [];
  for (let x = -20; x < W + 40;) {
    points.push([x, y - rise * (0.35 + next())]);
    x += 26 + next() * 30;
    points.push([x, y + rise * (0.1 + next() * 0.5)]);
    x += 20 + next() * 26;
  }
  return (x) => {
    const at = Math.max(
      1,
      points.findIndex(([far]) => far > x),
    );
    const [x0, y0] = points[at - 1] ?? [0, y];
    const [x1, y1] = points[at] ?? [W, y];
    const slope = y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    return slope + Math.sin(x * 0.9 + k) * 1.6 + Math.sin(x * 0.37) * 2;
  };
}
const waves = ({ y, rise }: Ridge, k: number): Height => {
  const [a, b] = four(k * 77 + 52);
  return (x) =>
    y +
    Math.sin(x / (16 + k * 4) + a * 6) * rise * 0.45 +
    Math.sin(x / (37 + k * 5) + b * 6) * rise * 0.55;
};
const dunes = ({ y, rise }: Ridge, k: number): Height => {
  const [a, b] = four(k * 77 + 52);
  return (x) =>
    y -
    Math.abs(Math.sin(x / (95 + k * 14) + a * 3)) * rise +
    Math.sin(x / 50 + b * 6) * rise * 0.2;
};
const hills = ({ y, rise }: Ridge, k: number): Height => {
  const [a, b] = four(k * 77 + 52);
  return (x) => y + Math.sin(x / 60 + a * 6) * rise * 0.5 + Math.sin(x / 23 + b * 6) * rise * 0.2;
};

const ridges = (...all: [color: string, y: number, rise: number][]): Ridge[] =>
  all.map(([color, y, rise]) => ({ color, y, rise }));
export const SCENES: Readonly<Record<SceneName, Scene>> = {
  mountains: {
    day: ['#fdf3e3', '#f7d9c4', '#cfe3e6'],
    night: ['#141a3a', '#2a2c5c', '#46508a'],
    land: mountains,
    ridges: ridges(
      ['#8fb0c4', 290, 70],
      ['#6f97a8', 335, 60],
      ['#4d8478', 385, 42],
      ['#2f6b58', 430, 28],
    ),
  },
  sea: {
    day: ['#fff4e0', '#ffd9b8', '#bfe3ea'],
    night: ['#0f1b3d', '#1f3566', '#3a6a93'],
    land: waves,
    ridges: ridges(
      ['#9cc7d6', 330, 8],
      ['#62aabf', 360, 9],
      ['#338ba6', 395, 10],
      ['#1c6d8c', 435, 11],
    ),
  },
  desert: {
    day: ['#fff1dc', '#ffd3a6', '#f5b48f'],
    night: ['#1b1638', '#452a5a', '#8a4b62'],
    land: dunes,
    ridges: ridges(
      ['#eab27c', 310, 34],
      ['#dc9560', 350, 34],
      ['#c67645', 395, 30],
      ['#a65a35', 440, 20],
    ),
  },
  forest: {
    day: ['#f3f6e2', '#d9ebc9', '#b7d9c6'],
    night: ['#0e1f2c', '#1b3a44', '#2f5f5a'],
    land: hills,
    ridges: ridges(
      ['#a3c4a2', 300, 34],
      ['#74a57f', 340, 30],
      ['#45805f', 385, 24],
      ['#27604a', 430, 18],
    ),
  },
};

/** Fir trees along a ridge, nearer ones larger. */
function trees(height: Height, k: number) {
  const next = chain(k * 5);
  let path = '';
  for (let x = -5; x < W + 10; x += 9 + next() * 13 - (k - 1)) {
    const z = (12 + next() * 14) * (1 + (k - 1) * 0.28);
    const half = (by: number) => (z * by).toFixed(1);
    path +=
      `M${x.toFixed(1)} ${(height(x) + 4 - z).toFixed(1)}l${half(0.3)} ${half(0.45)}h-${half(0.13)}` +
      `l${half(0.24)} ${half(0.55)}h-${half(0.82)}l${half(0.24)} -${half(0.55)}h-${half(0.13)}Z`;
  }
  return path;
}

function drawn(name: SceneName) {
  const { land, ridges: all } = SCENES[name];
  return all.map((ridge, at) => {
    const height = land(ridge, at + 1);
    const top = pathOf(sample(170, (part) => [part * W, height(part * W)]));
    // Each line under it is a little lower and a little flatter.
    const lines = Array.from({ length: 15 }, (_, k) => {
      const down = k + 1;
      return pathOf(
        sample(110, (part) => {
          const x = part * W;
          const flat = ((ridge.y + ridge.rise * 0.2) * down) / 40;
          return [x, height(x) * (1 - down / 40) + flat + down * (3.2 + at * 0.8)];
        }),
      );
    }).join('');
    return {
      color: ridge.color,
      height,
      top,
      area: `${top}L${W} ${H}L0 ${H}Z`,
      lines,
      trees: name === 'forest' ? trees(height, at + 1) : '',
    };
  });
}
const made = new Map<SceneName, ReturnType<typeof drawn>>();
/** The ridges of a scene, drawn once. */
export function ridgesOf(name: SceneName) {
  const known = made.get(name) ?? drawn(name);
  made.set(name, known);
  return known;
}

/** The paper's own wavy lines. */
export const PAPER_LINES = Array.from({ length: 34 }, (_, k) =>
  pathOf(
    sample(90, (part) => [
      part * W,
      (k * H) / 33 + Math.sin(part * 22 + k * 0.55) * 5 + Math.sin(part * 9 - k * 0.3) * 4,
    ]),
  ),
).join('');

const star = chain(9);
export const STARS = Array.from({ length: 70 }, () => ({
  x: star() * W,
  y: star() * 290,
  r: 0.4 + star() * 1.1,
  opacity: 0.35 + star() * 0.6,
}));
