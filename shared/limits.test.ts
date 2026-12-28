import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { LIMITER_SECONDS, PER_MINUTE } from './limits';

it('are the limits that are deployed', () => {
  // wrangler.jsonc has comments on lines of their own, and commas after the last item.
  const config: { ratelimits: { namespace_id: string }[] } = JSON.parse(
    readFileSync('worker/wrangler.jsonc', 'utf8')
      .replace(/^\s*\/\/.*$/gm, '')
      .replace(/,(\s*[\]}])/g, '$1'),
  );
  const expected = Object.entries(PER_MINUTE).map(([name, limit]) =>
    expect.objectContaining({ name, simple: { limit, period: LIMITER_SECONDS } }),
  );
  expect(config.ratelimits).toEqual(expected);
  // Two with one number would share their count.
  const numbers = config.ratelimits.map((one) => one.namespace_id);
  expect(new Set(numbers).size).toBe(numbers.length);
});
