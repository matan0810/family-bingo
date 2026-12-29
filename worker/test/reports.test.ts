import { describe, expect, it, vi } from 'vitest';
import { parseAdminOverview } from '../../shared/admin';
import { LIMITS } from '../../shared/limits';
import { cleanUp } from '../src/cleanup';
import { account, admin, call, env } from './client';

const REPORT = { words: 'הכפתור לא עובד', screen: 'play', version: '1.2.3' };
const send = (token?: string, body: unknown = REPORT) => call('POST', '/reports', { token, body });
const kept = () =>
  env.DB.raw
    .prepare('SELECT * FROM reports')
    .all()
    .map((row) => ({ ...row }));

describe('a report of a problem', () => {
  it('is kept with nothing of whose it is, and the day alone', async () => {
    const { token } = await account();
    expect((await send(token, { ...REPORT, words: ` ${REPORT.words}\n ` })).status).toBe(201);
    const today = new Date().toISOString().slice(0, 10);
    expect(kept()).toEqual([{ id: 1, day: today, ...REPORT }]);
  });

  it('cannot be matched to an account by the count of its day', async () => {
    const { user, token } = await account();
    await send(token);
    const [mine] = env.DB.raw.prepare("SELECT * FROM counters WHERE key LIKE 'report:%'").all();
    expect(mine?.key).not.toContain(user);
    // The day's end, the same for everyone: not a day after this report.
    expect(Number(mine?.until) % (24 * 60 * 60 * 1000)).toBe(0);
    await cleanUp(env, Number(mine?.until) + 1);
    expect(env.DB.raw.prepare('SELECT * FROM counters').all()).toEqual([]);
  });

  it('is only for someone signed in, from a screen of the list, and holds no more', async () => {
    expect((await send()).status).toBe(401);
    const { token } = await account();
    for (const bad of [
      { ...REPORT, words: ' ' },
      { ...REPORT, words: 'x'.repeat(LIMITS.report + 1) },
      { ...REPORT, screen: 'join' },
      { ...REPORT, screen: 'game/abc' },
      { ...REPORT, version: 'one' },
      { ...REPORT, name: 'Dana' },
      null,
    ])
      expect((await send(token, bad)).status, JSON.stringify(bad)?.slice(0, 60)).toBe(400);
    expect(kept()).toEqual([]);
  });

  it(`is sent up to ${LIMITS.reportsPerDay} times a day by one account, and again the next day`, async () => {
    const { token } = await account();
    for (let i = 0; i < LIMITS.reportsPerDay; i++) expect((await send(token)).status).toBe(201);
    expect((await send(token)).status).toBe(429);
    expect((await send((await account('another')).token)).status).toBe(201);
    env.DB.raw.exec('UPDATE counters SET until = 1');
    expect((await send(token)).status).toBe(201);
  });

  it('has a limit for everyone together', async () => {
    const { token } = await account();
    await send(token);
    env.DB.raw
      .prepare("UPDATE counters SET count = ? WHERE key = 'reports'")
      .run(LIMITS.reportsPerDayInAll);
    expect((await send((await account('another')).token)).status).toBe(429);
  });

  it('stays when its account is deleted, and nothing tells that the account sent one', async () => {
    const { token } = await account();
    await send(token);
    expect((await call('DELETE', '/me', { token })).status).toBe(204);
    expect(kept()).toHaveLength(1);
    const counters = env.DB.raw.prepare('SELECT key FROM counters').all();
    expect(counters.map(({ key }) => key)).toEqual(['reports']);
  });

  it(`is deleted within ${LIMITS.reportDays} days`, async () => {
    const sent = Date.UTC(2026, 11, 1, 0, 0, 1);
    vi.useFakeTimers({ now: sent, toFake: ['Date'] });
    await send((await account()).token);
    vi.useRealTimers();
    const later = (days: number) => sent + days * 24 * 60 * 60 * 1000;
    await cleanUp(env, later(LIMITS.reportDays - 1));
    expect(kept()).toHaveLength(1);
    await cleanUp(env, later(LIMITS.reportDays));
    expect(kept()).toEqual([]);
  });

  it('is read by the admin, and gone once handled, with a line in the log', async () => {
    await send((await account()).token);
    const token = await admin();
    const page = async (method = 'GET', path = '/admin') =>
      parseAdminOverview(await (await call(method, path, { token })).json());
    expect((await page())?.reports).toMatchObject([REPORT]);
    const after = await page('DELETE', '/admin/reports/1');
    expect(after?.reports).toEqual([]);
    expect(after?.log).toMatchObject([{ action: 'report.done' }]);
    expect((await page('DELETE', '/admin/reports/1'))?.log).toHaveLength(1);
  });
});
