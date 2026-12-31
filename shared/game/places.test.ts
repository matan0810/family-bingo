import { describe, expect, it } from 'vitest';
import { scoreRows } from './places';

const at = (seconds: number) => ({ seconds });

describe('places', () => {
  it('places by a full card, marks, then bingo; or by the first line; ties share', () => {
    const full = ['x', 'y', 'z'];
    const marks = {
      a: { marked: ['x'] },
      b: { marked: full, blackout: true, blackoutAt: at(20), bingo: true, bingoAt: at(5) },
      c: { marked: full, blackout: true, blackoutAt: at(10), bingo: true, bingoAt: at(9) },
      d: { marked: ['x', 'y'], bingo: true, bingoAt: at(8) },
      e: { marked: ['x', 'y'], bingo: true, bingoAt: at(3) },
      f: { marked: ['x'] },
    };
    const places = (win?: 'full' | 'line') =>
      scoreRows(Object.keys(marks), marks, win)
        .map((r) => `${r.p}${r.place}`)
        .join(' ');
    expect(places()).toBe('c1 b2 e3 d4 a5 f5');
    expect(places('full')).toBe(places());
    expect(places('line')).toBe('e1 b2 d3 c4 a5 f5');
  });

  it('puts a bingo whose time is still on its way after those with a time', () => {
    const marks = {
      a: { marked: ['x'], bingo: true, bingoAt: null },
      b: { marked: ['x'], bingo: true, bingoAt: at(50) },
    };
    expect(scoreRows(['a', 'b'], marks, 'line').map((r) => r.p)).toEqual(['b', 'a']);
  });
});
