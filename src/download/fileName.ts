/** A file's name from what people typed: no folders, no hidden type, no control characters. */
export const fileName = (title: string, day: string, type: 'xlsx' | 'json') =>
  `${
    title
      .replace(/\p{Variation_Selector}|[^\p{L}\p{N}\p{M} _-]/gu, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'bingo'
  }_${day}.${type}`;
