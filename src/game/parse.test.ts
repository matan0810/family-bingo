import { describe, expect, it } from 'vitest';
import {
  parseConfig,
  parseGame,
  parseItem,
  parseMarks,
  parsePast,
  parseRating,
  parseRecord,
} from './parse';

const JUNK: unknown[] = [
  undefined,
  null,
  7,
  'text',
  [],
  [1],
  { players: 'x', cards: 5, at: 'now' },
];

describe('what comes from outside', () => {
  it('never throws, whatever it is', () => {
    for (const v of JUNK) {
      expect(parseConfig(v)).toBeNull();
      expect(parseItem('i', v)).toBeNull();
      expect(parseRating(v)).toBeNull();
      expect(parseGame(v)).toEqual({ status: 'entry', cards: {} });
      expect(parseMarks(v).marked).toEqual([]);
      expect(parsePast('h', v).results).toEqual([]);
    }
  });

  it("reads the first version's single name, a list, and a general event", () => {
    const about = (v: unknown) => parseItem('i', { author: 'a', about: v })?.about;
    expect(about('b')).toEqual(['b']);
    expect(about(['b', 'c'])).toEqual(['b', 'c']);
    expect(about([])).toEqual([]);
    expect(about(undefined)).toEqual([]);
  });

  it('keeps the very time object, which the rules compare when it is written back', () => {
    const at = { seconds: 5, nanoseconds: 1 };
    expect(parseMarks({ bingoAt: at }).bingoAt).toBe(at);
    expect(parseGame({ status: 'play', at }).at).toBe(at);
  });

  it('leaves missing fields out, since an undefined one cannot be written', () => {
    expect(Object.keys(parseGame({ status: 'play', size: 'big', win: 'never' }))).toEqual([
      'status',
      'cards',
    ]);
  });

  it('drops only the values of a record that make no sense', () => {
    const keep = (v: unknown) => (typeof v === 'string' ? v : null);
    expect(parseRecord({ a: 'x', b: 1 }, keep)).toEqual({ a: 'x' });
  });
});
