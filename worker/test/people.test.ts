import { describe, expect, it } from 'vitest';
import type { FoundPerson } from '../../shared/admin';
import type { AuditEntry } from '../../shared/audit';
import { LIMITS } from '../../shared/limits';
import { NEW_PLAYER, TITLE } from '../../tests/fixtures.mjs';
import { cleanUp } from '../src/cleanup';
import { account, admin, env } from './client';
import {
  as,
  count,
  family,
  memberIn,
  predict,
  predictions,
  read,
  refusal,
  through,
  view,
  type Family,
  type Person,
} from './family';

// People who go for good: put aside for a year, or deleted by the site's admin.

const DAY = 24 * 60 * 60 * 1000;
const YEAR = LIMITS.removedDays * DAY;
const one = (f: Family): Person => {
  const [player] = f.players;
  if (!player) throw new Error('no player');
  return player;
};
const remove = async (f: Family, who: { id: string }) =>
  read(await as(f.owner, 'DELETE', `/groups/${f.id}/members/${who.id}`));
const addName = async (f: Family, name: string) =>
  read(await as(f.owner, 'POST', `/groups/${f.id}/names`, { name }), 201);
const everything = () =>
  JSON.stringify(
    ['members', 'predictions', 'about', 'ratings', 'cards', 'past_games', 'audit'].map((table) =>
      env.DB.raw.prepare(`SELECT * FROM ${table}`).all(),
    ),
  );

/** From the database: a year later, nobody's session is still good. */
const rowOf = (who: { id: string }) =>
  env.DB.raw.prepare('SELECT active, removed_at AS at FROM members WHERE id = ?').get(who.id);

describe('someone put aside', () => {
  it('is deleted a year later, with what they wrote and what was written of them', async () => {
    const f = await family(3);
    const player = one(f);
    await predict(f, player, [f.owner], 'by them');
    await predict(f, f.owner, [f.admin, player], 'about them too');
    await predict(f, f.owner, [f.admin], 'about another');
    await remove(f, player);
    const now = Date.now();
    await cleanUp(env, now + YEAR - DAY);
    expect(rowOf(player)).toMatchObject({ active: 0 });
    expect(count('predictions')).toBe(3);
    await cleanUp(env, now + YEAR + DAY);
    expect(rowOf(player)).toBeUndefined();
    expect(everything()).not.toContain(player.name);
    expect(count('predictions')).toBe(1);
  });

  it('stays once brought back', async () => {
    const f = await family(3);
    const player = one(f);
    await remove(f, player);
    await addName(f, player.name);
    const back = Date.now();
    await cleanUp(env, back + YEAR + DAY);
    expect(rowOf(player)).toEqual({ active: 1, at: null });
  });

  it('by leaving, too; but a name that waits in a game under way has no end', async () => {
    const f = await family(4);
    const [early, late] = f.players;
    if (!early || !late) throw new Error('no players');
    const leave = (who: Person) => as(who, 'DELETE', `/groups/${f.id}/members/me`);
    await leave(early);
    await predictions({ ...f, everyone: f.everyone.filter((p) => p !== early) });
    await through(f, 'rate', 'play');
    await leave(late);
    await cleanUp(env, Date.now() + YEAR + DAY);
    expect(rowOf(early)).toBeUndefined();
    expect(rowOf(late)).toMatchObject({ active: 1 });
  });

  it('from before the time was kept, has the whole year from the first clean-up', async () => {
    const f = await family(3);
    const player = one(f);
    await remove(f, player);
    env.DB.raw.prepare('UPDATE members SET removed_at = NULL').run();
    const first = Date.now();
    await cleanUp(env, first);
    await cleanUp(env, first + YEAR - DAY);
    expect(rowOf(player)).toMatchObject({ at: first });
    await cleanUp(env, first + YEAR + DAY);
    expect(rowOf(player)).toBeUndefined();
  });
});

