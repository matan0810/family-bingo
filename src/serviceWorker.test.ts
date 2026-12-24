import { expect, it } from 'vitest';
import { allowedScript } from './serviceWorker';

it('lets only the site’s own service worker load', () => {
  expect(allowedScript('/family-bingo/sw.js', '/family-bingo/')).toBe('/family-bingo/sw.js');
  for (const other of ['https://evil.example/sw.js', '/family-bingo/other.js', 'sw.js'])
    expect(() => allowedScript(other, '/family-bingo/')).toThrow();
});
