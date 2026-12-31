import { AUDIT, type AuditEntry } from '../../shared/audit';
import { STAMPS } from '../../shared/game/stamps';
import { newId } from '../../shared/ids';
import { LIMITS } from '../../shared/limits';
import {
  readConfirm,
  readCreateGroup,
  readStamp,
  readSymbols,
  readTitle,
} from '../../shared/requests';
import { answer, audit, change, memberOf, reader, writer, type Who } from './change';
import type { Env } from './env';
import { done, json, readBody, refuse } from './http';
import { newInvite } from './invites';
import { invitingTo } from './invitations';
import { notify } from './live';
import { capped, limited } from './rate';
import { userOf } from './session';
import { first, int, known, maybe, rows, text } from './sql';
import { isStopped } from './stops';
import { viewOf } from './view';

// A group as a whole: opening it, its title, its stamp, its log, its end.

/** POST /groups {title, name, symbols, invite}: whoever opens a group owns it. */
export async function createGroup(request: Request, env: Env): Promise<Response> {
  const user = await userOf(request, env);
  await limited(env, 'WRITE_LIMITER', user);
  const {
    title,
    name,
    symbols = [],
    invite: chosen = [],
  } = await readBody(request, readCreateGroup);
  if (await isStopped(env.DB, 'games')) throw refuse('stopped');
  const counts = await first(
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM groups) AS total,
              (SELECT COUNT(*) FROM members WHERE user = ?1 AND role = 'owner') AS mine`,
    ).bind(user),
  );
  if (counts && int(counts, 'total') >= LIMITS.groupsTotal) throw refuse('service-full');
  if (counts && int(counts, 'mine') >= LIMITS.groupsPerAccount) throw refuse('too-many');
  const [groupId, memberId, now] = [newId(), newId(), Date.now()];
  await capped(env, 'groups', LIMITS.groupsPerDay, now);
  const { invite, hash, sealed } = await newInvite(env, groupId);
  const invited = await invitingTo(env, groupId, { user, id: memberId, name }, chosen);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO groups (id, name, invite_hash, invite_sealed, created_at, symbols)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)`,
    ).bind(groupId, title, hash, sealed, now, symbols.join(' ')),
    env.DB.prepare(
      `INSERT INTO members (id, group_id, user, name, role, joined_at)
         VALUES (?1, ?2, ?3, ?4, 'owner', ?5)`,
    ).bind(memberId, groupId, user, name, now),
    ...audit(env.DB, groupId, memberId, 'group.create'),
    ...invited,
  ]);
  return json({ invite, group: await viewOf(env.DB, await memberOf(env, user, groupId)) }, 201);
}

export async function readGroup(request: Request, env: Env, groupId: string): Promise<Response> {
  return json(await viewOf(env.DB, await reader(request, env, groupId, 'group.read')));
}

export async function setTitle(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.title');
  const { title } = await readBody(request, readTitle);
  await change(env, who, { log: ['group.title'] }, [
    env.DB.prepare('UPDATE groups SET name = ?1 WHERE id = ?2').bind(title, groupId),
  ]);
  return answer(env, who);
}

/** POST /groups/:id/symbols {symbols}: in any phase; after the end, for the game that ended too. */
export async function setSymbols(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.title');
  const { symbols } = await readBody(request, readSymbols);
  await change(env, who, {}, onGameToo(env, groupId, 'symbols', symbols.join(' ')));
  return answer(env, who);
}

/** POST /groups/:id/stamp {shape, ink, font, border}: what the game leaves in its players' passports. */
export async function setStamp(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.title');
  const stamp = await readBody(request, readStamp);
  await change(env, who, {}, onGameToo(env, groupId, 'stamp', STAMPS.write(stamp)));
  return answer(env, who);
}

/** Sets a column of the group and, once its game has ended, of that game in the history. */
const onGameToo = (env: Env, groupId: string, column: 'symbols' | 'stamp', value: string) => [
  env.DB.prepare(`UPDATE groups SET ${column} = ?1 WHERE id = ?2`).bind(value, groupId),
  env.DB.prepare(
    `UPDATE past_games SET ${column} = ?1 WHERE id =
       (SELECT p.id FROM past_games p JOIN groups g ON g.id = p.group_id
         WHERE g.id = ?2 AND g.status = 'ended' ORDER BY p.ended_at DESC, p.id LIMIT 1)`,
  ).bind(value, groupId),
];

/** Refuses unless the group's title was typed: for what cannot be undone. */
export async function confirmed(request: Request, who: Who): Promise<void> {
  const { confirm } = await readBody(request, readConfirm);
  if (confirm.toLocaleLowerCase() !== who.group.title.toLocaleLowerCase())
    throw refuse('confirm-wrong');
}

export async function deleteGroup(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.delete');
  await confirmed(request, who);
  await env.DB.prepare('DELETE FROM groups WHERE id = ?1').bind(groupId).run();
  await notify(env, groupId);
  return done();
}

export async function readAudit(request: Request, env: Env, groupId: string): Promise<Response> {
  await reader(request, env, groupId, 'audit.read');
  const found = await rows(
    env.DB.prepare(
      'SELECT at, actor, action, subject FROM audit WHERE group_id = ?1 ORDER BY id DESC LIMIT 100',
    ).bind(groupId),
  );
  return json(
    found.map((row): AuditEntry => ({
      at: int(row, 'at'),
      actor: maybe(row, 'actor', text),
      action: known(row, 'action', AUDIT),
      subject: maybe(row, 'subject', text),
    })),
  );
}
