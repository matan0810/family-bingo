import { expect, it } from 'vitest';
import { readChoice } from './theme';

it('takes light and dark for a choice, and anything else for none', () => {
  expect(readChoice('dark')).toBe('dark');
  expect(readChoice('light')).toBe('light');
  for (const other of [null, '', '"dark"', 'blue']) expect(readChoice(other)).toBeNull();
});
