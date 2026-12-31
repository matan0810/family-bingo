import { describe, expect, it } from 'vitest';
import { STAMPS } from '../../shared/game/stamps';
import { MAX_LENGTH } from '../../shared/game/config';
import { fitTitle, ring } from './fit';
import { isRinged, lay } from './layout';
import { halfAt, outline } from './shapes';

const SHAPES = STAMPS.lists.shape;
/** Every letter as wide as a wide one of the widest typeface. */
const width = (text: string) => Array.from(text).length * 0.62;
const TITLES = [
  'אב',
  'סוף שבוע בצפון',
  'הטיול הגדול של כל המשפחה לצפון הרחוק',
  'א'.repeat(MAX_LENGTH.title),
  'אבג דהו '.repeat(5).trim(),
];

describe.each(SHAPES)('a stamp of the shape %s', (shape) => {
  it('is the same on both sides, and each line of its frame is inside the one before', () => {
    const [outer, inner] = [outline(shape, 3), outline(shape, 14)];
    for (const [x, y] of outer) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
      expect(Math.max(x, y)).toBeLessThanOrEqual(200);
      expect(outer.some(([a, b]) => Math.hypot(200 - x - a, y - b) < 0.6)).toBe(true);
    }
    for (let y = 60; y <= 150; y += 10)
      expect(halfAt(inner, y)).toBeLessThan(halfAt(outer, y) + 0.01);
  });

  it.each(TITLES)('holds its title, large enough to read: %s', (title) => {
    const { fitted, title: room, band } = lay({ shape }, title, width);
    expect(
      fitted.lines
        .map((line) => line.text)
        .join('')
        .replaceAll(' ', ''),
    ).toBe(title.replaceAll(' ', ''));
    // One word of forty letters is no real title.
    expect(fitted.size).toBeGreaterThan(title.includes(' ') ? 9.5 : 8);
    const edge = outline(shape, isRinged(shape) ? 37 : 13);
    for (const { text, y } of fitted.lines) {
      const half = (width(text) * fitted.size) / 2;
      const tall = fitted.size * 0.37;
      if (!['rect', 'ticket', 'post'].includes(shape))
        for (const at of [y - tall, y + tall]) expect(half).toBeLessThan(halfAt(edge, at) + 1);
      expect(y - tall).toBeGreaterThan(room[0] - (band ? 0 : 1));
      expect(y + tall).toBeLessThan(room[1] + (band ? 0 : 1));
    }
  });
});

it('keeps a short title in one line, and parts a long one where it is the largest', () => {
  const room = { top: 0, bottom: 60, half: () => 50 };
  expect(fitTitle('אב גד', room, 27, width).lines).toHaveLength(1);
  const long = fitTitle('one two three four five six', room, 27, width);
  expect(long.lines.length).toBeGreaterThan(1);
  expect(long.lines.map((line) => line.text).join(' ')).toBe('one two three four five six');
});

it('sets the letters of a ring by their widths, in the direction they are read', () => {
  const letters = ring('אבג', [10, 10, 10], { radius: 75, rtl: true });
  const [first, middle, last] = letters;
  expect(first?.x).toBeGreaterThan(100);
  expect(middle).toMatchObject({ letter: 'ב', x: 100, y: 25 });
  expect(last?.x).toBeLessThan(100);
  const below = ring('123', [10, 10, 10], { radius: 75, bottom: true });
  expect(below[0]?.x).toBeLessThan(100);
  expect(below[1]?.y).toBeCloseTo(175);
});
