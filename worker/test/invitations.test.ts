import { describe, expect, it } from 'vitest';
import type { AuditEntry } from '../../shared/audit';
import { EMOJIS, MAX_PLAYERS } from '../../shared/game/config';
import { LIMITS } from '../../shared/limits';
import { DAY_MS } from '../../shared/time';
import type { Companion, GroupView, InvitationView } from '../../shared/view';
import { TITLE2 } from '../../tests/fixtures.mjs';
import { cleanUp } from '../src/cleanup';
import { account, call, env } from './client';
import {
  as,
  count,
  family,
  joinAs,
  meanwhile,
  memberIn,
  predict,
  read,
  refusal,
  through,
  view,
  type Family,
  type Person,
} from './family';

const known = async (who: { token: string }, group?: string) =>
  read<Companion[]>(await as(who, 'GET', `${group ? `/groups/${group}` : ''}/companions`));
/** Whoever joined in the same millisecond comes in any order. */
const byId = <T extends { id: string }>(people: readonly T[]) =>
  [...people].sort((a, b) => a.id.localeCompare(b.id));
const waiting = async (who: { token: string }) =>
  read<InvitationView[]>(await as(who, 'GET', '/invitations'));

/** A second game by the first one's owner, with these of its people invited. */
async function another(f: Family, guests: readonly Person[], name = f.owner.name) {
  const made = await read<{ invite: string; group: GroupView }>(
    await as(f.owner, 'POST', '/groups', {
      title: TITLE2,
      name,
      invite: guests.map((p) => p.id),
    }),
    201,
  );
  const owner = { ...f.owner, name, id: made.group.me };
  return { ...f, id: made.group.id, invite: made.invite, owner, group: made.group };
}
const [some, more] = [(f: Family) => f.players[0], (f: Family) => f.players[1]].map(
  (pick) => (f: Family) => {
    const person = pick(f);
    if (!person) throw new Error('no such player');
    return person;
  },
) as [(f: Family) => Person, (f: Family) => Person];
const only = async (who: { token: string }) => {
  const [one, ...rest] = await waiting(who);
  if (!one || rest.length) throw new Error('not one invitation');
  return one;
};

describe('whom I played with', () => {
  it('is everyone with an account in my games, once, by who they are in the last one', async () => {
    const f = await family();
    const guest = some(f);
    await as(guest, 'POST', `/groups/${f.id}/emoji`, { emoji: '🦊' });
    // Each with the emoji they have there, chosen or not.
    const emojis = f.everyone.map((_, k) => EMOJIS[k]?.[0]);
    emojis[f.everyone.indexOf(guest)] = '🦊';
    expect(byId(await known(f.owner))).toEqual(
      byId(f.everyone.map(({ id, name }, k) => ({ id, name, emoji: emojis[k] }))).filter(
        (p) => p.id !== f.owner.id,
      ),
    );
    const next = await another(f, []);
    env.DB.raw
      .prepare('UPDATE members SET joined_at = joined_at + 1 WHERE id = ?')
      .run(next.owner.id);
    const joined = await read(await joinAs(guest, next, 'other name'), 201);
    const mine = await known(f.owner);
    expect(mine[0]).toMatchObject({ id: joined.me, name: 'other name' });
    expect(mine).toHaveLength(f.everyone.length - 1);
  });

  it('is nobody who left, never joined or plays elsewhere, and tells nothing of accounts', async () => {
    const f = await family();
    const gone = some(f);
    await as(gone, 'DELETE', `/groups/${f.id}/members/me`);
    await as(f.owner, 'POST', `/groups/${f.id}/names`, { name: 'waits' });
    const told = await known(f.owner);
    expect(told.map((p) => p.name).sort()).toEqual([f.admin.name, more(f).name].sort());
    for (const one of told) expect(Object.keys(one).sort()).toEqual(['emoji', 'id', 'name']);
    expect(await known(gone)).toEqual([]);
    expect(await known(await account('stranger'))).toEqual([]);
    expect((await call('GET', '/companions')).status).toBe(401);
  });
});

