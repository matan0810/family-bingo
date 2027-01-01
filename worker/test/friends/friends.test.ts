import { describe, expect, it } from 'vitest';
import { FRIEND_LIMITS } from '../../../shared/friends/limits';
import type { FriendsView } from '../../../shared/friends/view';
import { newId } from '../../../shared/ids';
import { DAY_MS } from '../../../shared/time';
import type { Companion, InvitationView } from '../../../shared/view';
import { TITLE, TITLE2 } from '../../../tests/fixtures.mjs';
import { cleanUp } from '../../src/cleanup';
import { ROUTES } from '../../src/app';
import { account, call, env } from '../client';
import { as, count, family, read, refusal, type Person } from '../family';

const EMOJI = '🦊';
type Who = Pick<Person, 'token' | 'name'>;
const friendsOf = async (who: { token: string }) =>
  read<FriendsView>(await as(who, 'GET', '/friends'));
const withCard = (who: Who, name = who.name) =>
  as(who, 'POST', '/friends/card', { name, emoji: EMOJI });
const metIn = (view: FriendsView, name: string) => view.met.find((one) => one.name === name);
/** The id by which `who` is shown `other`, wherever that is. */
async function idOf(who: Who, other: Who) {
  const { met, asking, friends } = await friendsOf(who);
  const found = [...met, ...asking, ...friends].find((one) => one.name === other.name);
  if (!found) throw new Error(`${who.name} is not shown ${other.name}`);
  return found.id;
}
const ask = async (who: Who, other: Who) =>
  as(who, 'POST', '/friends/requests', { person: await idOf(who, other) });
const answerTo = async (who: Who, other: Who, method: 'POST' | 'DELETE') =>
  as(who, method, `/friends/requests/${await idOf(who, other)}`);
const block = async (who: Who, other: Who) =>
  as(who, 'POST', '/friends/blocks', { person: await idOf(who, other) });

/** A game of three, each with a card. */
async function three() {
  const f = await family(3);
  for (const p of f.everyone) await read(await withCard(p));
  const [a, b, c] = f.everyone;
  if (!a || !b || !c) throw new Error('not three');
  return { f, a, b, c };
}
async function friends() {
  const all = await three();
  await read(await ask(all.a, all.b));
  await read(await answerTo(all.b, all.a, 'POST'));
  return all;
}
const names = (people: readonly { name: string }[]) => people.map((one) => one.name).sort();

describe('the addresses of friends', () => {
  it('are for whoever is signed in', async () => {
    const all = ROUTES.filter(([, path]) => path.startsWith('/friends'));
    expect(all).toHaveLength(8);
    for (const [method, path] of all)
      expect((await call(method, path.replace(':id', newId()))).status, path).toBe(401);
  });
});

describe('a card', () => {
  it('is mine to choose and to change, and is asked for before a request or a yes', async () => {
    const f = await family(2);
    const [a, b] = [f.owner, f.admin];
    expect((await friendsOf(a)).card).toBeUndefined();
    expect(await refusal(await ask(a, b))).toEqual([409, 'no-card']);
    await read(await withCard(a, 'first'));
    expect((await read<FriendsView>(await withCard(a))).card).toEqual({
      name: a.name,
      emoji: EMOJI,
    });
    await read(await ask(a, b));
    expect(await refusal(await answerTo(b, a, 'POST'))).toEqual([409, 'no-card']);
  });

  it('takes a nickname and an emoji of the list, and nothing else', async () => {
    const who = await account();
    for (const body of [
      { name: '', emoji: EMOJI },
      { name: 'name', emoji: 'x' },
      { name: 'name' },
      { name: 'name', emoji: EMOJI, more: 1 },
    ])
      expect((await as(who, 'POST', '/friends/card', body)).status).toBe(400);
  });
});

