import { LIMITS } from '../../shared/limits';
import { ADMIN_REPORTS_MAX, REPORT_SCREENS, type AdminReport } from '../../shared/reports';
import { readReport } from '../../shared/requests';
import { dayOfUse } from '../../shared/usage';
import type { Env } from './env';
import { json, readBody } from './http';
import { keyed } from './pepper';
import { capped, limited } from './rate';
import { userOf } from './session';
import { int, known, rows, text, type Sql, type Statement } from './sql';

// Problems people tell of. Only someone signed in may, so that a flood has a cost; the account is
// used to count their day and is not written beside the words.

/** The name an account's reports are counted under until the day ends: no other hash is like it. */
const counterOf = async (env: Env, user: string) => `report:${await keyed(env, `report:${user}`)}`;

/** POST /reports {words, screen, version} */
export async function createReport(request: Request, env: Env): Promise<Response> {
  const user = await userOf(request, env);
  await limited(env, 'WRITE_LIMITER', user);
  const report = await readBody(request, readReport);
  const now = Date.now();
  await capped(env, await counterOf(env, user), LIMITS.reportsPerDay, now);
  await capped(env, 'reports', LIMITS.reportsPerDayInAll, now);
  await env.DB.prepare('INSERT INTO reports (day, words, screen, version) VALUES (?1, ?2, ?3, ?4)')
    .bind(dayOfUse(now), report.words, report.screen, report.version)
    .run();
  return json({ ok: true }, 201);
}

/** Forgets that an account sent any today, when it is deleted. The reports are nobody's. */
export const forgetReporter = async (env: Env, user: string): Promise<Statement> =>
  env.DB.prepare('DELETE FROM counters WHERE key = ?1').bind(await counterOf(env, user));

/** The reports for `GET /admin`, the newest first. */
export const listReports = async (sql: Sql): Promise<AdminReport[]> =>
  (
    await rows(
      sql.prepare('SELECT * FROM reports ORDER BY id DESC LIMIT ?1').bind(ADMIN_REPORTS_MAX),
    )
  ).map((row) => ({
    id: int(row, 'id'),
    day: text(row, 'day'),
    words: text(row, 'words'),
    screen: known(row, 'screen', REPORT_SCREENS),
    version: text(row, 'version'),
  }));
