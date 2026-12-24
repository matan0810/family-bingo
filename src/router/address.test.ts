import { expect, it } from 'vitest';
import { readRoute } from './address';

it('splits an address into its path and its query', () => {
  for (const home of ['', '#', '#/']) expect(readRoute(home).parts).toEqual([]);
  const { parts, params } = readRoute('#/a/b.c?x=/d?e&y=1');
  expect(parts).toEqual(['a', 'b.c']);
  expect(params.get('x')).toBe('/d?e');
  expect(params.get('y')).toBe('1');
});
