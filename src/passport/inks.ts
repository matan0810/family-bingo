import type { StampDesign } from '../../shared/game/stamps';

type Rgb = readonly [number, number, number];
/** Dark enough to read on the passport's paper. */
const INKS: Readonly<Record<StampDesign['ink'], Rgb>> = {
  blue: [31, 63, 152],
  red: [168, 28, 52],
  green: [23, 106, 75],
  purple: [95, 44, 140],
  orange: [178, 80, 12],
  teal: [13, 109, 130],
  black: [35, 34, 46],
  pink: [176, 32, 110],
};
export const inkColor = (ink: StampDesign['ink']) => `rgb(${INKS[ink].join(' ')})`;
/** Of an emoji, only how dark it is stays, as ink. */
export const inkMatrix = (ink: StampDesign['ink']) =>
  `${INKS[ink].map((c) => `0 0 0 0 ${c / 255}`).join(' ')} -.75 -1.05 -.45 2.2 0`;
