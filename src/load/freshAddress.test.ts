import { expect, it } from 'vitest';
import { freshAddress } from './freshAddress';

const SITE = 'https://site.test';
const failed = (address: string) =>
  new TypeError(`Failed to fetch dynamically imported module: ${address}`);

it('asks for the same file at an address the browser has not given up on', () => {
  const file = `${SITE}/project/assets/Admin-x1.js`;
  expect(freshAddress(failed(file), SITE, 1)).toBe(`${file}?again=1`);
  expect(freshAddress(failed(`${file}?again=1`), SITE, 2)).toBe(`${file}?again=2`);
});

it('takes no address from anywhere else', () => {
  expect(freshAddress(failed('https://other.test/a.js'), SITE, 1)).toBeNull();
  expect(freshAddress(new Error('Unable to preload CSS'), SITE, 1)).toBeNull();
  expect(freshAddress(null, SITE, 1)).toBeNull();
});
