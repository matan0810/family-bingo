import { readFind, readName } from '../../shared/requests';
import { ADMIN_FOUND_MAX, type FoundPerson } from '../../shared/admin';
import { ID } from '../../shared/ids';
import { LIMITS } from '../../shared/limits';
import { adminOf } from './admins';
import type { Env } from './env';
import { done, json, readBody, refuse } from './http';
import { notify } from './live';
import { forgetMembers } from './me';
import { hit } from './rate';
import { siteLog } from './siteLog';
import { first, int, rows, text } from './sql';

// Deleting one person for good, for a request that came by email. The admin has to know the
// game's name and the person's: nothing here lists games or people, or shows what they wrote.

/** An admin, checked first and counted against the limit of writes. */
async function admin(request: Request, env: Env): Promise<void> {
  await hit(env, 'write', await adminOf(request, env), LIMITS.writesPerMinute, 60);
}

/**
 * POST /admin/people {title, name}: whoever has exactly this name in a game of exactly this
 * name: playing or put aside, with an account or without. In the body, so no log has the names.
 */
export async function findPeople(request: Request, env: Env): Promise<Response> {
  await admin(request, env);
  const { title, name } = await readBody(request, readFind);
  const found = await rows(
    env.DB.prepare(
      `SELECT m.id, m.role = 'owner' AS owner, g.created_at,
              (SELECT COUNT(*) FROM members p WHERE p.group_id = g.id AND p.active = 1) AS players
         FROM groups g JOIN members m ON m.group_id = g.id
        WHERE g.name = ?1 COLLATE NOCASE AND m.name = ?2
        ORDER BY g.created_at DESC, g.id LIMIT ?3`,
    ).bind(title, name, ADMIN_FOUND_MAX),
  );
  return json(
    found.map((row): FoundPerson => ({
      id: text(row, 'id'),
      openedAt: int(row, 'created_at'),
      players: int(row, 'players'),
      owner: int(row, 'owner') === 1,
    })),
  );
}

/**
 * DELETE /admin/people/:id {name}: their name and every prediction by them or about them, at once
 * and in any phase. Never the owner, without whom a group has nobody to run it.
 */
export async function deletePerson(request: Request, env: Env, id: string): Promise<Response> {
  await admin(request, env);
  const { name } = await readBody(request, readName);
  const read = () =>
    first(
      env.DB.prepare(
        "SELECT group_id, name = ?2 AS same, role = 'owner' AS owner FROM members WHERE id = ?1",
      ).bind(id, name),
    );
  const person = ID.test(id) ? await read() : undefined;
  if (!person) throw refuse('not-found');
  if (int(person, 'owner')) throw refuse('owner-stays');
  if (!int(person, 'same')) throw refuse('confirm-wrong');
  const groupId = text(person, 'group_id');
  await env.DB.batch([
    siteLog(env.DB, 'person.delete', "SELECT 1 FROM members WHERE id = ?3 AND role <> 'owner'", id),
    env.DB.prepare('UPDATE groups SET version = version + 1 WHERE id = ?1').bind(groupId),
    ...forgetMembers(env.DB, "id = ?1 AND role <> 'owner'", id),
  ]);
  // They became the owner at that very moment.
  if (await read()) throw refuse('owner-stays');
  await notify(env, groupId, id);
  return done();
}