describe('an invitation', () => {
  it('waits for its person alone, with the game’s name and whose it is', async () => {
    const f = await family();
    const guest = some(f);
    await as(guest, 'POST', `/groups/${f.id}/emoji`, { emoji: '🦊' });
    const next = await another(f, [guest]);
    const name = next.group.members.find((m) => m.name === guest.name);
    expect(name).toMatchObject({ waiting: true, role: 'member', emoji: '🦊' });
    expect(await waiting(guest)).toEqual([
      {
        id: name?.id,
        group: next.id,
        title: TITLE2,
        symbols: [],
        from: f.owner.name,
        name: guest.name,
      },
    ]);
    expect(await waiting(more(f))).toEqual([]);
    // Until they say yes they are not in it.
    expect((await as(guest, 'GET', `/groups/${next.id}`)).status).toBe(404);
  });

  it('opens nothing to anybody else', async () => {
    const f = await family();
    const next = await another(f, [some(f)]);
    const { id } = await only(some(f));
    for (const who of [more(f), f.owner, await account('stranger')])
      for (const method of ['POST', 'DELETE'])
        expect(await refusal(await as(who, method, `/invitations/${id}`))).toEqual([
          404,
          'not-found',
        ]);
    expect((await call('POST', `/invitations/${id}`)).status).toBe(401);
    expect(memberIn(await view(next, next.owner), id)?.waiting).toBe(true);
  });

  it('lets its person in by the name that waits, in a game under way too', async () => {
    const f = await family();
    const guest = some(f);
    const next = await another(f, [guest, more(f)]);
    const { id } = await only(guest);
    const inside = await read(await as(guest, 'POST', `/invitations/${id}`), 201);
    expect([inside.id, inside.me]).toEqual([next.id, id]);
    expect(memberIn(inside, id)).toMatchObject({ name: guest.name });
    expect(memberIn(inside, id)?.waiting).toBeUndefined();
    expect(await waiting(guest)).toEqual([]);
    expect((await as(guest, 'POST', `/invitations/${id}`)).status).toBe(404);
    await through(next, 'rate');
    const late = await only(more(f));
    expect((await read(await as(more(f), 'POST', `/invitations/${late.id}`), 201)).me).toBe(
      late.id,
    );
  });

  it('declined while predictions are written, takes the name out, and is not sent again', async () => {
    const f = await family();
    const guest = some(f);
    const next = await another(f, [guest]);
    const { id } = await only(guest);
    await predict(next, next.owner, [{ ...guest, id }], 'of them');
    expect((await as(guest, 'DELETE', `/invitations/${id}`)).status).toBe(204);
    expect(memberIn(await view(next, next.owner), id)?.away).toBe(true);
    expect(await waiting(guest)).toEqual([]);
    expect((await known(next.owner, next.id)).map((p) => p.name)).not.toContain(guest.name);
    await read(
      await as(next.owner, 'POST', `/groups/${next.id}/invitations`, { invite: [guest.id] }),
      201,
    );
    expect(await waiting(guest)).toEqual([]);
    // The link still lets them in, by the name brought back.
    await as(next.owner, 'POST', `/groups/${next.id}/names`, { name: guest.name });
    expect((await read(await joinAs(guest, next, guest.name, true), 201)).me).toBe(id);
  });

  it('declined once the writing ended, leaves the name to wait', async () => {
    const f = await family();
    const next = await another(f, [some(f)]);
    const { id } = await only(some(f));
    await through(next, 'rate');
    expect((await as(some(f), 'DELETE', `/invitations/${id}`)).status).toBe(204);
    expect(memberIn(await view(next, next.owner), id)?.waiting).toBe(true);
    expect(await waiting(some(f))).toEqual([]);
  });

  it('is over once they come by the link, whatever name they take, or once the name is taken', async () => {
    const f = await family();
    const next = await another(f, [some(f), more(f)]);
    await read(await joinAs(some(f), next, 'new name'), 201);
    expect(await waiting(some(f))).toEqual([]);
    const { name, id } = await only(more(f));
    await read(await joinAs(await account('stranger'), next, name, true), 201);
    expect(await waiting(more(f))).toEqual([]);
    expect((await as(more(f), 'POST', `/invitations/${id}`)).status).toBe(404);
  });

  it('is refused when the name was taken at that very moment', async () => {
    const f = await family();
    const guest = some(f);
    const next = await another(f, [guest]);
    const { id, name } = await only(guest);
    const quick = await account('stranger');
    meanwhile(() => joinAs(quick, next, name, true));
    expect(await refusal(await as(guest, 'POST', `/invitations/${id}`))).toEqual([
      409,
      'name-taken',
    ]);
    expect((await as(guest, 'GET', `/groups/${next.id}`)).status).toBe(404);
  });

  it('declined as the name is taken, throws nobody out', async () => {
    const f = await family();
    const guest = some(f);
    const next = await another(f, [guest]);
    const { id, name } = await only(guest);
    const quick = await account('stranger');
    meanwhile(() => joinAs(quick, next, name, true));
    expect((await as(guest, 'DELETE', `/invitations/${id}`)).status).toBe(409);
    expect((await read(await as(quick, 'GET', `/groups/${next.id}`))).me).toBe(id);
    expect(await waiting(guest)).toEqual([]);
  });

  it('goes with the name when it is taken out of the game, and with the game', async () => {
    const f = await family();
    const next = await another(f, [some(f), more(f)]);
    const { id } = await only(some(f));
    await as(next.owner, 'DELETE', `/groups/${next.id}/members/${id}`);
    expect(await waiting(some(f))).toEqual([]);
    await as(next.owner, 'DELETE', `/groups/${next.id}`, { confirm: TITLE2 });
    expect(await waiting(more(f))).toEqual([]);
    expect(count('invitations')).toBe(0);
  });

  it(`goes after ${LIMITS.invitationDays} days, and the name stays`, async () => {
    const f = await family();
    await another(f, [some(f)]);
    const { id } = await only(some(f));
    const over = Date.now() + LIMITS.invitationDays * DAY_MS;
    await cleanUp(env, over - 60_000);
    expect(count('invitations')).toBe(1);
    await cleanUp(env, over + 60_000);
    expect(count('invitations')).toBe(0);
    // Every session is over by then, so the name is looked for where it is kept.
    expect(
      env.DB.raw.prepare('SELECT active, user FROM members WHERE id = ?').get(id),
    ).toMatchObject({ active: 1, user: null });
  });

  it('goes with their account, and so do the name and what was written of it', async () => {
    const f = await family();
    const guest = some(f);
    const next = await another(f, [guest]);
    const { id } = await only(guest);
    await predict(next, next.owner, [{ ...guest, id }], 'of them');
    expect((await as(guest, 'DELETE', '/me')).status).toBe(204);
    const after = await view(next, next.owner);
    expect(memberIn(after, id)).toBeUndefined();
    expect(after.predictions).toEqual([]);
    expect(after.version).toBeGreaterThan(next.group.version);
  });
});

