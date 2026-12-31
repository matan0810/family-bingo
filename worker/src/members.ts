import { ROLES } from '../../shared/capabilities';
import { LIMITS } from '../../shared/limits';
import { newId } from '../../shared/ids';
import { readEmoji, readJoin, readName, readRole } from '../../shared/requests';
import { answer, change, memberOf, writer, type Who } from './change';
import type { Env } from './env';
import { done, readBody, refuse } from './http';
import { invited } from './invites';
import { userOf } from './session';
import { first, int, known, maybe, named, text, type Statement } from './sql';

// The people of a group: joining, the names, the roles.

const whoHas = (env: Env, groupId: string, name: string) =>
  first(
    env.DB.prepare('SELECT id, user, active FROM members WHERE group_id = ?1 AND name = ?2').bind(
      groupId,
      name,
    ),
  );

/** The emojis of those who play in the group ?2, but for the member ?1. */
const EMOJIS_IN = `SELECT o.emoji FROM members o
  WHERE o.group_id = ?2 AND o.active = 1 AND o.emoji IS NOT NULL AND o.id <> ?1`;

/** Refuses more players than the game can hold, or more new names than the group can. */
export async function roomFor(
  env: Env,
  groupId: string,
  more: { players: number; names: number },
): Promise<void> {
  const count = await first(
    env.DB.prepare(
      'SELECT COUNT(*) AS n, COALESCE(SUM(active), 0) AS playing FROM members WHERE group_id = ?1',
    ).bind(groupId),
  );
  if (
    !count ||
    int(count, 'playing') + more.players > LIMITS.playersPerGroup ||
    int(count, 'n') + more.names > LIMITS.membersPerGroup
  )
    throw refuse('group-full');
}

/**
 * POST /groups/:id/members {name, claim}, with the invite: a new name while predictions are
 * written, or at any time one that waits for its person. A name someone holds is theirs.
 */
export async function join(request: Request, env: Env, groupId: string): Promise<Response> {
  const user = await userOf(request, env);
  const group = await invited(request, env, groupId);
  const { name, claim } = await readBody(request, readJoin);
  const mine = await first(
    env.DB.prepare('SELECT id FROM members WHERE group_id = ?1 AND user = ?2').bind(groupId, user),
  );
  // In already: joining again is reading the group.
  if (mine) return answer(env, await memberOf(env, user, groupId));

  const held = await whoHas(env, groupId, name);
  if (held && (!claim || held.user !== null || int(held, 'active') === 0))
    throw refuse('name-taken');
  const id = held ? text(held, 'id') : newId();
  if (!held) {
    if (group.status !== 'entry') throw refuse('wrong-phase');
    await roomFor(env, groupId, { players: 1, names: 1 });
  }
  await change(
    env,
    { id, group },
    held ? { log: ['member.claim'] } : { during: ['entry'], log: ['member.join'] },
    [
      held
        ? // Two at the same moment: the first has it (change.ts).
          env.DB.prepare(
            `UPDATE members SET user = ?1, name = CASE WHEN user IS NULL AND active = 1 THEN name END
              WHERE id = ?2`,
          ).bind(user, id)
        : env.DB.prepare(
            `INSERT INTO members (id, group_id, user, name, role, joined_at)
               VALUES (?1, ?2, ?3, ?4, 'member', ?5)`,
          ).bind(id, groupId, user, name, Date.now()),
      // Whoever the name was kept for, and whatever name was kept for me.
      env.DB.prepare(
        `DELETE FROM invitations WHERE member = ?1
            OR (user = ?2 AND member IN (SELECT id FROM members WHERE group_id = ?3))`,
      ).bind(id, user, groupId),
    ],
  );
  return answer(env, await memberOf(env, user, groupId), 201);
}

/** POST /groups/:id/names {name}: a name for someone yet to join, or one put aside, back. */
export async function addName(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'settings.write');
  const { name } = await readBody(request, readName);
  const held = await whoHas(env, groupId, name);
  if (held && int(held, 'active') === 1) throw refuse('name-taken');
  await roomFor(env, groupId, { players: 1, names: held ? 0 : 1 });
  const id = held ? text(held, 'id') : newId();
  await change(env, who, { during: ['entry'], log: ['member.add', id] }, [
    held
      ? env.DB.prepare(
          `UPDATE members SET active = 1, removed_at = NULL,
             emoji = CASE WHEN emoji NOT IN (${EMOJIS_IN}) THEN emoji END WHERE id = ?1`,
        ).bind(id, groupId)
      : env.DB.prepare(
          `INSERT INTO members (id, group_id, name, role, joined_at)
             VALUES (?1, ?2, ?3, 'member', ?4)`,
        ).bind(id, groupId, name, Date.now()),
  ]);
  return answer(env, who, 201);
}

