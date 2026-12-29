import { describe, expect, it } from 'vitest';
import { byTime } from './times';

describe('order by time', () => {
  it('puts the earliest first, and a time still on its way last', () => {
    const at = (seconds: number | null) => ({ at: seconds === null ? null : { seconds } });
    const list = [at(null), at(5), at(null), at(2)];
    expect([...list].sort(byTime)).toEqual([at(2), at(5), at(null), at(null)]);
    expect([...list].sort((a, b) => byTime(b, a))).toEqual([at(null), at(null), at(5), at(2)]);
  });
});
