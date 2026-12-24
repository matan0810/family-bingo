import { AUDIT, type AuditEntry } from '../../shared/audit';
import { STATUSES } from '../../shared/game/config';
import { newId, newSecret } from '../../shared/ids';
import { LIMITS } from '../../shared/limits';
import { readConfirm, readCreateGroup, readOffer, readTitle } from '../../shared/requests';
import type { GroupSummary } from '../../shared/view';
import { answer, audit, change, memberOf, reader, writer, type Who } from './change';
import type { Env } from './env';
import { done, json, readBody, refuse } from './http';
import { notify } from './live';
import { keyed } from './pepper';
import { address, hit } from './rate';
import { userOf } from './session';
import { first, int, known, maybe, rows, text } from './sql';
import { viewOf } from './view';

// A group as a whole: opening it, its title, handing it over, its log, its export, its end.

const DAY = 24 * 60 * 60;

/** The invite's secret, and the form it is stored in. */
export async function newInvite(env: Env) {
  const invite = newSecret();
  return { invite, hash: await keyed(env, `invite:${invite}`) };
}

/** POST /groups {title, name}: whoever opens a group owns it. Answers with the invite, once. */
export async function createGroup(request: Request, env: Env): Promise<Response> {
  const user = await userOf(request, env);
  await hit(env, 'create', address(request), LIMITS.groupsPerAddressPerDay, DAY);
  const { title, name } = await readBody(request, readCreateGroup);
  const counts = await first(
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM groups) AS total,
              (SELECT COUNT(*) FROM members WHERE user = ?1 AND role = 'owner') AS mine`,
    ).bind(user),
  );
  if (counts && int(counts, 'total') >= LIMITS.groupsTotal) throw refuse('service-full');
  if (counts && int(counts, 'mine') >= LIMITS.groupsPerAccount) throw refuse('too-many');
  const [groupId, memberId, now] = [newId(), newId(), Date.now()];
  const { invite, hash } = await newInvite(env);
  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO groups (id, name, invite_hash, created_at) VALUES (?1, ?2, ?3, ?4)',
    ).bind(groupId, title, hash, now),
    env.DB.prepare(
      `INSERT INTO members (id, group_id, user, name, role, joined_at)
         VALUES (?1, ?2, ?3, ?4, 'owner', ?5)`,
    ).bind(memberId, groupId, user, name, now),
    ...audit(env.DB, groupId, memberId, 'group.create'),
  ]);
  return json({ invite, group: await viewOf(env.DB, await memberOf(env, user, groupId)) }, 201);
}

/** GET /groups: the groups of the person signed in, the last joined first. */
export async function readGroups(request: Request, env: Env): Promise<Response> {
  const user = await userOf(request, env);
  const found = await rows(
    env.DB.prepare(
      `SELECT g.id, g.name AS title, g.status, m.name, m.emoji
         FROM members mine JOIN groups g ON g.id = mine.group_id
         JOIN members m ON m.group_id = g.id AND m.active = 1
        WHERE mine.user = ?1 ORDER BY mine.joined_at DESC, g.id, m.joined_at, m.id`,
    ).bind(user),
  );
  const groups = new Map<string, GroupSummary>();
  for (const row of found) {
    const id = text(row, 'id');
    const group = groups.get(id) ?? {
      id,
      title: text(row, 'title'),
      status: known(row, 'status', STATUSES),
      members: [],
    };
    group.members.push({
      name: text(row, 'name'),
      ...(row.emoji !== null && { emoji: text(row, 'emoji') }),
    });
    groups.set(id, group);
  }
  return json([...groups.values()]);
}

export async function readGroup(request: Request, env: Env, groupId: string): Promise<Response> {
  return json(await viewOf(env.DB, await reader(request, env, groupId, 'group.read')));
}

export async function setTitle(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'settings.write');
  const { title } = await readBody(request, readTitle);
  await change(env, who, { log: ['group.title'] }, [
    env.DB.prepare('UPDATE groups SET name = ?1 WHERE id = ?2').bind(title, groupId),
  ]);
  return answer(env, who);
}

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

/** POST /groups/:id/offer {to}: the first of two steps; null takes the offer back. */
export async function offerGroup(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.handover');
  const { to } = await readBody(request, readOffer);
  if (to !== null) {
    const member = await first(
      env.DB.prepare(
        `SELECT id FROM members WHERE id = ?1 AND group_id = ?2 AND user IS NOT NULL
            AND role <> 'owner'`,
      ).bind(to, groupId),
    );
    if (!member) throw refuse('not-found');
  }
  await change(env, who, to === null ? {} : { log: ['group.offer', to] }, [
    env.DB.prepare('UPDATE groups SET offered_to = ?1 WHERE id = ?2').bind(to, groupId),
  ]);
  return answer(env, who);
}

/** POST /groups/:id/owner: the second step, by whom it was offered to. */
export async function acceptGroup(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.read');
  if (who.group.offeredTo !== who.id) throw refuse('forbidden');
  // Each step holds only while the offer does; there is one owner at every moment.
  const offered = 'EXISTS (SELECT 1 FROM groups WHERE id = ?1 AND offered_to = ?2)';
  await change(env, who, { log: ['group.handover', who.id] }, [
    env.DB.prepare(
      `UPDATE members SET role = 'admin' WHERE group_id = ?1 AND role = 'owner' AND ${offered}`,
    ).bind(groupId, who.id),
    env.DB.prepare(`UPDATE members SET role = 'owner' WHERE id = ?2 AND ${offered}`).bind(
      groupId,
      who.id,
    ),
    env.DB.prepare('UPDATE groups SET offered_to = NULL WHERE id = ?1 AND offered_to = ?2').bind(
      groupId,
      who.id,
    ),
  ]);
  return answer(env, who);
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

/**
 * GET /groups/:id/export: the group as its owner sees it, with its log. The owner plays too, so
 * a prediction hidden from them stays hidden here: a whole copy is one taken after a game ends.
 */
export async function exportGroup(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.export');
  await change(env, who, { log: ['group.export'] }, []);
  return json({
    app: 'family-bingo',
    version: 2,
    at: Date.now(),
    group: await viewOf(env.DB, who),
  });
}
