import type { AuditAction } from '../../shared/audit';
import { can, ROLES, type Action, type Role } from '../../shared/capabilities';
import {
  CEREMONIES,
  STATUSES,
  WINS,
  type Ceremony,
  type Status,
  type Win,
} from '../../shared/game/config';
import { STAMPS, type StampDesign } from '../../shared/game/stamps';
import { ID } from '../../shared/ids';
import { LIMITS } from '../../shared/limits';
import type { Env } from './env';
import { json, refuse } from './http';
import { notify } from './live';
import { limited } from './rate';
import { userOf } from './session';
import { first, int, known, maybe, text, type Sql, type Statement, symbolsIn } from './sql';
import { viewOf } from './view';

// Who asks, whether they may, and the one way a group is changed.

export interface Who {
  user: string;
  id: string;
  role: Role;
  group: {
    id: string;
    title: string;
    version: number;
    status: Status;
    size: number | null;
    win: Win;
    ceremony: Ceremony;
    symbols: string[];
    stamp: StampDesign;
    startedAt: number | null;
  };
}

/** The member a user is in a group. A group they are not in is not there at all: 404. */
export async function memberOf(env: Env, user: string, groupId: string): Promise<Who> {
  const row = ID.test(groupId)
    ? await first(
        env.DB.prepare(
          `SELECT m.id, m.role, g.name, g.version, g.status, g.size, g.win, g.ceremony, g.symbols,
                  g.stamp, g.started_at
             FROM members m JOIN groups g ON g.id = m.group_id
            WHERE m.group_id = ?1 AND m.user = ?2`,
        ).bind(groupId, user),
      )
    : undefined;
  if (!row) throw refuse('not-found');
  return {
    user,
    id: text(row, 'id'),
    role: known(row, 'role', ROLES),
    group: {
      id: groupId,
      title: text(row, 'name'),
      version: int(row, 'version'),
      status: known(row, 'status', STATUSES),
      size: maybe(row, 'size', int),
      win: known(row, 'win', WINS),
      ceremony: known(row, 'ceremony', CEREMONIES),
      symbols: symbolsIn(row),
      stamp: STAMPS.of(row.stamp, groupId),
      startedAt: maybe(row, 'started_at', int),
    },
  };
}

/** A member who may do `action`, for a request that only reads. */
export async function reader(request: Request, env: Env, groupId: string, action: Action) {
  const who = await memberOf(env, await userOf(request, env), groupId);
  if (!can(who.role, action)) throw refuse('forbidden');
  return who;
}

/** A member who may do `action`, for a request that writes: counted against the limit. */
export async function writer(request: Request, env: Env, groupId: string, action: Action) {
  const who = await reader(request, env, groupId, action);
  await limited(env, 'WRITE_LIMITER', who.user);
  return who;
}

export const audit = (
  sql: Sql,
  groupId: string,
  actor: string,
  action: AuditAction,
  subject: string | null = null,
): Statement[] => [
  sql
    .prepare('INSERT INTO audit (group_id, at, actor, action, subject) VALUES (?1, ?2, ?3, ?4, ?5)')
    .bind(groupId, Date.now(), actor, action, subject),
  // Only so many are kept.
  sql
    .prepare(
      `DELETE FROM audit WHERE group_id = ?1 AND id <=
         (SELECT id FROM audit WHERE group_id = ?1 ORDER BY id DESC LIMIT 1 OFFSET ?2)`,
    )
    .bind(groupId, LIMITS.auditEntries),
];

interface Change {
  /** The phases this may happen in; all of them when left out. */
  during?: readonly Status[];
  /** The phase it moves the game to. */
  to?: Status;
  /** What the log says of it. */
  log?: [action: AuditAction, subject?: string];
  /** Nothing the others wait to see: their devices are not told. */
  quiet?: boolean;
  /** A member who is out: their open connections are closed. */
  drop?: string;
}

/**
 * Changes a group: all of it or nothing, in one transaction, which starts by checking that the
 * game is still in the phase the change is for. (A phase that has moved on makes the status
 * NULL, which the column refuses, and the whole transaction with it.) Then everyone's devices
 * are told.
 */
export async function change(
  env: Env,
  who: Who,
  { during = STATUSES, to, log, quiet, drop }: Change,
  statements: Statement[],
): Promise<void> {
  const { id } = who.group;
  if (!during.includes(who.group.status)) throw refuse('wrong-phase');
  const phases = during.map((status) => `'${status}'`).join(', ');
  try {
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE groups SET version = version + 1,
           status = CASE WHEN status IN (${phases}) THEN COALESCE(?2, status) END WHERE id = ?1`,
      ).bind(id, to ?? null),
      ...statements,
      ...(log ? audit(env.DB, id, who.id, ...log) : []),
    ]);
  } catch (error) {
    const why = error instanceof Error ? error.message : '';
    if (why.includes('NOT NULL constraint failed: groups.status')) throw refuse('wrong-phase');
    if (why.includes('UNIQUE constraint failed: members.')) throw refuse('name-taken');
    throw error;
  }
  if (!quiet) await notify(env, id, drop);
}

/** The group as the person sees it now: what every change answers. */
export const answer = async (env: Env, who: Pick<Who, 'user' | 'group'>, status = 200) =>
  json(await viewOf(env.DB, await memberOf(env, who.user, who.group.id)), status);
