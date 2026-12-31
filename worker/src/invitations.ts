import { STATUSES } from '../../shared/game/config';
import { newId } from '../../shared/ids';
import { LIMITS } from '../../shared/limits';
import { freeName } from '../../shared/names';
import { readInvitations } from '../../shared/requests';
import type { Companion, InvitationView } from '../../shared/view';
import { answer, change, memberOf, reader, writer } from './change';
import type { Env } from './env';
import { done, json, readBody } from './http';
import { limited } from './rate';
import { freed, roomFor } from './members';
import { userOf } from './session';
import { int, known, maybe, named, rows, symbolsIn, text, type Sql, type Statement } from './sql';

// Inviting whoever I played with to another game: their name waits in it, and they answer from
// their home screen. An account's id never leaves: a companion is named by a member's id, in a
// game we share.

/** Someone with an account, by who they are in the last game we joined together. */
interface Known extends Companion {
  user: string;
}

/** Everyone who is in a game with `user` now, those of the last game first; each once. */
async function companionsOf(sql: Sql, user: string): Promise<Known[]> {
  const found = await rows(
    sql
      .prepare(
        `SELECT m.id, m.name, m.emoji, m.user FROM members mine
           JOIN members m ON m.group_id = mine.group_id AND m.active = 1 AND m.user <> ?1
          WHERE mine.user = ?1 ORDER BY mine.joined_at DESC, mine.group_id, m.joined_at, m.id`,
      )
      .bind(user),
  );
  const each = new Map<string, Known>();
  for (const row of found) {
    const theirs = text(row, 'user');
    if (each.has(theirs)) continue;
    const emoji = maybe(row, 'emoji', text);
    each.set(theirs, {
      id: text(row, 'id'),
      name: text(row, 'name'),
      ...(emoji !== null && { emoji }),
      user: theirs,
    });
  }
  return [...each.values()];
}

/** Without the account, which is nobody's to know. */
const shown = (people: readonly Known[]): Companion[] =>
  people
    .slice(0, LIMITS.companions)
    .map(({ id, name, emoji }) => ({ id, name, ...(emoji !== undefined && { emoji }) }));

/** GET /companions: whom I may invite to a new game. */
export async function readCompanions(request: Request, env: Env): Promise<Response> {
  return json(shown(await companionsOf(env.DB, await userOf(request, env))));
}

/** The names and the emojis that a group has, of those put aside too. */
async function takenIn(sql: Sql, groupId: string) {
  const found = await rows(
    sql
      .prepare(
        `SELECT m.name, m.emoji, COALESCE(m.user, i.user) AS whose
           FROM members m LEFT JOIN invitations i ON i.member = m.id WHERE m.group_id = ?1`,
      )
      .bind(groupId),
  );
  return {
    names: found.map((row) => text(row, 'name')),
    emojis: found.map((row) => maybe(row, 'emoji', text)),
    users: new Set(found.map((row) => maybe(row, 'whose', text))),
  };
}
type Taken = Pick<Awaited<ReturnType<typeof takenIn>>, 'names' | 'emojis'>;

/**
 * Whom I may still invite to a group: nobody who is in it or invited, nor a name it had. So
 * whoever said no is not asked again; the link is always there.
 */
async function invitable(sql: Sql, user: string, groupId: string) {
  const [people, taken] = await Promise.all([companionsOf(sql, user), takenIn(sql, groupId)]);
  const names = new Set(taken.names.map((name) => name.toLowerCase()));
  return {
    taken,
    people: people.filter((p) => !taken.users.has(p.user) && !names.has(p.name.toLowerCase())),
  };
}

/** GET /groups/:id/companions */
export async function readInvitable(
  request: Request,
  env: Env,
  groupId: string,
): Promise<Response> {
  const { user } = await reader(request, env, groupId, 'settings.write');
  return json(shown((await invitable(env.DB, user, groupId)).people));
}

/**
 * The statements that open a name for each of these, by `actor`, and invite them to it. A name or
 * an emoji that is taken gives way. Few, however many the people: the free plan counts them.
 */
