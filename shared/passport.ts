import { designs } from './design.ts';

/** How a person's passport may look, everywhere they sign in. */
export const PASSPORTS = designs({
  cover: ['burgundy', 'navy', 'forest', 'night', 'teal', 'terra', 'plum', 'ivory'],
  foil: ['gold', 'silver', 'rose', 'holo'],
  emblem: ['compass', 'globe', 'van', 'peaks', 'dice', 'tent'],
  scene: ['mountains', 'sea', 'desert', 'forest'],
});
export type PassportDesign = ReturnType<typeof PASSPORTS.random>;
