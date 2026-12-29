import { describe, expect, it } from 'vitest';
import { PLAYERS, ROLE } from '../../tests/fixtures.mjs';
import { ITEMS } from '../../tests/items';
import { isActive, mayRate } from './predictions';

describe('who is in a prediction', () => {
  it('leaves out predictions by or about removed players', () => {
    const rest = PLAYERS.filter((p) => p !== ROLE.removed);
    for (const i of ITEMS)
      expect(isActive(i, rest)).toBe(![i.author, ...i.about].includes(ROLE.removed));
    expect(ITEMS.every((i) => isActive(i, PLAYERS))).toBe(true);
  });

  it('nobody rates what is by them, about them, or where they are involved', () => {
    for (const i of ITEMS)
      for (const p of PLAYERS) expect(mayRate(i, p)).toBe(![i.author, ...i.about].includes(p));
  });
});
