import type { PassportDesign } from '../../shared/passport';
import { pathOf, sample } from './draw';

/** The leather. */
export const LEATHER: Readonly<Record<PassportDesign['cover'], string>> = {
  burgundy: '#741a2b',
  navy: '#16285a',
  forest: '#154a37',
  night: '#23212b',
  teal: '#0b6570',
  terra: '#b4532a',
  plum: '#54245f',
  ivory: '#e8dcc4',
};
type Foil = readonly [string, string, string, string, string];
const FOILS: Readonly<Record<PassportDesign['foil'], Foil>> = {
  gold: ['#8a5a14', '#f7dc8b', '#c18a2c', '#fff1b8', '#a8701d'],
  silver: ['#6f7885', '#f4f7fb', '#a3adba', '#ffffff', '#7c8693'],
  rose: ['#9a4a3c', '#ffd9c9', '#cf7f6b', '#ffece2', '#a85848'],
  holo: ['#7fe3ff', '#ffb3ec', '#fff3a6', '#a9ffcf', '#b6a8ff'],
};
const darker = (color: string) =>
  `#${[1, 3, 5]
    .map((at) =>
      Math.round(parseInt(color.slice(at, at + 2), 16) * 0.55)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/** The foil's shine, from one corner to the other: darker on the light leather, to be seen on it. */
export const foilOf = ({ foil, cover }: Pick<PassportDesign, 'foil' | 'cover'>): string[] =>
  cover === 'ivory' ? FOILS[foil].map(darker) : [...FOILS[foil]];

export const COVER = { width: 300, height: 441 } as const;
const { width: W, height: H } = COVER;

/** The two waves that twist round each other along the frame. */
export const TWIST = [0, Math.PI]
  .flatMap((shift) =>
    (
      [
        [30, 24, W - 30, 24, 16],
        [30, H - 24, W - 30, H - 24, 16],
        [24, 30, 24, H - 30, 25],
        [W - 24, 30, W - 24, H - 30, 25],
      ] as const
    ).map(([x0, y0, x1, y1, times]) =>
      pathOf(
        sample(200, (part) => {
          const swing = Math.sin(part * times * 2 * Math.PI + shift) * 3.6;
          const [x, y] = [x0 + (x1 - x0) * part, y0 + (y1 - y0) * part];
          return x0 === x1 ? [x + swing, y] : [x, y + swing];
        }),
      ),
    ),
  )
  .join('');
