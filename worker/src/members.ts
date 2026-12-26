import { ROLES } from '../../shared/capabilities';
import { LIMITS } from '../../shared/limits';
import { ID, newId, SECRET } from '../../shared/ids';
import { readEmoji, readJoin, readName, readRole } from '../../shared/requests';
import type { InviteView } from '../../shared/view';
import { answer, audit, change, memberOf, writer, type Who } from './change';
import type { Env } from './env';
import { newInvite } from './groups';
import { done, json, readBody, refuse } from './http';
import { notify } from './live';
import { keyed } from './pepper';
import { address, hit } from './rate';
import { userOf } from './session';
import { first, int, known, maybe, rows, text, type Statement } from './sql';

// The people of a group: the invite, joining, the names, the roles.

const HOUR = 60 * 60;

/** The group an invite opens. A wrong one is counted, and says nothing of what is wrong. */
async function invited(request: Request, env: Env, groupId: string) {
  const secret = request.headers.get('X-Invite') ?? '';
  const row =
    ID.test(groupId) && SECRET.test(secret)
      ? await first(
          env.DB.prepare('SELECT name, status FROM groups WHERE id = ?1 AND invite_hash = ?2').bind(
            groupId,
            await keyed(env, `invite:${secret}`),
          ),
        )
      : undefined;
  if (row) return { title: text(row, 'name'), entry: row.status === 'entry' };
  await hit(env, 'invite', address(request), LIMITS.wrongInvitesPerHour, HOUR);
  throw refuse('invite-wrong');
}

/** GET /groups/:id/invite: what an invited person sees before joining. */
export async function readInvite(request: Request, env: Env, groupId: string): Promise<Response> {
  const { title, entry } = await invited(request, env, groupId);
  const found = await rows(
    env.DB.prepare(
      `SELECT name, emoji, user IS NULL AS free FROM members WHERE group_id = ?1 AND active = 1
        ORDER BY joined_at, id`,
    ).bind(groupId),
  );
  const invite: InviteView = {
    title,
    open: entry,
    names: found.map((row) => ({
      name: text(row, 'name'),
      free: int(row, 'free') === 1,
      ...(row.emoji !== null && { emoji: text(row, 'emoji') }),
    })),
  };
  return json(invite);
}

/** POST /groups/:id/invite: a new link; the old one opens nothing any more. */
export async function rotateInvite(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'invite.rotate');
  const { invite, hash } = await newInvite(env);
  await change(env, who, { log: ['invite.rotate'] }, [
    env.DB.prepare('UPDATE groups SET invite_hash = ?1 WHERE id = ?2').bind(hash, groupId),
  ]);
  return json({ invite });
}

const named = (env: Env, groupId: string, name: string) =>
  first(
    env.DB.prepare('SELECT id, user, active FROM members WHERE group_id = ?1 AND name = ?2').bind(
      groupId,
      name,
    ),
  );

/** Refuses a name more than the game or the group can hold. */
async function roomFor(env: Env, groupId: string) {
  const count = await first(
    env.DB.prepare(
      'SELECT COUNT(*) AS n, COALESCE(SUM(active), 0) AS playing FROM members WHERE group_id = ?1',
    ).bind(groupId),
  );
  if (!count || int(count, 'playing') >= LIMITS.playersPerGroup) throw refuse('group-full');
  if (int(count, 'n') >= LIMITS.membersPerGroup) throw refuse('group-full');
}

/**
 * POST /groups/:id/members {name, claim}, with the invite: a new name while predictions are
 * written, or at any time one that waits for its person. A name someone holds is theirs.
 */
