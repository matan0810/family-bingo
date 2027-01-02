import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { again } from './again';

beforeEach(() => vi.stubGlobal('window', { location: { origin: 'https://site.test' } }));
afterEach(() => vi.unstubAllGlobals());

it('asks once for all who ask while it is on its way', async () => {
  const load = vi.fn(async () => ({ part: 1 }));
  const ask = again(load, 'part');
  expect(await Promise.all([ask(), ask(), ask()])).toEqual([{ part: 1 }, { part: 1 }, { part: 1 }]);
  expect(load).toHaveBeenCalledTimes(1);
});

it('asks once more when it did not come, and afresh the next time', async () => {
  const load = vi.fn(async () => ({ part: 1 }));
  for (let k = 0; k < 2; k++) load.mockRejectedValueOnce(new Error('no reception'));
  const ask = again(load, 'part');
  await expect(Promise.all([ask(), ask()])).rejects.toThrow('no reception');
  expect(load).toHaveBeenCalledTimes(2);
  expect(await ask()).toEqual({ part: 1 });
});
