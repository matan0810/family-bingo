/** How far a card is dragged, in pixels, for each number of stars; the other way, for none. */
const PULL = [40, 95, 150];
const DULL = -50;

/** The stars a card dragged this far would get; null while it is not far enough. */
export const starsAt = (x: number): number | null =>
  x < DULL ? 0 : PULL.filter((from) => x > from).length || null;