async function target(env: Env, who: Who, memberId: string) {
  const row = await named(
    memberId,
    env.DB.prepare(
      'SELECT id, role, user FROM members WHERE id = ?1 AND group_id = ?2 AND active = 1',
    ).bind(memberId, who.group.id),
  );
  const member = { id: memberId, role: known(row, 'role', ROLES), user: maybe(row, 'user', text) };
  // Nobody changes the owner.
  if (member.role === 'owner') throw refuse('owner-stays');
  return member;
}

/** The name parts from its account, and from a role it had: claiming it brings neither back. */
export const freed = (env: Env, memberId: string, aside = false): Statement[] => [
  env.DB.prepare('DELETE FROM invitations WHERE member = ?1').bind(memberId),
  env.DB.prepare("UPDATE members SET user = NULL, role = 'member' WHERE id = ?1").bind(memberId),
  // From now they can be brought back, until the clean-up deletes them (cleanup.ts).
  ...(aside
    ? [
        env.DB.prepare('UPDATE members SET active = 0, removed_at = ?2 WHERE id = ?1').bind(
          memberId,
          Date.now(),
        ),
      ]
    : []),
  env.DB.prepare('UPDATE groups SET offered_to = NULL WHERE offered_to = ?1').bind(memberId),
];

/** DELETE /groups/:id/members/:id: out of the game. What they wrote is put aside, for a year. */
export async function removeMember(
  request: Request,
  env: Env,
  groupId: string,
  memberId: string,
): Promise<Response> {
  const who = await writer(request, env, groupId, 'settings.write');
  const { id } = await target(env, who, memberId);
  await change(
    env,
    who,
    { during: ['entry'], log: ['member.remove', id], drop: id },
    freed(env, id, true),
  );
  return answer(env, who);
}

/** DELETE /groups/:id/members/me: the same, by oneself; the name waits if a game is on. */
export async function leave(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.read');
  if (who.role === 'owner') throw refuse('owner-stays');
  await change(
    env,
    who,
    { log: ['member.leave', who.id], drop: who.id },
    freed(env, who.id, who.group.status === 'entry'),
  );
  return done();
}

export async function setRole(
  request: Request,
  env: Env,
  groupId: string,
  memberId: string,
): Promise<Response> {
  const who = await writer(request, env, groupId, 'admin.manage');
  const { role } = await readBody(request, readRole);
  const member = await target(env, who, memberId);
  // A role is a person's, not a name's: one who has yet to join could be anyone.
  if (role === 'admin' && member.user === null) throw refuse('not-found');
  await change(env, who, { log: [`role.${role}`, member.id] }, [
    // They may have left at that very moment, and the name waits for anyone.
    env.DB.prepare(
      `UPDATE members SET role = ?1
        WHERE id = ?2 AND role <> 'owner' AND (?1 = 'member' OR user IS NOT NULL)`,
    ).bind(role, member.id),
  ]);
  return answer(env, who);
}

/** Frees a name its person cannot get back to, or that someone else took. */
export async function releaseName(
  request: Request,
  env: Env,
  groupId: string,
  memberId: string,
): Promise<Response> {
  const who = await writer(request, env, groupId, 'member.release');
  const member = await target(env, who, memberId);
  if (member.role === 'admin' && who.role !== 'owner') throw refuse('forbidden');
  await change(
    env,
    who,
    { log: ['member.release', member.id], drop: member.id },
    freed(env, member.id),
  );
  return answer(env, who);
}

export async function setEmoji(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.read');
  const { emoji } = await readBody(request, readEmoji);
  await change(env, who, {}, [
    env.DB.prepare(
      `UPDATE members SET emoji = ?3, name = CASE WHEN ?3 NOT IN (${EMOJIS_IN}) THEN name END
        WHERE id = ?1`,
    ).bind(who.id, groupId, emoji),
  ]);
  return answer(env, who);
}
