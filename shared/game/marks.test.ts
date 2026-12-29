import { describe, expect, it } from 'vitest';
import { marksOf, type CardCell } from './marks';

/** A 2×2 card: each cell's time, none for one not marked, `gone` for a deleted prediction. */
const card = (...times: (number | null | 'gone')[]): CardCell[] =>
  times.map((at, k) =>
    at === 'gone' ? { prediction: null, markedAt: 1 } : { prediction: `p${k}`, markedAt: at },
  );
const ms = (at: { seconds: number } | null) => at && at.seconds * 1000;

describe('what the marks come to', () => {
  it('has no bingo before a line is whole', () => {
    expect(marksOf(card(5000, null, null, null), 2)).toEqual({
      marked: ['p0'],
      bingo: false,
      blackout: false,
      bingoAt: null,
      blackoutAt: null,
    });
  });

  it('times the bingo by the last mark of the first line, whatever came after', () => {
    const marks = marksOf(card(5000, 9000, 7000, null), 2);
    expect([marks.bingo, ms(marks.bingoAt), marks.blackout]).toEqual([true, 7000, false]);
    const full = marksOf(card(5000, 9000, 7000, 12_000), 2);
    expect([ms(full.bingoAt), ms(full.blackoutAt)]).toEqual([7000, 12_000]);
  });

  it('takes a cell whose prediction was deleted as marked, and asks nothing of it', () => {
    const marks = marksOf(card(5000, 'gone', null, null), 2);
    expect(marks.marked).toHaveLength(2);
    expect(ms(marks.bingoAt)).toBe(5000);
    expect(marksOf(card('gone', 'gone', null, null), 2).bingo).toBe(false);
  });
});
