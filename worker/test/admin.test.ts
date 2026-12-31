import { afterEach, describe, expect, it, vi } from 'vitest';
import { FAILURE_KEEP_DAYS, parseAdminOverview } from '../../shared/admin';
import { LIMITS } from '../../shared/limits';
import { readNews } from '../../shared/site';
import { MONTH_DAYS } from '../../shared/usage';
import { TITLE } from '../../tests/fixtures.mjs';
import { cleanUp } from '../src/cleanup';
import { admin, call, env } from './client';
import { family, predictions, through } from './family';

// The site as a whole, for its admin: sums, a line to everyone, and how the server is.

const DAY = 24 * 60 * 60 * 1000;
const siteAs = async (token: string) => {
  const site = parseAdminOverview(await (await call('GET', '/admin', { token })).json());
  if (!site) throw new Error('not read');
  return site;
};
const news = async () => readNews(await (await call('GET', '/site')).json(), '').message;
const put = (token: string, body: object) => call('POST', '/admin/message', { token, body });

afterEach(() => vi.useRealTimers());

describe('the site in numbers', () => {
  it('is sums, with no name of a game or a person and none of their words', async () => {
    const token = await admin();
    const [f, g] = [await family(3), await family(2)];
    await predictions(f);
    await through(f, 'rate', 'play', 'ended');
    await predictions(g);
    await through(g, 'rate', 'play');
    const count = (sql: string) => Number(env.DB.raw.prepare(sql).get()?.n);
    const accounts = count('SELECT COUNT(*) AS n FROM users');
    env.DB.raw
      .prepare(
        'UPDATE users SET last_seen_at = ? WHERE id = (SELECT user FROM members WHERE id = ?)',
      )
      .run(Date.now() - (MONTH_DAYS + 1) * DAY, f.admin.id);
    const answer = await call('GET', '/admin', { token });
    const said = await answer.text();
    expect(parseAdminOverview(JSON.parse(said))?.totals).toEqual({
      games: 2,
      playing: 1,
      finished: 1,
      accounts,
      active: accounts - 1,
    });
    const words = env.DB.raw.prepare('SELECT text FROM predictions').all();
    expect(words.length).toBeGreaterThan(0);
    for (const secret of [
      TITLE,
      f.id,
      g.id,
      ...[...f.everyone, ...g.everyone].flatMap((p) => [p.id, `"${p.name}"`]),
      ...words.map((row) => String(row.text)),
    ])
      expect(said).not.toContain(secret);
  });
});

describe('stopping new games', () => {
  const stop = (token: string, on: boolean) =>
    call('POST', '/admin/stops', { token, body: { what: 'games', stop: on } });

  it('refuses new ones alone, until allowed again, and is noted only when it changes', async () => {
    const token = await admin();
    const f = await family(2);
    const open = () =>
      call('POST', '/groups', { token: f.admin.token, body: { title: TITLE, name: 'x' } });
    await stop(token, true);
    await stop(token, true);
    expect((await siteAs(token)).stopped).toEqual(['games']);
    const refused = await open();
    expect([refused.status, await refused.json()]).toEqual([
      503,
      { error: 'stopped', code: 'stopped' },
    ]);
    expect((await call('GET', `/groups/${f.id}`, { token: f.admin.token })).status).toBe(200);
    await stop(token, false);
    await stop(token, false);
    expect((await open()).status).toBe(201);
    const { stopped, log } = await siteAs(token);
    expect(stopped).toEqual([]);
    expect(log.map(({ action }) => action)).toEqual(['games.resume', 'games.stop']);
  });
});

describe('a message to everyone', () => {
  it('is told to everyone until its time is over', async () => {
    const token = await admin();
    expect(await news()).toBeNull();
    const before = Date.now();
    const answer = await put(token, { he: '  שלום   לכולם ', en: 'Hello', days: 3 });
    const { message } = parseAdminOverview(await answer.json()) ?? {};
    expect(message).toMatchObject({ he: 'שלום לכולם', en: 'Hello' });
    expect(message?.until).toBeGreaterThanOrEqual(before + 3 * DAY);
    expect(await news()).toEqual(message);
    vi.useFakeTimers({ now: Date.now() + 3 * DAY });
    expect(await news()).toBeNull();
    await cleanUp(env);
    expect(env.DB.raw.prepare('SELECT * FROM site_message').all()).toEqual([]);
  });

  it('gives way to a new one, and is taken down', async () => {
    const token = await admin();
    await put(token, { he: 'א', en: 'a', days: 30 });
    await put(token, { he: 'ב', days: 1 });
    expect(await news()).toEqual({ he: 'ב', until: expect.any(Number) });
    expect((await call('DELETE', '/admin/message', { token })).status).toBe(200);
    expect(await news()).toBeNull();
  });

  it('is one short line, for one of a few times', async () => {
    const token = await admin();
    const he = 'א'.repeat(LIMITS.message);
    for (const bad of [
      { he: '', days: 1 },
      { he: `${he}א`, days: 1 },
      { he, days: 2 },
      { he },
      { he, days: 1, until: 1 },
      { he, en: '', days: 1 },
    ])
      expect((await put(token, bad)).status, JSON.stringify(bad).slice(-30)).toBe(400);
    expect(await news()).toBeNull();
    expect((await put(token, { he, days: 1 })).status).toBe(200);
  });
});

