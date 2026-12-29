import { describe, expect, it } from 'vitest';
import { PLAYERS } from '../../tests/fixtures.mjs';
import { byId, deal, ITEMS, range } from '../../tests/items';
import { GOOD, SIZES, type Level } from './config';
import { subjectOf } from './predictions';
import { cardStats, enough } from './preview';

describe('what is told before the cards are made', () => {
  it('shares more cells between cards the more crossings are asked for', () => {
    const shared = (level: Level) =>
      cardStats(
        range(20).map((k) => Object.values(deal(16, level, 1, k + 1))),
        byId,
      ).shared;
    expect(shared(0)).toBeLessThan(shared(1));
    expect(shared(1)).toBeLessThan(shared(2));
  });

  it('counts shared cells and the most about one person', () => {
    const about = (p?: string) => ITEMS.filter((i) => subjectOf(i) === p).map((i) => i.id);
    const [a = '', b = ''] = about(PLAYERS[0]);
    const [c = ''] = about(PLAYERS[1]);
    const [g = ''] = about();
    expect(
      cardStats(
        [
          [
            [a, b, c],
            [a, c, g],
          ],
        ],
        byId,
      ),
    ).toEqual({ shared: 2, top: 1.5 });
  });

  it.each(SIZES)('says whether there are enough predictions for %i', (n) => {
    const N = n * n;
    expect(enough(Math.ceil(GOOD * N), n)).toBe('✅');
    expect(enough(Math.ceil(GOOD * N) - 1, n)).toBe('👌');
    expect(enough(N, n)).toBe('👌');
    expect(enough(N - 1, n)).toBe('❌');
  });
});