describe('a request', () => {
  it('goes to someone in a game with me, who is told by my card; theirs is not told before a yes', async () => {
    const { f, a, b, c } = await three();
    await read(await withCard(a, 'my card'));
    await read(await withCard(b, 'their card'));
    const mine = await read<FriendsView>(await ask(a, b));
    expect(metIn(mine, b.name)).toMatchObject({ asked: true });
    expect(JSON.stringify(mine)).not.toContain('their card');
    const theirs = await friendsOf(b);
    expect(theirs.asking).toEqual([{ id: expect.any(String), name: 'my card', emoji: EMOJI }]);
    expect(names(theirs.met)).toEqual([c.name]);
    expect((await friendsOf(c)).asking).toEqual([]);
    // No account is told to anybody.
    for (const p of f.everyone)
      for (const { user } of f.everyone)
        expect(JSON.stringify(await friendsOf(p))).not.toContain(user);
  });

  it('opens nothing to anybody else, nor to whoever sent it', async () => {
    const { a, b, c } = await three();
    await read(await ask(a, b));
    const { id } = (await friendsOf(b)).asking[0] ?? { id: '' };
    for (const who of [a, c, await account('stranger')])
      for (const method of ['POST', 'DELETE'])
        expect((await as(who, method, `/friends/requests/${id}`)).status).toBe(404);
    // Nor is it a friendship yet.
    expect((await as(a, 'DELETE', `/friends/${id}`)).status).toBe(404);
  });

  it('never goes to someone I was not shown', async () => {
    const { a } = await three();
    const other = await family(2);
    const theirs = env.DB.raw.prepare('SELECT user FROM members WHERE id = ?').get(other.admin.id);
    for (const person of [newId(), a.id])
      expect((await as(a, 'POST', '/friends/requests', { person })).status).toBe(404);
    expect((await as(a, 'POST', '/friends/requests', { person: theirs?.user })).status).toBe(400);
  });

  it('accepted, makes both friends, by their cards, in no other list', async () => {
    const { a, b } = await friends();
    for (const [who, other] of [
      [a, b],
      [b, a],
    ] as const) {
      const view = await friendsOf(who);
      expect(names(view.friends)).toEqual([other.name]);
      expect(names([...view.asking, ...view.met])).not.toContain(other.name);
    }
    await read(await withCard(b, 'new name'));
    expect(names((await friendsOf(a)).friends)).toEqual(['new name']);
  });

  it('refused, looks to whoever sent it just like one that waits', async () => {
    const { a, b } = await three();
    await read(await ask(a, b));
    const before = await friendsOf(a);
    const after = await read<FriendsView>(await answerTo(b, a, 'DELETE'));
    expect(after.asking).toEqual([]);
    expect(metIn(after, a.name)).not.toHaveProperty('asked');
    expect(await friendsOf(a)).toEqual(before);
    // Asking again changes nothing, and is not told either.
    expect(await read<FriendsView>(await ask(a, b))).toEqual(before);
    expect((await friendsOf(b)).asking).toEqual([]);
  });

  it('of each to the other is a yes, after a refusal too', async () => {
    const { a, b, c } = await three();
    await read(await ask(a, b));
    await read(await answerTo(b, a, 'DELETE'));
    expect(names((await read<FriendsView>(await ask(b, a))).friends)).toEqual([a.name]);
    // c asks by what was shown before a's request came.
    const person = await idOf(c, a);
    await read(await ask(a, c));
    const view = await read<FriendsView>(await as(c, 'POST', '/friends/requests', { person }));
    expect(names(view.friends)).toEqual([a.name]);
  });

  it('of both at the very same moment makes one friendship', async () => {
    const { a, b } = await three();
    const [one, two] = [await idOf(a, b), await idOf(b, a)];
    await Promise.all([
      as(a, 'POST', '/friends/requests', { person: one }),
      as(b, 'POST', '/friends/requests', { person: two }),
    ]);
    expect(count('friendships')).toBe(1);
    expect(names((await friendsOf(a)).friends)).toEqual([b.name]);
  });

  it(`goes after ${FRIEND_LIMITS.requestDays} days, refused or not; a friendship stays`, async () => {
    const { a, b, c } = await friends();
    await read(await ask(a, c));
    await read(await answerTo(c, a, 'DELETE'));
    await read(await ask(b, c));
    const over = Date.now() + FRIEND_LIMITS.requestDays * DAY_MS;
    await cleanUp(env, over - 60_000);
    expect(count('friendships')).toBe(3);
    await cleanUp(env, over + 60_000);
    expect(count('friendships')).toBe(1);
  });
});

