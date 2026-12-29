import { expect, it } from 'vitest';
import { STAMPS } from './game/stamps';
import { PASSPORTS } from './passport';

const KINDS = [
  ['a stamp', STAMPS],
  ['a passport', PASSPORTS],
] as const;

it.each(KINDS)('%s comes back from storage as it was', (_, kind) => {
  for (let k = 0; k < 50; k++) {
    const design = kind.random();
    expect(kind.of(kind.write(design as never), 'other')).toEqual(design);
    expect(kind.of(design, 'other')).toEqual(design);
  }
});

it.each(KINDS)('%s nobody designed looks the same each time, and unlike another', (_, kind) => {
  const looks = Array.from({ length: 40 }, (_, k) => JSON.stringify(kind.of('', `id${k}`)));
  expect(looks).toEqual(looks.map((_, k) => JSON.stringify(kind.of('', `id${k}`))));
  expect(new Set(looks).size).toBeGreaterThan(30);
  for (const bad of ['circle', 'x y z w', null, { shape: 'circle' }, 'a b c d e'])
    expect(JSON.stringify(kind.of(bad, 'id0'))).toBe(looks[0]);
});

it('takes exactly one of each list from a request', () => {
  const good = STAMPS.random();
  expect(STAMPS.read(good, '')).toEqual(good);
  for (const bad of [{ ...good, ink: 'gold' }, { ...good, more: 1 }, { shape: 'circle' }, null])
    expect(() => STAMPS.read(bad, '')).toThrow();
});

it('every value of the lists comes up by chance', () => {
  const seen = new Set(Array.from({ length: 600 }, () => STAMPS.random()).flatMap(Object.values));
  expect(seen.size).toBe(Object.values(STAMPS.lists).flat().length);
});