describe('inviting', () => {
  it('passes over whoever I share no game with', async () => {
    const f = await family();
    const stranger = await family(2);
    const [, other] = stranger.everyone;
    env.DB.raw.prepare('DELETE FROM members WHERE id = ?').run(other?.id ?? '');
    const next = await another(f, [{ ...some(f), id: other?.id ?? '' }]);
    expect(next.group.members).toHaveLength(1);
  });

  it('numbers namesakes, and gives an emoji once', async () => {
    const f = await family();
    const [one, two] = [some(f), more(f)];
    const set = env.DB.raw.prepare("UPDATE members SET emoji = '🦊' WHERE id = ?");
    for (const p of [one, two]) set.run(p.id);
    const next = await another(f, [one, two], one.name);
    expect(next.group.members.map((m) => [m.name, m.emoji])).toEqual([
      [one.name, undefined],
      [`${one.name} 2`, '🦊'],
      [two.name, undefined],
    ]);
  });

  it('later too, by the owner, while predictions are written: whoever is not there yet', async () => {
    const f = await family();
    const next = await another(f, [some(f)]);
    expect(byId(await known(next.owner, next.id)).map((p) => p.id)).toEqual(
      [f.admin.id, more(f).id].sort((a, b) => a.localeCompare(b)),
    );
    const path = `/groups/${next.id}/invitations`;
    const after = await read(
      await as(next.owner, 'POST', path, { invite: [some(f).id, more(f).id] }),
      201,
    );
    expect(after.members.map((m) => m.name)).toEqual(
      [f.owner, some(f), more(f)].map((p) => p.name),
    );
    expect((await only(more(f))).group).toBe(next.id);
    const log = await read<AuditEntry[]>(await as(next.owner, 'GET', `/groups/${next.id}/audit`));
    expect(log.map((e) => e.action)).toEqual(['member.invite', 'member.invite', 'group.create']);
    await through(next, 'rate');
    expect(await refusal(await as(next.owner, 'POST', path, { invite: [f.admin.id] }))).toEqual([
      409,
      'wrong-phase',
    ]);
  });

  it('never fills a game past what it can hold', async () => {
    const f = await family();
    const next = await another(f, []);
    for (let k = 2; k < MAX_PLAYERS; k++)
      await as(next.owner, 'POST', `/groups/${next.id}/names`, { name: `name ${k}` });
    const path = `/groups/${next.id}/invitations`;
    expect(
      await refusal(await as(next.owner, 'POST', path, { invite: [some(f).id, more(f).id] })),
    ).toEqual([409, 'group-full']);
    await read(await as(next.owner, 'POST', path, { invite: [some(f).id] }), 201);
  });
});
