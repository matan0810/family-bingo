import { FRIEND_LIMITS } from '../../../shared/friends/limits';
import { DAY_MS } from '../../../shared/time';
import type { Sql, Statement, Value } from '../sql';

/** All that is of these users, from both sides; before the users themselves (me.ts). */
export const forgetFriends = (sql: Sql, users: string, ...values: Value[]): Statement[] =>
  [
    `DELETE FROM friendships WHERE low IN (${users}) OR high IN (${users})`,
    `DELETE FROM blocks WHERE user IN (${users}) OR blocked IN (${users})`,
    `DELETE FROM friend_cards WHERE user IN (${users})`,
  ].map((query) => sql.prepare(query).bind(...values));

/** Requests whose time is up, refused or not. */
export const oldRequests = (sql: Sql, now: number): Statement =>
  sql
    .prepare('DELETE FROM friendships WHERE accepted_at IS NULL AND asked_at < ?1')
    .bind(now - FRIEND_LIMITS.requestDays * DAY_MS);
