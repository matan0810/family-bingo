import { designs } from '../design.ts';

/** How a game's stamp may look: the same for all its players, but for the place. */
export const STAMPS = designs({
  shape: [
    'circle',
    'seal',
    'oval',
    'octagon',
    'hexagon',
    'wide',
    'rect',
    'ticket',
    'post',
    'shield',
    'arch',
    'triangle',
  ],
  ink: ['blue', 'red', 'green', 'purple', 'orange', 'teal', 'black', 'pink'],
  font: ['secular', 'suez', 'karantina', 'amatic', 'frank', 'fredoka'],
  border: ['solid', 'double', 'dots', 'dash', 'thick'],
});
export type StampDesign = ReturnType<typeof STAMPS.random>;
