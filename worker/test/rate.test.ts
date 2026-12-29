import { expect, it, vi } from 'vitest';
import { USES_PER_DAY } from '../../shared/usage';
import { call, env } from './client';

const visit = () => call('POST', '/uses', { body: { uses: ['visit'] }, from: '203.0.113.7' });

it('hands Cloudflare a keyed hash, never an address', async () => {
  const limit = vi.fn(async () => ({ success: true }));
  env.USE_LIMITER = { limit };
  await visit();
  expect(limit.mock.calls).toEqual([[{ key: expect.stringMatching(/^[0-9a-f]{64}$/) }]]);
});

it('counts a refusal, by the day alone, and keeps nothing else', async () => {
  env.USE_LIMITER = { limit: async () => ({ success: false }) };
  expect((await visit()).status).toBe(429);
  expect({ ...env.DB.raw.prepare('SELECT count FROM refusals').get() }).toEqual({ count: 1 });
  expect(env.DB.raw.prepare('SELECT * FROM counters').all()).toEqual([]);
});

it('writes no count more once a day’s cap is passed, but the refusal', async () => {
  expect((await visit()).status).toBe(201);
  const counted = () => env.DB.raw.prepare('SELECT count FROM counters').get()?.count;
  env.DB.raw.prepare('UPDATE counters SET count = ?').run(USES_PER_DAY);
  for (let k = 0; k < 3; k++) expect((await visit()).status).toBe(429);
  expect(counted()).toBe(USES_PER_DAY);
  expect(env.DB.raw.prepare('SELECT count FROM refusals').get()?.count).toBe(3);
  env.DB.raw.exec('UPDATE counters SET until = 1');
  expect((await visit()).status).toBe(201);
  expect(counted()).toBe(1);
});

it('does not count what is not even a use', async () => {
  expect((await call('POST', '/uses', { body: { uses: ['x'] } })).status).toBe(400);
  expect(env.DB.raw.prepare('SELECT * FROM counters').all()).toEqual([]);
});

it('lets the request through when a limiter fails or does not answer', async () => {
  env.USE_LIMITER = { limit: () => Promise.reject(new Error('down')) };
  expect((await visit()).status).toBe(201);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  env.USE_LIMITER = { limit: () => new Promise(() => undefined) };
  const waiting = visit();
  await vi.waitFor(async () => {
    expect(vi.getTimerCount()).toBe(1);
  });
  await vi.runAllTimersAsync();
  expect((await waiting).status).toBe(201);
  vi.useRealTimers();
});
