import { ERROR_KEEP_DAYS } from '../../shared/errorReport';
import { USE_KEEP_DAYS, dayOfUse } from '../../shared/usage';
import { LIMITS } from '../../shared/limits';
import { SIGN_IN_MS } from './auth';
import { forgetMembers, forgetUsers } from './me';
import { CODE_MS } from './session';
import type { Sql } from './sql';

const DAY_MS = 24 * 60 * 60 * 1000;

/** An account nobody used for this long is deleted, with all it holds. */
export const IDLE_ACCOUNT_MS = 730 * DAY_MS;

/**
 * Deletes everything whose time is up, on the Worker's schedule (`wrangler.jsonc`, every ten
 * minutes), so nothing waits on a request to go and nobody has to remember it: errors, a
 * day's use, rate-limit counters (the keyed hash of an address) once their window ends,
 * expired sessions, unfinished sign-ins, unused sign-in codes, old entries of the groups' logs,
 * idle accounts, and people put aside in a group a year ago.
 */
export async function cleanUp(sql: Sql, now: number = Date.now()): Promise<void> {
  await sql.batch([
    sql.prepare('DELETE FROM errors WHERE first_at < ?1').bind(now - ERROR_KEEP_DAYS * DAY_MS),
    sql.prepare('DELETE FROM uses WHERE day < ?1').bind(dayOfUse(now - USE_KEEP_DAYS * DAY_MS)),
    sql.prepare('DELETE FROM counters WHERE until < ?1').bind(now),
    sql.prepare('DELETE FROM sessions WHERE expires_at < ?1').bind(now),
    sql.prepare('DELETE FROM sign_ins WHERE created_at < ?1').bind(now - SIGN_IN_MS),
    sql.prepare('DELETE FROM sign_in_codes WHERE created_at < ?1').bind(now - CODE_MS),
    sql.prepare('DELETE FROM audit WHERE at < ?1').bind(now - LIMITS.auditDays * DAY_MS),
    ...forgetUsers(sql, 'last_seen_at < ?1', now - IDLE_ACCOUNT_MS),
    ...forgetMembers(sql, 'active = 0 AND removed_at < ?1', now - LIMITS.removedDays * DAY_MS),
    // Whoever was put aside before the time was kept has their whole year from now.
    sql
      .prepare('UPDATE members SET removed_at = ?1 WHERE active = 0 AND removed_at IS NULL')
      .bind(now),
  ]);
}
