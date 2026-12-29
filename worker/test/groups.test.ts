import { describe, expect, it } from 'vitest';
import type { AuditEntry } from '../../shared/audit';
import { newSecret, SECRET } from '../../shared/ids';
import { LIMITS, PER_MINUTE } from '../../shared/limits';
import { EMOJIS } from '../../shared/game/config';
import type { GroupSummary, GroupView } from '../../shared/view';
import { EXTRA_PLAYER, NEW_PLAYER, TITLE, TITLE2 } from '../../tests/fixtures.mjs';
import { IDLE_ACCOUNT_MS, cleanUp } from '../src/cleanup';
import { account, call, env } from './client';
import {
  as,
  count,
  family,
  HOME,
  joinAs,
  meanwhile,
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

const invited = (f: { id: string }, invite: string) =>
  call('GET', `/groups/${f.id}/invite`, { from: HOME, headers: { 'X-Invite': invite } });
const one = (f: Family): Person => {
  const [player] = f.players;
  if (!player) throw new Error('no player');
  return player;
};
const post = (f: Family, who: Person, path: string, body: unknown = {}) =>
  as(who, 'POST', `/groups/${f.id}${path}`, body);

describe('opening a group', () => {
  it('makes whoever opens it its one owner, and never tells the invite with it', async () => {
    const f = await family(2);
    const group = await view(f, f.owner);
    expect(group).toMatchObject({ title: TITLE, status: 'entry', me: f.owner.id });
    expect(group.members.map((m) => m.role)).toEqual(['owner', 'admin']);
    expect(JSON.stringify(group)).not.toContain(f.invite);
    const stored = env.DB.raw.prepare('SELECT * FROM groups').all();
    expect(JSON.stringify(stored)).not.toContain(f.invite);
  });

  it('refuses a bad title or name, and a field it does not know', async () => {
    const who = await account();
    for (const body of [
      {},
      { title: ' ', name: 'x' },
      { title: 'x', name: 'x'.repeat(LIMITS.name + 1) },
      { title: 'x', name: 'x', role: 'owner' },
    ])
      expect(await refusal(await as(who, 'POST', '/groups', body))).toEqual([400, 'bad-request']);
  });

  it('takes a name as it is seen: nothing hidden in it, and never one with nothing to see', async () => {
    const who = await account();
    const open = (name: string) => as(who, 'POST', '/groups', { title: TITLE, name });
    const { group } = await read<{ group: GroupView }>(await open(' a \u200b\u202e b\t'), 201);
    expect(memberIn(group, group.me)?.name).toBe('a b');
    for (const name of ['\u200d', '\u200b \ufe0f', '\u3164'])
      expect(await refusal(await open(name)), JSON.stringify(name)).toEqual([400, 'bad-request']);
  });

  it(`stops at ${LIMITS.groupsPerDay} a day by everyone together`, async () => {
    const open = async (sub: string) =>
      as(await account(sub), 'POST', '/groups', { title: TITLE, name: 'x' });
    await read(await open('first'), 201);
    env.DB.raw
      .prepare("UPDATE counters SET count = ? WHERE key = 'groups'")
      .run(LIMITS.groupsPerDay - 1);
    await read(await open('last'), 201);
    const answer = await open('late');
    expect(answer.status).toBe(429);
    expect(Number(answer.headers.get('Retry-After'))).toBeGreaterThan(0);
  });
});

describe('my groups', () => {
  it('lists those I am in with who plays in them, and no others', async () => {
    const f = await family(3);
    await read(await post(f, f.owner, '/emoji', { emoji: EMOJIS[5]?.[0] }));
    const mine = async (who: Person) => read<GroupSummary[]>(await as(who, 'GET', '/groups'));
    const expected = {
      id: f.id,
      title: TITLE,
      symbols: [],
      status: 'entry',
      members: f.everyone.map(({ name }, k) => ({ name, ...(!k && { emoji: EMOJIS[5]?.[0] }) })),
      wrote: 0,
      past: [],
    };
    expect(await mine(f.owner)).toEqual([{ ...expected, me: f.owner.name }]);
    expect(await mine(one(f))).toEqual([{ ...expected, me: one(f).name }]);
    const left = await as(one(f), 'DELETE', `/groups/${f.id}/members/me`);
    expect(left.status).toBe(204);
    expect(await mine(one(f))).toEqual([]);
    expect((await mine(f.owner))[0]?.members).toHaveLength(2);
    expect((await call('GET', '/groups')).status).toBe(401);
  });
});

describe('the invite', () => {
  it('shows a guest the title and the names, and nothing else', async () => {
    const f = await family(2);
    await read(await post(f, f.owner, '/names', { name: EXTRA_PLAYER }), 201);
    expect(await (await invited(f, f.invite)).json()).toEqual({
      title: TITLE,
      open: true,
      names: [
        { name: f.owner.name, free: false },
        { name: f.admin.name, free: false },
        { name: EXTRA_PLAYER, free: true },
      ],
    });
  });

  it('opens nothing when wrong, and only so many tries are answered', async () => {
    const f = await family(2);
    // One was the admin joining.
    for (let k = 1; k < PER_MINUTE.INVITE_LIMITER; k++)
      expect(await refusal(await invited(f, newSecret()))).toEqual([403, 'invite-wrong']);
    expect((await invited(f, newSecret())).status).toBe(429);
    const stranger = await account('stranger');
    expect((await joinAs(stranger, { id: f.id, invite: newSecret() }, NEW_PLAYER)).status).toBe(
      429,
    );
  });

  it('is dead once the owner makes a new one', async () => {
    const f = await family(2);
    const { invite } = await read<{ invite: string }>(await post(f, f.owner, '/invite'));
    expect((await invited(f, f.invite)).status).toBe(403);
    expect((await invited(f, invite)).status).toBe(200);
  });
});

describe('the link', () => {
  const link = async (f: Family, who: Person) =>
    (await read<{ invite: string | null }>(await as(who, 'GET', `/groups/${f.id}/link`))).invite;
  it('is there for every admin at any time, the new one once renewed, and never for a player', async () => {
    const f = await family(3);
    expect(await link(f, f.owner)).toBe(f.invite);
    expect(await link(f, f.admin)).toBe(f.invite);
    expect(await refusal(await as(one(f), 'GET', `/groups/${f.id}/link`))).toEqual([
      403,
      'forbidden',
    ]);
    const { invite } = await read<{ invite: string }>(await post(f, f.owner, '/invite'));
    expect(await link(f, f.admin)).toBe(invite);
  });

  it('is made anew, once, for a group that has none or whose own does not open', async () => {
    const f = await family(2);
    const g = await family(2);
    const spoil = [
      'UPDATE groups SET invite_sealed = NULL WHERE id = ?1',
      // Another group's: sealed for that group alone.
      'UPDATE groups SET invite_sealed = (SELECT invite_sealed FROM groups WHERE id <> ?1) WHERE id = ?1',
    ];
    for (const sql of spoil) {
      env.DB.raw.prepare(sql).run(f.id);
      const [one, two] = await Promise.all([link(f, f.owner), link(f, f.admin)]);
      expect(one).toMatch(SECRET);
      expect(two).toBe(one);
      expect([f.invite, g.invite]).not.toContain(one);
      expect((await invited(f, one ?? '')).status).toBe(200);
      expect((await invited(f, f.invite)).status).toBe(403);
    }
  });
});

describe('joining', () => {
  it('never gives a name someone holds, however it is written', async () => {
    const f = await family(2);
    const stranger = await account('stranger');
    for (const name of [f.admin.name, f.admin.name.toUpperCase(), ` ${f.admin.name} `])
      for (const claim of [false, true])
        expect(await refusal(await joinAs(stranger, f, name, claim))).toEqual([409, 'name-taken']);
  });

  it('gives a name that waits only to who says it is theirs', async () => {
    const f = await family(2);
    await read(await post(f, f.owner, '/names', { name: EXTRA_PLAYER }), 201);
    const person = await account('extra');
    expect(await refusal(await joinAs(person, f, EXTRA_PLAYER))).toEqual([409, 'name-taken']);
    const group = await read(await joinAs(person, f, EXTRA_PLAYER, true), 201);
    expect(memberIn(group, group.me)).toMatchObject({ name: EXTRA_PLAYER, role: 'member' });
  });

  it('twice is once: the same person keeps the name they have', async () => {
    const f = await family(2);
    const again = await read(await joinAs(f.admin, f, NEW_PLAYER));
    expect(again.me).toBe(f.admin.id);
    expect(again.members).toHaveLength(2);
  });

  it('takes a new name only while predictions are written, and only so many', async () => {
    const f = await family(3);
    await predictions(f);
    await through(f, 'rate');
    const late = await account('late');
    expect(await refusal(await joinAs(late, f, NEW_PLAYER))).toEqual([409, 'wrong-phase']);
    await through(f, 'entry');
    for (let k = f.everyone.length; k < LIMITS.playersPerGroup; k++)
      await read(await post(f, f.owner, '/names', { name: `n${k}` }), 201);
    expect(await refusal(await joinAs(late, f, NEW_PLAYER))).toEqual([409, 'group-full']);
  });

  it('is refused when the writing ended while the name was typed', async () => {
    const f = await family(3);
    const late = await account('late');
    meanwhile(() => env.DB.raw.exec("UPDATE groups SET status = 'rate'"));
    expect(await refusal(await joinAs(late, f, NEW_PLAYER))).toEqual([409, 'wrong-phase']);
    expect((await view(f, f.owner)).members).toHaveLength(3);
  });

  it('of two who say a name is theirs at once, the first has it, and the log names one', async () => {
    const f = await family(2);
    await read(await post(f, f.owner, '/names', { name: EXTRA_PLAYER }), 201);
    const [first, second] = [await account('first'), await account('second')];
    meanwhile(() => joinAs(first, f, EXTRA_PLAYER, true));
    expect(await refusal(await joinAs(second, f, EXTRA_PLAYER, true))).toEqual([409, 'name-taken']);
    const log = await read<AuditEntry[]>(await as(f.owner, 'GET', `/groups/${f.id}/audit`));
    expect(log.filter((e) => e.action === 'member.claim')).toHaveLength(1);
  });
});

describe('the people', () => {
  it('nobody is made an admin who leaves at that very moment', async () => {
    const f = await family(3);
    const player = one(f);
    meanwhile(() => as(player, 'DELETE', `/groups/${f.id}/members/me`));
    await post(f, f.owner, `/members/${player.id}/role`, { role: 'admin' });
    const role = env.DB.raw.prepare('SELECT role FROM members WHERE id = ?').get(player.id)?.role;
    expect(role).toBe('member');
  });

  it('a freed name keeps its predictions, loses its role, and shuts its person out', async () => {
    const f = await family(3);
    await predict(f, f.admin, [f.owner], 'kept');
    await read(await post(f, f.owner, `/members/${f.admin.id}/release`));
    expect((await as(f.admin, 'GET', `/groups/${f.id}`)).status).toBe(404);
    const back = await read(await joinAs(await account('new-phone'), f, f.admin.name, true), 201);
    expect(back.me).toBe(f.admin.id);
    expect(memberIn(back, back.me)?.role).toBe('member');
    expect(back.predictions.map((p) => p.text)).toEqual(['kept']);
  });

  it('an admin frees a player, not an admin and never the owner', async () => {
    const f = await family(4);
    const player = one(f);
    await read(await post(f, f.owner, `/members/${player.id}/role`, { role: 'admin' }));
    const free = (who: Person) => post(f, f.admin, `/members/${who.id}/release`);
    expect(await refusal(await free(player))).toEqual([403, 'forbidden']);
    expect(await refusal(await free(f.owner))).toEqual([409, 'owner-stays']);
    await read(await post(f, f.owner, `/members/${player.id}/role`, { role: 'member' }));
    await read(await free(player));
  });

  it('a removed player’s predictions, and those about them, wait aside and come back', async () => {
    const f = await family(3);
    const player = one(f);
    await predict(f, player, [f.owner], 'by them');
    await predict(f, f.owner, [player], 'about them');
    await predict(f, f.owner, [f.admin], 'about another');
    const out = await read(await as(f.owner, 'DELETE', `/groups/${f.id}/members/${player.id}`));
    expect(out.predictions.map((p) => p.text)).toEqual(['about another']);
    expect(memberIn(out, player.id)?.away).toBe(true);
    const back = await read(await post(f, f.owner, '/names', { name: player.name }), 201);
    expect(back.predictions).toHaveLength(2);
    expect(memberIn(back, player.id)).toMatchObject({ waiting: true });
    expect(count('predictions')).toBe(3);
  });

  it('nobody plays with an emoji another has', async () => {
    const f = await family(3);
    const group = await read(await post(f, f.owner, '/emoji', { emoji: '🦁' }));
    expect(memberIn(group, f.owner.id)?.emoji).toBe('🦁');
    expect((await post(f, f.admin, '/emoji', { emoji: '🦁' })).status).toBe(409);
    expect((await post(f, f.admin, '/emoji', { emoji: 'x' })).status).toBe(400);
  });

  it('…not even one chosen at the same moment, nor one who comes back to the game', async () => {
    const f = await family(4);
    const [player, other] = f.players;
    if (!player || !other) throw new Error('no players');
    meanwhile(() => post(f, player, '/emoji', { emoji: '🦁' }));
    expect(await refusal(await post(f, other, '/emoji', { emoji: '🦁' }))).toEqual([
      409,
      'name-taken',
    ]);
    await read(await as(f.owner, 'DELETE', `/groups/${f.id}/members/${player.id}`));
    await read(await post(f, other, '/emoji', { emoji: '🦁' }));
    const group = await read(await post(f, f.owner, '/names', { name: player.name }), 201);
    expect(memberIn(group, player.id)?.emoji).toBeUndefined();
    expect(memberIn(group, other.id)?.emoji).toBe('🦁');
  });

  it('a player leaves, and the owner cannot', async () => {
    const f = await family(3);
    const leave = (who: Person) => as(who, 'DELETE', `/groups/${f.id}/members/me`);
    expect(await refusal(await leave(f.owner))).toEqual([409, 'owner-stays']);
    expect((await leave(one(f))).status).toBe(204);
    expect(memberIn(await view(f, f.owner), one(f).id)?.away).toBe(true);
  });
});

describe('the group’s end and its record', () => {
  it('goes whole when its title is typed, and not otherwise', async () => {
    const f = await family(2);
    await predictions(f, 1);
    const end = (confirm: string) => as(f.owner, 'DELETE', `/groups/${f.id}`, { confirm });
    expect(await refusal(await end(TITLE2))).toEqual([400, 'confirm-wrong']);
    expect((await end(TITLE.toLowerCase())).status).toBe(204);
    for (const table of ['groups', 'members', 'predictions', 'about', 'audit'])
      expect(count(table), table).toBe(0);
  });

  it('logs who did what, and never a prediction’s words or a secret', async () => {
    const f = await family(3);
    await predict(f, f.owner, [f.admin], 'quiet words');
    await read(await post(f, f.owner, '/title', { title: TITLE2 }));
    const log = await read<AuditEntry[]>(await as(f.admin, 'GET', `/groups/${f.id}/audit`));
    expect(log[0]).toMatchObject({ actor: f.owner.id, action: 'group.title' });
    expect(log.map((e) => e.action)).toContain('role.admin');
    expect(JSON.stringify(log)).not.toContain('quiet words');
  });

  it(`keeps the last ${LIMITS.auditEntries} entries, for ${LIMITS.auditDays} days`, async () => {
    const f = await family(2);
    const add = env.DB.raw.prepare(
      "INSERT INTO audit (group_id, at, action) VALUES (?, ?, 'group.title')",
    );
    for (let k = 0; k < LIMITS.auditEntries; k++) add.run(f.id, Date.now());
    await read(await post(f, f.owner, '/title', { title: TITLE2 }));
    expect(count('audit')).toBe(LIMITS.auditEntries);
    await cleanUp(env, Date.now() + (LIMITS.auditDays + 1) * 24 * 60 * 60 * 1000);
    expect(count('audit')).toBe(0);
  });
});

describe('deleting an account', () => {
  const remove = (who: { token: string }) => as(who, 'DELETE', '/me');

  it('takes its name, what it wrote and what was written of it', async () => {
    const f = await family(3);
    const player = one(f);
    await predict(f, player, [f.owner], 'by them');
    await predict(f, f.owner, [f.admin, player], 'about them too');
    await predict(f, f.owner, [f.admin], 'about another');
    expect((await remove(player)).status).toBe(204);
    const group = await view(f, f.owner);
    expect(group.members.map((m) => m.id)).toEqual([f.owner.id, f.admin.id]);
    expect(count('predictions')).toBe(1);
    expect(JSON.stringify(env.DB.raw.prepare('SELECT * FROM audit').all())).not.toContain(
      player.id,
    );
  });

  it('waits while its owner has others in the group, and takes a group of one', async () => {
    const f = await family(2);
    expect(await refusal(await remove(f.owner))).toEqual([409, 'owner-stays']);
    expect((await remove(f.admin)).status).toBe(204);
    expect((await remove(f.owner)).status).toBe(204);
    expect(count('groups')).toBe(0);
  });

  /** The clean-up, once the account of each of these was unused for too long. */
  const idle = async (...people: Person[]) => {
    const now = Date.now();
    for (const { user } of people)
      env.DB.raw
        .prepare('UPDATE users SET last_seen_at = ? WHERE id = ?')
        .run(now - IDLE_ACCOUNT_MS - 1, user);
    await cleanUp(env, now);
  };

  it('left idle, passes its group to an admin before a player, and the log says so', async () => {
    const f = await family(4);
    await read(await post(f, f.owner, `/members/${f.admin.id}/role`, { role: 'member' }));
    const last = f.players[1];
    if (!last) throw new Error('no player');
    await read(await post(f, f.owner, `/members/${last.id}/role`, { role: 'admin' }));
    await idle(f.owner);
    const group = await view(f, last);
    expect(memberIn(group, last.id)?.role).toBe('owner');
    expect(group.members).toHaveLength(3);
    const [said] = await read<AuditEntry[]>(await as(last, 'GET', `/groups/${f.id}/audit`));
    expect(said).toMatchObject({ actor: null, action: 'owner.change', subject: last.id });
  });

  it('left idle, with no admin, passes its group to someone with an account; never to a name that waits', async () => {
    const f = await family(3);
    await read(await post(f, f.owner, '/names', { name: EXTRA_PLAYER }), 201);
    await read(await post(f, f.owner, `/members/${f.admin.id}/role`, { role: 'member' }));
    await idle(f.owner);
    const owners = (await view(f, f.admin)).members.filter((m) => m.role === 'owner');
    expect(owners).toHaveLength(1);
    expect([f.admin.id, one(f).id]).toContain(owners[0]?.id);
  });

  it('left idle, takes a group nobody else with an account is in; a player’s passes nothing', async () => {
    const f = await family(3);
    await idle(one(f));
    const group = await view(f, f.owner);
    expect(memberIn(group, f.owner.id)?.role).toBe('owner');
    const log = await read<AuditEntry[]>(await as(f.owner, 'GET', `/groups/${f.id}/audit`));
    expect(log.map((e) => e.action)).not.toContain('owner.change');
    await idle(f.owner, f.admin);
    expect(count('groups')).toBe(0);
  });
});
