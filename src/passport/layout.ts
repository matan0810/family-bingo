/** What is written where on a stamp of each shape. */
import type { StampDesign } from '../../shared/game/stamps';
import { fitTitle, type Fitted, type Measure } from './fit';
import { halfAt, outline, type Shape } from './shapes';

/** The words round a ring, and the circle inside it. */
export const RING = { radius: 75.5, inner: 62 };

type Spot = readonly [y: number, size: number];
/** The heights are of the middle of each. */
interface Plan {
  symbols: Spot;
  title: readonly [top: number, bottom: number];
  /** Round the ring when it is not here. */
  day?: Spot;
  result: Spot;
}
interface Way {
  /** The title in the ink's own colour, or cut out of a band of it. */
  band?: true;
  /** The symbols beside the words, one under the other. */
  side?: true;
  /** For a title that takes one line, and for a longer one. */
  one: Plan;
  more: Plan;
}
const RINGED: Way = {
  one: { symbols: [71, 34], title: [90, 121], result: [132, 13.5] },
  more: { symbols: [60, 23], title: [74, 126], result: [137, 13] },
};
const BESIDE: Plan = { symbols: [100, 42], title: [50, 105], day: [120, 15], result: [138, 13] };
const SIDE: Way = { side: true, one: BESIDE, more: BESIDE };
const WAYS: Readonly<Record<Shape, Way>> = {
  circle: RINGED,
  seal: RINGED,
  octagon: RINGED,
  rect: SIDE,
  ticket: SIDE,
  post: SIDE,
  hexagon: {
    band: true,
    one: { symbols: [62, 40], title: [86, 118], day: [130, 15], result: [148, 13] },
    more: { symbols: [48, 28], title: [68, 120], day: [133, 14], result: [150, 13] },
  },
  shield: {
    band: true,
    one: { symbols: [60, 40], title: [84, 116], day: [130, 15], result: [148, 13] },
    more: { symbols: [48, 28], title: [68, 120], day: [133, 14], result: [150, 13] },
  },
  wide: {
    band: true,
    one: { symbols: [63, 32], title: [84, 112], day: [124, 14], result: [141, 12.5] },
    more: { symbols: [55, 20], title: [71, 119], day: [130, 13], result: [146, 12] },
  },
  oval: {
    one: { symbols: [63, 33], title: [84, 112], day: [123, 14], result: [141, 12.5] },
    more: { symbols: [49, 20], title: [63, 117], day: [127, 13], result: [143, 12] },
  },
  arch: {
    one: { symbols: [68, 42], title: [97, 128], day: [142, 15], result: [160, 13] },
    more: { symbols: [54, 32], title: [76, 131], day: [145, 15], result: [162, 13] },
  },
  triangle: {
    one: { symbols: [80, 32], title: [100, 124], day: [137, 14], result: [154, 13] },
    // The lower, the more room for words.
    more: { symbols: [64, 21], day: [88, 11], title: [96, 147], result: [156, 11.5] },
  },
};
/** The largest letters of a title, and how small one line may get before there are more. */
const MOST = 27;
const SMALL = 0.7;

export const isRinged = (shape: Shape) => WAYS[shape] === RINGED;

export interface Laid extends Plan {
  band: boolean;
  side: boolean;
  /** The middle of what is written, and of the symbols. */
  x: number;
  symbolsX: number;
  fitted: Fitted;
}
/** Where everything of a stamp goes, for this title. */
export function lay({ shape }: Pick<StampDesign, 'shape'>, title: string, width: Measure): Laid {
  const way = WAYS[shape];
  const inside = outline(shape, 14);
  const half = way.side
    ? () => 47
    : isRinged(shape)
      ? (y: number) => Math.sqrt(Math.max(0, (RING.inner - 4) ** 2 - (y - 100) ** 2))
      : (y: number) => halfAt(inside, y) - 2;
  const fit = ({ title: [top, bottom] }: Plan) => {
    const pad = way.band ? 4 : 0;
    return fitTitle(title, { top: top + pad, bottom: bottom - pad, half }, MOST, width);
  };
  const inOne = fit(way.one);
  const long = inOne.lines.length > 1 || inOne.size < MOST * SMALL;
  const inMore = long ? fit(way.more) : inOne;
  const roomier = inMore.size > inOne.size;
  return {
    ...(roomier ? way.more : way.one),
    band: !!way.band,
    side: !!way.side,
    x: way.side ? 72 : 100,
    symbolsX: way.side ? 157 : 100,
    fitted: roomier ? inMore : inOne,
  };
}