describe('the admin’s deletion of one person', () => {
  const find = async (token: string, name: string, title = TITLE) =>
    read<FoundPerson[]>(await as({ token }, 'POST', '/admin/people', { title, name }));
  const drop = (token: string, id: string, name: string) =>
    as({ token }, 'DELETE', `/admin/people/${id}`, { name });

  it('is for the admin alone, the owner of a group too', async () => {
    const f = await family(3);
    const player = one(f);
    for (const who of [f.owner, f.admin, await account('stranger')]) {
      const asked = await as(who, 'POST', '/admin/people', { title: TITLE, name: player.name });
      expect(asked.status).toBe(403);
      expect((await drop(who.token, player.id, player.name)).status).toBe(403);
    }
    expect((await as({ token: 'none' }, 'POST', '/admin/people', {})).status).toBe(401);
    expect(memberIn(await view(f, f.owner), player.id)).toBeDefined();
  });

  it('finds by both names in full, and says no more than tells namesakes apart', async () => {
    const f = await family(3);
    const player = one(f);
    await predict(f, player, [], 'their words');
    const token = await admin();
    const found = await find(token, player.name);
    expect(found).toEqual([
      { id: player.id, openedAt: expect.any(Number), players: 3, owner: false },
    ]);
    expect(await find(token, player.name.slice(0, -1))).toEqual([]);
    expect(await find(token, player.name, TITLE.slice(0, -1))).toEqual([]);
    expect(await find(token, '%', '%')).toEqual([]);
    for (const body of [{ title: TITLE }, { name: player.name }, { title: TITLE, name: '' }])
      expect((await as({ token }, 'POST', '/admin/people', body)).status).toBe(400);
  });

  it.each([
    ['who plays with an account', async () => undefined],
    [
      'who was put aside',
      async (f: Family) => {
        await remove(f, one(f));
      },
    ],
    [
      'who left in the middle of a game',
      async (f: Family) => {
        await predictions(f);
        await through(f, 'rate', 'play');
        await as(one(f), 'DELETE', `/groups/${f.id}/members/me`);
      },
    ],
  ])('takes one %s', async (_, before) => {
    const f = await family(4);
    const player = one(f);
    await predict(f, player, [], `by ${player.name}`);
    await before(f);
    const token = await admin();
    const [found] = await find(token, player.name);
    expect(found?.id).toBe(player.id);
    expect((await drop(token, player.id, player.name)).status).toBe(204);
    expect(await find(token, player.name)).toEqual([]);
    expect(everything()).not.toContain(player.name);
    expect((await view(f, f.owner)).members).toHaveLength(3);
    // Their account is theirs still, and the group is closed to them.
    expect((await as(player, 'GET', '/me')).status).toBe(200);
    expect((await as(player, 'GET', `/groups/${f.id}`)).status).toBe(404);
  });

  it('takes one who never signed in, in the middle of a game', async () => {
    const f = await family(4);
    await addName(f, NEW_PLAYER);
    await predictions(f);
    await through(f, 'rate', 'play');
    const token = await admin();
    const [found] = await find(token, NEW_PLAYER);
    if (!found) throw new Error('not found');
    expect((await drop(token, found.id, NEW_PLAYER)).status).toBe(204);
    const group = await view(f, f.owner);
    expect(group.status).toBe('play');
    expect(group.members).toHaveLength(4);
  });

  it('leaves their place in a past game and their lines in the log, without the name', async () => {
    const f = await family(4);
    const player = one(f);
    await predictions(f);
    await through(f, 'rate', 'play', 'ended');
    const past = (await view(f, f.owner)).history;
    expect(past[0]?.results.map((r) => r.p)).toContain(player.id);
    const log = async () => read<AuditEntry[]>(await as(f.owner, 'GET', `/groups/${f.id}/audit`));
    const lines = await log();
    expect(lines.some((e) => e.actor === player.id)).toBe(true);
    expect((await drop(await admin(), player.id, player.name)).status).toBe(204);
    const after = await view(f, f.owner);
    expect(after.history).toEqual(past);
    expect(memberIn(after, player.id)).toBeUndefined();
    const left = await log();
    expect(left).toHaveLength(lines.length);
    expect(JSON.stringify(left)).not.toContain(player.id);
  });

  it('never takes the owner, and nobody on a wrong name', async () => {
    const f = await family(3);
    const player = one(f);
    const token = await admin();
    expect((await find(token, f.owner.name))[0]?.owner).toBe(true);
    expect(await refusal(await drop(token, f.owner.id, f.owner.name))).toEqual([
      409,
      'owner-stays',
    ]);
    expect(await refusal(await drop(token, player.id, f.admin.name))).toEqual([
      400,
      'confirm-wrong',
    ]);
    expect((await drop(token, 'x', player.name)).status).toBe(404);
    expect((await view(f, f.owner)).members).toHaveLength(3);
  });
});