export async function join(request: Request, env: Env, groupId: string): Promise<Response> {
  const user = await userOf(request, env);
  const { entry } = await invited(request, env, groupId);
  await hit(env, 'join', address(request), LIMITS.joinsPerHour, HOUR);
  const { name, claim } = await readBody(request, readJoin);
  const mine = await first(
    env.DB.prepare('SELECT id FROM members WHERE group_id = ?1 AND user = ?2').bind(groupId, user),
  );
  // In already: joining again is reading the group.
  if (mine) return answer(env, await memberOf(env, user, groupId));

  const held = await named(env, groupId, name);
  if (held && (!claim || held.user !== null || int(held, 'active') === 0))
    throw refuse('name-taken');
  const id = held ? text(held, 'id') : newId();
  const statements: Statement[] = [
    held
      ? env.DB.prepare('UPDATE members SET user = ?1 WHERE id = ?2 AND user IS NULL').bind(user, id)
      : env.DB.prepare(
          `INSERT INTO members (id, group_id, user, name, role, joined_at)
             VALUES (?1, ?2, ?3, ?4, 'member', ?5)`,
        ).bind(id, groupId, user, name, Date.now()),
    env.DB.prepare('UPDATE groups SET version = version + 1 WHERE id = ?1').bind(groupId),
    ...audit(env.DB, groupId, id, held ? 'member.claim' : 'member.join'),
  ];
  if (!held) {
    if (!entry) throw refuse('wrong-phase');
    await roomFor(env, groupId);
  }
  try {
    await env.DB.batch(statements);
  } catch (error) {
    // Two at the same moment: the first has it.
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed: members.'))
      throw refuse('name-taken');
    throw error;
  }
  await notify(env, groupId);
  const who = await memberOf(env, user, groupId).catch(() => {
    throw refuse('name-taken');
  });
  return answer(env, who, 201);
}

/** POST /groups/:id/names {name}: a name for someone yet to join, or one put aside, back. */
export async function addName(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'settings.write');
  const { name } = await readBody(request, readName);
  const held = await named(env, groupId, name);
  if (held && int(held, 'active') === 1) throw refuse('name-taken');
  if (held) {
    const playing = await first(
      env.DB.prepare('SELECT COUNT(*) AS n FROM members WHERE group_id = ?1 AND active = 1').bind(
        groupId,
      ),
    );
    if (!playing || int(playing, 'n') >= LIMITS.playersPerGroup) throw refuse('group-full');
  } else await roomFor(env, groupId);
  const id = held ? text(held, 'id') : newId();
  await change(env, who, { during: ['entry'], log: ['member.add', id] }, [
    held
      ? env.DB.prepare('UPDATE members SET active = 1, removed_at = NULL WHERE id = ?1').bind(id)
      : env.DB.prepare(
          `INSERT INTO members (id, group_id, name, role, joined_at)
             VALUES (?1, ?2, ?3, 'member', ?4)`,
        ).bind(id, groupId, name, Date.now()),
  ]);
  return answer(env, who, 201);
}

async function target(env: Env, who: Who, memberId: string) {
  const row = ID.test(memberId)
    ? await first(
        env.DB.prepare(
          'SELECT id, role, user FROM members WHERE id = ?1 AND group_id = ?2 AND active = 1',
        ).bind(memberId, who.group.id),
      )
    : undefined;
  if (!row) throw refuse('not-found');
  const member = { id: memberId, role: known(row, 'role', ROLES), user: maybe(row, 'user', text) };
  // Nobody changes the owner; the group is handed over instead.
  if (member.role === 'owner') throw refuse('owner-stays');
  return member;
}

/** The name parts from its account, and from a role it had: claiming it brings neither back. */
const freed = (env: Env, memberId: string, aside = false): Statement[] => [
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
    env.DB.prepare("UPDATE members SET role = ?1 WHERE id = ?2 AND role <> 'owner'").bind(
      role,
      member.id,
    ),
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
  const taken = await first(
    env.DB.prepare(
      'SELECT 1 AS n FROM members WHERE group_id = ?1 AND emoji = ?2 AND id <> ?3 AND active = 1',
    ).bind(groupId, emoji, who.id),
  );
  if (taken) throw refuse('name-taken');
  await change(env, who, {}, [
    env.DB.prepare('UPDATE members SET emoji = ?1 WHERE id = ?2').bind(emoji, who.id),
  ]);
  return answer(env, who);
}
