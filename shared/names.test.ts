import { expect, it } from 'vitest';
import { LIMITS } from './limits';
import { freeName } from './names';

it('keeps a free name, and numbers one that is taken, however it is written', () => {
  expect(freeName('Dana', ['Noa'])).toBe('Dana');
  expect(freeName('Dana', ['dana'])).toBe('Dana 2');
  expect(freeName('Dana', ['Dana', 'Dana 2'])).toBe('Dana 3');
});

it('never makes one longer than a name may be', () => {
  const long = 'a'.repeat(LIMITS.name);
  const next = freeName(long, [long]);
  expect(next).toHaveLength(LIMITS.name);
  expect(next).toMatch(/ 2$/);
});
