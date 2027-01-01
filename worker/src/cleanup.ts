import { FAILURE_KEEP_DAYS, REFUSAL_KEEP_DAYS } from '../../shared/admin';
import { ERROR_KEEP_DAYS } from '../../shared/errorReport';
import { LIMITS } from '../../shared/limits';
import { DAY_MS, utcDay } from '../../shared/time';
import { USE_KEEP_DAYS } from '../../shared/usage';
import { isAdmin } from './admins';
import { SIGN_IN_MS } from './auth';
import type { Env } from './env';
import { oldRequests } from './friends/forget';
import { forgetMembers, forgetUsers } from './me';
import { CODE_MS } from './session';
import { rows, text } from './sql';

/** An account nobody used for this long is deleted, with all it holds. Leap years are not cut short. */
export const IDLE_ACCOUNT_MS = LIMITS.idleYears * 365.25 * DAY_MS;
/** So many at a time; the rest wait for the next round. */
const IDLE_AT_ONCE = 20;

/** One by one, so that a group passed on in this round may pass on again. Never an admin's. */
async function forgetIdle(env: Env, now: number): Promise<void> {
  const idle = await rows(
    env.DB.prepare('SELECT id FROM users WHERE last_seen_at < ?1 ORDER BY last_seen_at').bind(
      now - IDLE_ACCOUNT_MS,
    ),
  );
  const theirs = idle.map((row) => text(row, 'id')).filter((id) => !isAdmin(env, id));
  for (const id of theirs.slice(0, IDLE_AT_ONCE))
    await env.DB.batch(forgetUsers(env.DB, 'id = ?1', id));
}

/**
 * Deletes everything whose time is up, on the Worker's schedule (`wrangler.jsonc`, every ten
 * minutes), so nothing waits on a request to go and nobody has to remember it: errors, the
 * server's failures, reports of problems, the message to everyone once its time is over, a
 * day's use and refusals, the sums behind the daily limits once the day ends,
 * expired sessions, invitations nobody answered, old requests to be friends, unfinished sign-ins, unused sign-in codes, old entries of the logs,
 * idle accounts, and people put aside in a group a year ago.
 */
export async function cleanUp(env: Env, now: number = Date.now()): Promise<void> {
  const sql = env.DB;
  await sql.batch([
    sql.prepare('DELETE FROM errors WHERE first_at < ?1').bind(now - ERROR_KEEP_DAYS * DAY_MS),
    sql.prepare('DELETE FROM failures WHERE last_at < ?1').bind(now - FAILURE_KEEP_DAYS * DAY_MS),
    sql
      .prepare('DELETE FROM refusals WHERE day < ?1')
      .bind(utcDay(now - REFUSAL_KEEP_DAYS * DAY_MS)),
    // The day alone is kept, so one goes with the day that began this long ago.
    sql
      .prepare('DELETE FROM reports WHERE day <= ?1')
      .bind(utcDay(now - LIMITS.reportDays * DAY_MS)),
    sql.prepare('DELETE FROM site_message WHERE until < ?1').bind(now),
    sql.prepare('DELETE FROM uses WHERE day < ?1').bind(utcDay(now - USE_KEEP_DAYS * DAY_MS)),
    sql.prepare('DELETE FROM counters WHERE until < ?1').bind(now),
    sql.prepare('DELETE FROM sessions WHERE expires_at < ?1').bind(now),
    sql.prepare('DELETE FROM sign_ins WHERE created_at < ?1').bind(now - SIGN_IN_MS),
    sql.prepare('DELETE FROM sign_in_codes WHERE created_at < ?1').bind(now - CODE_MS),
    sql
      .prepare('DELETE FROM invitations WHERE created_at < ?1')
      .bind(now - LIMITS.invitationDays * DAY_MS),
    oldRequests(sql, now),
    sql.prepare('DELETE FROM site_log WHERE at < ?1').bind(now - LIMITS.auditDays * DAY_MS),
    sql.prepare('DELETE FROM audit WHERE at < ?1').bind(now - LIMITS.auditDays * DAY_MS),
    ...forgetMembers(sql, 'active = 0 AND removed_at < ?1', now - LIMITS.removedDays * DAY_MS),
    // Whoever was put aside before the time was kept has their whole year from now.
    sql
      .prepare('UPDATE members SET removed_at = ?1 WHERE active = 0 AND removed_at IS NULL')
      .bind(now),
  ]);
  await forgetIdle(env, now);
}