describe('the limits', () => {
  /** So many accounts, each tied to this one. */
  function tie(user: string, n: number, accepted: boolean) {
    const now = Date.now();
    for (let k = 0; k < n; k++) {
      const other = `zz-${k}`;
      env.DB.raw
        .prepare('INSERT INTO users (id, created_at, last_seen_at) VALUES (?, ?, ?)')
        .run(other, now, now);
      env.DB.raw.prepare('INSERT INTO friend_cards VALUES (?, ?, ?)').run(other, other, EMOJI);
      env.DB.raw
        .prepare(
          `INSERT INTO friendships (id, low, high, asker, asked_at, accepted_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(newId(), user, other, user, now, accepted ? now : null);
    }
  }
  it('are of requests sent', async () => {
    const { a, b } = await three();
    tie(a.user, FRIEND_LIMITS.requests, false);
    expect(await refusal(await ask(a, b))).toEqual([409, 'too-many']);
  });
  it('and of friends, of either side', async () => {
    const { a, b, c } = await three();
    await read(await ask(a, b));
    tie(a.user, FRIEND_LIMITS.friends, true);
    expect(await refusal(await ask(a, c))).toEqual([409, 'friends-full']);
    expect(await refusal(await answerTo(b, a, 'POST'))).toEqual([409, 'friends-full']);
  });
});

describe('the end of it', () => {
  it('is quiet, and for both; then one may ask again', async () => {
    const { a, b, c } = await friends();
    const id = await idOf(b, a);
    expect((await as(c, 'DELETE', `/friends/${id}`)).status).toBe(404);
    expect((await read<FriendsView>(await as(b, 'DELETE', `/friends/${id}`))).friends).toEqual([]);
    const left = await friendsOf(a);
    expect(left.friends).toEqual([]);
    expect(metIn(left, b.name)).not.toHaveProperty('asked');
  });

  it('by a block hides each from the other, and the block is told to one alone', async () => {
    const { a, b, c } = await friends();
    const after = await read<FriendsView>(await block(a, b));
    expect(after.blocked).toEqual([{ id: expect.any(String), name: b.name }]);
    for (const view of [after, await friendsOf(b)]) {
      expect(view.friends).toEqual([]);
      expect(names(view.met)).toEqual([c.name]);
    }
    expect((await friendsOf(b)).blocked).toEqual([]);
    for (const [who, other] of [
      [a, b],
      [b, a],
    ] as const)
      expect((await as(who, 'POST', '/friends/requests', { person: other.id })).status).toBe(404);
    // Theirs alone to undo; what was before does not come back.
    const path = `/friends/blocks/${after.blocked[0]?.id ?? ''}`;
    expect((await as(b, 'DELETE', path)).status).toBe(404);
    const undone = await read<FriendsView>(await as(a, 'DELETE', path));
    expect([undone.blocked, undone.friends]).toEqual([[], []]);
    expect(names(undone.met)).toEqual(names([b, c]));
  });

  it('by a block ends a request too, and one on its way at that moment', async () => {
    const { a, b, c } = await three();
    await read(await ask(a, b));
    expect((await read<FriendsView>(await block(b, a))).asking).toEqual([]);
    expect(count('friendships')).toBe(0);
    // c blocks b between the look and the writing of b's request.
    const person = await idOf(b, c);
    const prepare = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (query) => {
      if (query.includes('INSERT INTO friendships'))
        env.DB.raw
          .prepare('INSERT INTO blocks VALUES (?, ?, ?, ?, ?)')
          .run(newId(), c.user, b.user, b.name, Date.now());
      return prepare(query);
    };
    await as(b, 'POST', '/friends/requests', { person });
    expect(count('friendships')).toBe(0);
  });

  it('comes with the account, on both sides', async () => {
    const { a, b, c } = await friends();
    await read(await ask(c, b));
    await read(await block(a, c));
    expect(count('friend_cards')).toBe(3);
    for (const who of [b, c]) expect((await as(who, 'DELETE', '/me')).status).toBe(204);
    expect(await friendsOf(a)).toMatchObject({ friends: [], asking: [], met: [], blocked: [] });
    expect([count('friendships'), count('blocks'), count('friend_cards')]).toEqual([0, 0, 1]);
  });
});

describe('inviting to a game', () => {
  const known = async (who: Who) => read<Companion[]>(await as(who, 'GET', '/companions'));

  it('offers friends first, also once the game they shared is gone', async () => {
    const { f, a, b, c } = await friends();
    await read(await withCard(b, 'zz last'));
    expect(await known(a)).toEqual([
      { id: expect.any(String), name: 'zz last', emoji: EMOJI, friend: true },
      { id: c.id, name: c.name, emoji: expect.any(String) },
    ]);
    expect((await as(a, 'DELETE', `/groups/${f.id}`, { confirm: TITLE })).status).toBe(204);
    const [friend, ...others] = await known(a);
    expect([friend?.name, others]).toEqual(['zz last', []]);
    await read(
      await as(a, 'POST', '/groups', { title: TITLE2, name: a.name, invite: [friend?.id] }),
      201,
    );
    const waiting = await read<InvitationView[]>(await as(b, 'GET', '/invitations'));
    expect(waiting).toMatchObject([{ title: TITLE2, name: 'zz last' }]);
  });

  it('offers one whose request waits for my answer, and one I asked', async () => {
    const { a, b, c } = await three();
    await read(await ask(a, b));
    for (const who of [a, b])
      expect(names(await known(who))).toEqual(names([a, b, c].filter((one) => one !== who)));
  });

  it('never offers, nor takes, one who is blocked, or who blocked me', async () => {
    const { a, b, c } = await friends();
    const id = await idOf(a, b);
    await read(await block(b, a));
    expect(names(await known(a))).toEqual([c.name]);
    expect(names(await known(b))).toEqual([c.name]);
    await as(a, 'POST', '/groups', { title: TITLE2, name: a.name, invite: [id, b.id] });
    expect(count('invitations')).toBe(0);
  });
});
