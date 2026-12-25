import { expect, it } from 'vitest';
import { alpha, mix } from './colors';

it('mixes two colours by a part of the first, short names too', () => {
  expect(mix('#ff0000', '#fff', 1)).toBe('rgb(255 0 0)');
  expect(mix('#ff0000', '#fff', 0)).toBe('rgb(255 255 255)');
  expect(mix('#000', '#ffffff', 0.5)).toBe('rgb(128 128 128)');
});
it('sees through a colour, and takes what is none for black', () => {
  expect(alpha('#0a141e', 0.4)).toBe('rgb(10 20 30 / 0.4)');
  expect(alpha('nonsense', 1)).toBe('rgb(0 0 0 / 1)');
});