function inviting(
  sql: Sql,
  groupId: string,
  actor: string,
  people: readonly Known[],
  taken: Taken,
): Statement[] {
  if (!people.length) return [];
  const names = [...taken.names];
  const emojis = new Set(taken.emojis);
  const each = people.map(({ user, name, emoji = null }) => {
    const mine = {
      id: newId(),
      user,
      name: freeName(name, names),
      emoji: emojis.has(emoji) ? null : emoji,
    };
    names.push(mine.name);
    emojis.add(mine.emoji);
    return mine;
  });
  const all = JSON.stringify(each);
  const now = Date.now();
  return [
    // Each a moment after the last, and all after whoever opened the game: that is the list's order.
    sql
      .prepare(
        `INSERT INTO members (id, group_id, name, emoji, role, joined_at)
           SELECT value ->> 'id', ?2, value ->> 'name', value ->> 'emoji', 'member', ?3 + 1 + key
             FROM json_each(?1)`,
      )
      .bind(all, groupId, now),
    // An account deleted at that very moment leaves the name alone.
    sql
      .prepare(
        `INSERT INTO invitations (member, user, created_at)
           SELECT value ->> 'id', u.id, ?2 FROM json_each(?1) JOIN users u ON u.id = value ->> 'user'`,
      )
      .bind(all, now),
    sql
      .prepare(
        `INSERT INTO audit (group_id, at, actor, action, subject)
           SELECT ?2, ?3, ?4, 'member.invite', value ->> 'id' FROM json_each(?1)`,
      )
      .bind(all, groupId, now, actor),
  ];
}

/** The same for a new game, of which `name` is its owner's. Who is no companion is passed over. */
export async function invitingTo(
  env: Env,
  groupId: string,
  owner: { user: string; id: string; name: string },
  chosen: readonly string[],
): Promise<Statement[]> {
  if (!chosen.length) return [];
  const people = (await companionsOf(env.DB, owner.user)).filter((p) => chosen.includes(p.id));
  return inviting(env.DB, groupId, owner.id, people, { names: [owner.name], emojis: [] });
}

/** POST /groups/:id/invitations {invite}: while predictions are written, like any new name. */
export async function invite(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'settings.write');
  const { invite: chosen } = await readBody(request, readInvitations);
  const { people, taken } = await invitable(env.DB, who.user, groupId);
  const theirs = people.filter((p) => chosen.includes(p.id));
  await roomFor(env, groupId, { players: theirs.length, names: theirs.length });
  await change(env, who, { during: ['entry'] }, inviting(env.DB, groupId, who.id, theirs, taken));
  return answer(env, who, 201);
}

/** GET /invitations: the games that wait for my answer, the last first. */
export async function readMine(request: Request, env: Env): Promise<Response> {
  const user = await userOf(request, env);
  const found = await rows(
    env.DB.prepare(
      `SELECT i.member, m.name, g.id, g.name AS title, g.symbols,
              (SELECT o.name FROM members o WHERE o.group_id = g.id AND o.role = 'owner') AS owner
         FROM invitations i JOIN members m ON m.id = i.member JOIN groups g ON g.id = m.group_id
        WHERE i.user = ?1 AND g.status <> 'ended'
        ORDER BY i.created_at DESC, i.member`,
    ).bind(user),
  );
  return json(
    found.map((row): InvitationView => ({
      id: text(row, 'member'),
      group: text(row, 'id'),
      title: text(row, 'title'),
      symbols: symbolsIn(row),
      from: text(row, 'owner'),
      name: text(row, 'name'),
    })),
  );
}

/** My invitation, for a request that answers it, and the group it is to. */
async function mine(request: Request, env: Env, id: string) {
  const user = await userOf(request, env);
  await limited(env, 'WRITE_LIMITER', user);
  const row = await named(
    id,
    env.DB.prepare(
      `SELECT g.id, g.status, g.version FROM invitations i
         JOIN members m ON m.id = i.member JOIN groups g ON g.id = m.group_id
        WHERE i.member = ?1 AND i.user = ?2`,
    ).bind(id, user),
  );
  const group = {
    id: text(row, 'id'),
    status: known(row, 'status', STATUSES),
    version: int(row, 'version'),
  };
  return { user, id, group };
}

/** POST /invitations/:id: in, by the name that waits for me; at any phase, like one from the link. */
export async function accept(request: Request, env: Env, id: string): Promise<Response> {
  const { user, group } = await mine(request, env, id);
  await change(env, { id, group }, { log: ['member.claim'] }, [
    // Somebody may have come in by it from the link at that very moment (change.ts).
    env.DB.prepare(
      `UPDATE members SET user = ?1, name = CASE WHEN user IS NULL AND active = 1 THEN name END
        WHERE id = ?2`,
    ).bind(user, id),
    env.DB.prepare('DELETE FROM invitations WHERE member = ?1').bind(id),
  ]);
  return answer(env, await memberOf(env, user, group.id), 201);
}

/** DELETE /invitations/:id: not this time. The same as leaving: out of the game while it is written. */
export async function decline(request: Request, env: Env, id: string): Promise<Response> {
  const { group } = await mine(request, env, id);
  await change(
    env,
    { id, group },
    // Unchanged: somebody who came in by the name at that very moment is not thrown out.
    { during: [group.status], unchanged: true, log: ['member.decline'] },
    freed(env, id, group.status === 'entry'),
  );
  return done();
}
