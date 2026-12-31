import { describe, expect, it } from 'vitest';
import { utcDay } from '../../shared/time';
import { listUses } from '../src/uses';
import { call, env } from './client';

const send = (uses: unknown, from?: string) => call('POST', '/uses', { body: { uses }, from });

describe('counting use', () => {
  it('adds each device to the sums', async () => {
    expect((await send(['visit'])).status).toBe(201);
    await send(['visit', 'account'], '10.0.0.2');
    expect(await listUses(env.DB)).toEqual([
      { event: 'visit', week: 2, month: 2 },
      { event: 'account', week: 1, month: 1 },
    ]);
  });

  it('sums the last seven days and the last thirty, today in both', async () => {
    const now = Date.UTC(2026, 11, 23, 12);
    const add = (daysAgo: number, devices: number, event = 'visit') =>
      env.DB.raw
        .prepare('INSERT INTO uses VALUES (?, ?, ?)')
        .run(utcDay(now - daysAgo * 86_400_000), event, devices);
    add(0, 1);
    add(6, 10);
    add(7, 100);
    add(29, 1000);
    add(30, 10_000);
    add(0, 5, 'no-longer-counted');
    expect(await listUses(env.DB, now)).toEqual([{ event: 'visit', week: 11, month: 1111 }]);
  });

  it('keeps nothing of who sent it', async () => {
    await send(['visit'], '203.0.113.7');
    const rows = env.DB.raw.prepare('SELECT event, devices FROM uses').all();
    expect(JSON.stringify(rows)).toBe('[{"event":"visit","devices":1}]');
    const counters = env.DB.raw.prepare('SELECT * FROM counters').all();
    expect(JSON.stringify(counters)).not.toContain('203.0');
  });

  it('refuses anything that is not a use, and a flood', async () => {
    expect((await send(['x'])).status).toBe(400);
    await send(['visit']);
    env.DB.raw.exec('UPDATE counters SET count = 100000');
    expect((await send(['visit'])).status).toBe(429);
  });
});