describe('the log of the admin', () => {
  const logged = async (token: string) => (await siteAs(token)).log.map(({ action }) => action);

  it('has each act and its time, newest first, and nothing that did not happen', async () => {
    const token = await admin();
    await call('DELETE', '/admin/message', { token });
    await put(token, { he: '', days: 1 });
    expect(await logged(token)).toEqual([]);
    const before = Date.now();
    await put(token, { he: 'א', days: 1 });
    await call('DELETE', '/admin/message', { token });
    expect(await logged(token)).toEqual(['message.clear', 'message.set']);
    expect((await siteAs(token)).log[0]?.at).toBeGreaterThanOrEqual(before);
    await cleanUp(env, before + (LIMITS.auditDays + 1) * DAY);
    expect(env.DB.raw.prepare('SELECT * FROM site_log').all()).toEqual([]);
  });

  it('says that someone was deleted, and never whom or from where', async () => {
    const token = await admin();
    const f = await family(3);
    const [player] = f.players;
    if (!player) throw new Error('no player');
    const drop = (who: { id: string; name: string }, name = who.name) =>
      call('DELETE', `/admin/people/${who.id}`, { token, body: { name } });
    await drop(player, f.admin.name);
    await drop(f.owner);
    expect(await logged(token)).toEqual([]);
    expect((await drop(player)).status).toBe(204);
    expect(await logged(token)).toEqual(['person.delete']);
    const kept = env.DB.raw.prepare('SELECT * FROM site_log').all();
    expect(kept.map((row) => Object.keys(row))).toEqual([['id', 'at', 'action']]);
    for (const secret of [player.id, player.name, f.id])
      expect(JSON.stringify(kept)).not.toContain(secret);
  });
});

describe('the server’s health', () => {
  it('says what was deployed and when', async () => {
    const token = await admin();
    expect((await siteAs(token)).health).toEqual({
      version: null,
      deployedAt: null,
      bytes: null,
      failures: [],
    });
    const told = { ...env, VERSION: '1.2.3', DEPLOYED_AT: '1700000000000' };
    Object.assign(env, told);
    const { health } = await siteAs(token);
    delete env.VERSION;
    delete env.DEPLOYED_AT;
    expect(health).toMatchObject({ version: '1.2.3', deployedAt: 1_700_000_000_000 });
  });

  it('counts its own failures by address, with no ids, and never a refusal', async () => {
    const token = await admin();
    const f = await family(2);
    env.DB.raw.exec('ALTER TABLE groups RENAME COLUMN symbols TO gone');
    const { token: mine } = f.owner;
    for (const from of ['10.0.0.8', '10.0.0.9'])
      expect((await call('GET', `/groups/${f.id}`, { token: mine, from })).status).toBe(500);
    env.DB.raw.exec('ALTER TABLE groups RENAME COLUMN gone TO symbols');
    expect((await call('GET', '/groups/none', { token: mine })).status).toBe(404);
    expect((await call('GET', '/admin')).status).toBe(401);
    const { failures } = (await siteAs(token)).health;
    expect(failures).toEqual([
      { where: 'GET /groups/:id', kind: 'Error', times: 2, lastAt: expect.any(Number) },
    ]);
    const kept = JSON.stringify(env.DB.raw.prepare('SELECT * FROM failures').all());
    for (const who of [f.id, f.owner.id, '10.0.0']) expect(kept).not.toContain(who);
    await cleanUp(env, Date.now() + (FAILURE_KEEP_DAYS + 1) * DAY);
    expect(env.DB.raw.prepare('SELECT * FROM failures').all()).toEqual([]);
  });
});
