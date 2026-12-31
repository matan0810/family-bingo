import type { AdminOverview, Totals } from '../../shared/admin';
import { isRecord } from '../../shared/check';
import { readNewMessage, readStop } from '../../shared/requests';
import { DAY_MS } from '../../shared/time';
import { MONTH_DAYS } from '../../shared/usage';
import { adminOf } from './admins';
import type { Env } from './env';
import { listErrors } from './errors';
import { listFailures } from './failures';
import { json, readBody } from './http';
import { messageNow } from './message';
import { listReports } from './reports';
import { listSiteLog, siteLog } from './siteLog';
import { int, first, rowId, type Sql } from './sql';
import { listStopped } from './stops';
import { listUses } from './uses';

// The site as a whole, for its admin: sums with no names, a line to everyone, and how the server
// is. Every handler asks who is calling before anything else.

async function totalsOf(sql: Sql): Promise<Totals> {
  const row = await first(
    sql
      .prepare(
        `SELECT (SELECT COUNT(*) FROM groups) AS games,
                (SELECT COUNT(*) FROM groups WHERE status = 'play') AS playing,
                (SELECT COUNT(*) FROM past_games) AS finished,
                (SELECT COUNT(*) FROM users) AS accounts,
                (SELECT COUNT(*) FROM users WHERE last_seen_at >= ?1) AS active`,
      )
      .bind(Date.now() - MONTH_DAYS * DAY_MS),
  );
  const n = (key: keyof Totals) => (row ? int(row, key) : 0);
  return {
    games: n('games'),
    playing: n('playing'),
    finished: n('finished'),
    accounts: n('accounts'),
    active: n('active'),
  };
}

/** D1 tells the database's size with every answer; Node's SQLite, in the tests, does not. */
async function sizeOf(sql: Sql): Promise<number | null> {
  const { meta } = await sql.prepare('SELECT 1').all();
  const size = isRecord(meta) ? meta.size_after : undefined;
  return typeof size === 'number' ? size : null;
}

/** All of the page, which each change answers with too. */
async function overview(env: Env): Promise<Response> {
  const sql = env.DB;
  const [totals, message, bytes, failures, log, reports, errors, uses, stopped] = await Promise.all(
    [
      totalsOf(sql),
      messageNow(sql),
      sizeOf(sql),
      listFailures(sql),
      listSiteLog(sql),
      listReports(sql),
      listErrors(sql),
      listUses(sql),
      listStopped(sql),
    ],
  );
  const health = {
    version: env.VERSION ?? null,
    deployedAt: Number(env.DEPLOYED_AT) || null,
    bytes,
    failures,
  };
  return json({
    totals,
    stopped,
    message,
    health,
    log,
    reports,
    errors,
    uses,
  } satisfies AdminOverview);
}

/** GET /admin: what the admin's page shows. */
export async function readAdmin(request: Request, env: Env): Promise<Response> {
  await adminOf(request, env);
  return overview(env);
}

/** POST /admin/message: a line to everyone, in place of the last one; it goes by itself. */
export async function setMessage(request: Request, env: Env): Promise<Response> {
  await adminOf(request, env);
  const { he, en, days } = await readBody(request, readNewMessage);
  await env.DB.batch([
    siteLog(env.DB, 'message.set'),
    env.DB.prepare(
      `INSERT INTO site_message (id, he, en, until) VALUES (1, ?1, ?2, ?3)
         ON CONFLICT (id) DO UPDATE SET he = ?1, en = ?2, until = ?3`,
    ).bind(he, en ?? null, Date.now() + days * DAY_MS),
  ]);
  return overview(env);
}

/** DELETE /admin/message */
export async function clearMessage(request: Request, env: Env): Promise<Response> {
  await adminOf(request, env);
  await env.DB.batch([
    siteLog(env.DB, 'message.clear', 'SELECT 1 FROM site_message'),
    env.DB.prepare('DELETE FROM site_message'),
  ]);
  return overview(env);
}

/** POST /admin/stops {what, stop}: stops one thing, or allows it again; noted only when it changed. */
export async function setStop(request: Request, env: Env): Promise<Response> {
  await adminOf(request, env);
  const { what, stop } = await readBody(request, readStop);
  const there = 'EXISTS (SELECT 1 FROM stops WHERE what = ?3)';
  await env.DB.batch([
    siteLog(
      env.DB,
      `${what}.${stop ? 'stop' : 'resume'}`,
      `SELECT 1 WHERE ${stop ? 'NOT ' : ''}${there}`,
      what,
    ),
    env.DB.prepare(
      stop ? 'INSERT OR IGNORE INTO stops (what) VALUES (?1)' : 'DELETE FROM stops WHERE what = ?1',
    ).bind(what),
  ]);
  return overview(env);
}

/** Deletes one row the admin handled, and notes that it was, if it was there. */
async function finish(
  request: Request,
  env: Env,
  id: string,
  [action, table]: ['report.done', 'reports'] | ['error.done', 'errors'],
): Promise<Response> {
  await adminOf(request, env);
  const found = rowId(id);
  await env.DB.batch([
    siteLog(env.DB, action, `SELECT 1 FROM ${table} WHERE id = ?3`, found),
    env.DB.prepare(`DELETE FROM ${table} WHERE id = ?1`).bind(found),
  ]);
  return overview(env);
}

/** DELETE /admin/reports/<id>: a problem that was handled. */
export const finishReport = (request: Request, env: Env, id: string) =>
  finish(request, env, id, ['report.done', 'reports']);

/** DELETE /admin/errors/<id>: an error that was handled; met again, it comes back. */
export const finishError = (request: Request, env: Env, id: string) =>
  finish(request, env, id, ['error.done', 'errors']);
