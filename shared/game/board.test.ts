import { describe, expect, it } from 'vitest';
import { cardFor, ROLE } from '../../tests/fixtures.mjs';
import { ITEMS, range } from '../../tests/items';
import { bingoCells, freeCell, isBlackout, lines } from './board';
import { SIZES } from './config';

describe('lines and bingos', () => {
  it.each(SIZES)('has every row, column and both diagonals of %i', (n) => {
    const all = lines(n);
    expect(new Set(all.map(String)).size).toBe(2 * n + 2);
    for (const line of all) {
      expect(new Set(line).size).toBe(n);
      expect(line.every((k) => k >= 0 && k < n * n)).toBe(true);
    }
  });

  it.each(SIZES)('knows a bingo and a full card of %i', (n) => {
    const card = cardFor(ROLE.owner, n);
    const cells = range(n).map((k) => k * n + k);
    const diagonal = card.filter((_, k) => cells.includes(k));
    expect([...bingoCells(card, new Set(diagonal), n)].sort((a, b) => a - b)).toEqual(cells);
    expect(bingoCells(card, new Set(diagonal.slice(1)), n).size).toBe(0);
    expect(isBlackout(card, new Set(card))).toBe(true);
    expect(isBlackout(card, new Set(card.slice(1)))).toBe(false);
    expect(isBlackout([], new Set())).toBe(false);
  });

  it('a line, or a card, of free cells alone is nobody’s bingo', () => {
    const free = range(9).map((k) => freeCell('someone', k));
    const card = [...free.slice(0, 3), ...ITEMS.slice(0, 6).map((i) => i.id)];
    expect(bingoCells(card, new Set(free), 3).size).toBe(0);
    expect(isBlackout(free, new Set(free))).toBe(false);
    // With one mark of mine in it, it is.
    const [, , , mine = ''] = card;
    const mixed = [mine, ...free.slice(1)];
    expect([...bingoCells(mixed, new Set(mixed), 3)]).toContain(0);
  });
});
