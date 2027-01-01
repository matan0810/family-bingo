import { accountCode } from '../../shared/account';
import { PASSPORTS } from '../../shared/passport';
import { readPassport } from '../../shared/requests';
import { isAdmin } from './admins';
import type { Env } from './env';
import { done, json, readBody, refuse } from './http';
import { forgetFriends } from './friends/forget';
import { notify } from './live';
import { limited } from './rate';
import { forgetReporter } from './reports';
import { userOf } from './session';
import { first, rows, text, type Sql, type Statement, type Value } from './sql';

/** GET /me: the account's code, which names it to the owner, whether it is an admin, and its passport's look. */
export async function readMe(request: Request, env: Env): Promise<Response> {
  const user = await userOf(request, env);
  const row = await first(env.DB.prepare('SELECT passport FROM users WHERE id = ?1').bind(user));
  return json({
    code: accountCode(user),
    admin: isAdmin(env, user),
    passport: PASSPORTS.of(row?.passport, user),
  });
}

/** POST /me/passport {cover, foil, emblem, scene}: how my passport looks, on every device. */
export async function setPassport(request: Request, env: Env): Promise<Response> {
  const user = await userOf(request, env);
  await limited(env, 'WRITE_LIMITER', user);
  const design = await readBody(request, readPassport);
  await env.DB.prepare('UPDATE users SET passport = ?1 WHERE id = ?2')
    .bind(PASSPORTS.write(design), user)
    .run();
  return done();
}

/**
 * DELETE /me: the account and everything it has, on every device, in one batch. Not while it
 * owns a group others are in: that is deleted first, by the person's own choice.
 */
export async function deleteAccount(request: Request, env: Env): Promise<Response> {
  const user = await userOf(request, env);
  const owned = await first(
    env.DB.prepare(
      `SELECT 1 AS n FROM members m JOIN members o ON o.group_id = m.group_id
        WHERE m.user = ?1 AND m.role = 'owner' AND o.user <> ?1 LIMIT 1`,
    ).bind(user),
  );
  if (owned) throw refuse('owner-stays');
  const places = await rows(
    env.DB.prepare(`SELECT id, group_id FROM members WHERE ${placesOf('?1')}`).bind(user),
  );
  await env.DB.batch([await forgetReporter(env, user), ...forgetUsers(env.DB, 'id = ?1', user)]);
  await Promise.all(places.map((row) => notify(env, text(row, 'group_id'), text(row, 'id'))));
  return done();
}

/**
 * The statements that delete for good the members a condition on `members` picks, with every
 * prediction by them or about them. Their places in past games stay, and their lines in the
 * group's log: both hold ids alone, which no longer lead to a name.
 */
export const forgetMembers = (sql: Sql, where: string, ...values: Value[]): Statement[] => {
  const picked = `SELECT id FROM members WHERE ${where}`;
  return [
    sql
      .prepare(
        `DELETE FROM predictions WHERE author IN (${picked})
            OR id IN (SELECT prediction FROM about WHERE member IN (${picked}))`,
      )
      .bind(...values),
    sql.prepare(`DELETE FROM members WHERE ${where}`).bind(...values),
  ];
};

/** The members that are these users, and the names that wait for them by an invitation. */
const placesOf = (users: string) =>
  `(user IN (${users}) OR id IN (SELECT member FROM invitations WHERE user IN (${users})))`;

/**
 * The statements that delete the users a condition on `users` picks, and all they own. A new
 * table with something of a person's gets a line here, before the users themselves; a test
 * fails for a table that refers to `users` and is not here.
 *
 * Of a group: one that nobody else has joined goes whole. In any other, their name goes with
 * every prediction by them or about them, and a group they owned (an account left idle) passes
 * to the admin who has been in it longest, or with none to another with an account, at random.
 */
export function forgetUsers(sql: Sql, where: string, ...values: Value[]): Statement[] {
  const picked = `SELECT id FROM users WHERE ${where}`;
  const ofGroups = (query: string) => sql.prepare(query).bind(...values);
  return [
    ofGroups(
      `UPDATE groups SET version = version + 1
        WHERE id IN (SELECT group_id FROM members WHERE ${placesOf(picked)})`,
    ),
    ofGroups(
      `DELETE FROM groups WHERE id IN (SELECT group_id FROM members WHERE user IN (${picked}))
         AND NOT EXISTS (SELECT 1 FROM members m WHERE m.group_id = groups.id
                            AND m.user IS NOT NULL AND m.user NOT IN (${picked}))`,
    ),
    // An admin among the picked is, for a moment, whoever was an owner: what the log is told by.
    ofGroups(
      `UPDATE members SET role = CASE role WHEN 'owner' THEN 'admin' ELSE 'member' END
        WHERE user IN (${picked})`,
    ),
    ofGroups(
      `UPDATE members SET role = 'owner' WHERE id IN (
         SELECT (SELECT h.id FROM members h WHERE h.group_id = g.id
                    AND h.user IS NOT NULL AND h.user NOT IN (${picked})
                  ORDER BY h.role <> 'admin',
                    CASE h.role WHEN 'admin' THEN h.joined_at END, RANDOM() LIMIT 1)
           FROM groups g WHERE g.id IN (SELECT group_id FROM members WHERE user IN (${picked}))
            AND NOT EXISTS (SELECT 1 FROM members o WHERE o.group_id = g.id AND o.role = 'owner'))`,
    ),
    sql
      .prepare(
        `INSERT INTO audit (group_id, at, action, subject)
           SELECT heir.group_id, ?${values.length + 1}, 'owner.change', heir.id
             FROM members was JOIN members heir ON heir.group_id = was.group_id
            WHERE was.role = 'admin' AND was.user IN (${picked}) AND heir.role = 'owner'`,
      )
      .bind(...values, Date.now()),
    ...forgetMembers(sql, placesOf(picked), ...values),
    sql.prepare(`DELETE FROM invitations WHERE user IN (${picked})`).bind(...values),
    ...forgetFriends(sql, picked, ...values),
    sql.prepare(`DELETE FROM sign_in_codes WHERE user IN (${picked})`).bind(...values),
    sql.prepare(`DELETE FROM sessions WHERE user IN (${picked})`).bind(...values),
    sql.prepare(`DELETE FROM users WHERE ${where}`).bind(...values),
  ];
}
