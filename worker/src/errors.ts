import {
  ADMIN_ERRORS_MAX,
  ERROR_BODY_MAX,
  ERROR_BROWSERS_MAX,
  ERRORS_PER_DAY,
  ERRORS_PER_HOUR,
  parseErrorReport,
  type AdminError,
} from '../../shared/errorReport';
import { adminOf } from './admins';
import type { Env } from './env';
import { HttpError, done, json, readJson } from './http';
import { address, hit } from './rate';
import { int, rowId, rows, text, type Row } from './sql';

/**
 * POST /errors: an error a visitor's device met. The same error in the same version is one
 * row with a count, however many meet it. Anonymous, so it is limited by address and for everyone together.
 */
export async function createError(request: Request, env: Env): Promise<Response> {
  const now = Date.now();
  await hit(env, 'error', address(request), ERRORS_PER_HOUR, 60 * 60, now);
  await hit(env, 'errors', 'everyone', ERRORS_PER_DAY, 24 * 60 * 60, now);
  const error = parseErrorReport(await readJson(request, ERROR_BODY_MAX));
  if (!error) throw new HttpError(400, 'Not an error');
  await env.DB.prepare(
    `INSERT INTO errors
         (version, message, file, at, screen, browsers, crash, devices, first_at, last_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, ?8, ?8)
       ON CONFLICT (version, message, file) DO UPDATE SET
         devices = errors.devices + 1,
         last_at = excluded.last_at,
         crash = MAX(errors.crash, excluded.crash),
         browsers = CASE
           WHEN instr(', ' || errors.browsers || ', ', ', ' || excluded.browsers || ', ') > 0
             OR length(errors.browsers) > ${ERROR_BROWSERS_MAX}
           THEN errors.browsers
           ELSE errors.browsers || ', ' || excluded.browsers END`,
  )
    .bind(
      error.version,
      error.message,
      error.file,
      error.at,
      error.screen,
      error.browser,
      error.crash ? 1 : 0,
      now,
    )
    .run();
  return json({ ok: true }, 201);
}

const errorOf = (row: Row): AdminError => ({
  id: int(row, 'id'),
  version: text(row, 'version'),
  message: text(row, 'message'),
  file: text(row, 'file'),
  at: text(row, 'at'),
  screen: text(row, 'screen'),
  browsers: text(row, 'browsers'),
  crash: int(row, 'crash') === 1,
  devices: int(row, 'devices'),
  lastAt: int(row, 'last_at'),
});

/** The errors for `GET /admin`, the last met first. */
export const listErrors = async (env: Env): Promise<AdminError[]> =>
  (
    await rows(
      env.DB.prepare('SELECT * FROM errors ORDER BY last_at DESC, id DESC LIMIT ?1').bind(
        ADMIN_ERRORS_MAX,
      ),
    )
  ).map(errorOf);

/** DELETE /admin/errors/<id>: an error dealt with; met again, it comes back. */
export async function deleteError(request: Request, env: Env, id: string): Promise<Response> {
  await adminOf(request, env);
  await env.DB.prepare('DELETE FROM errors WHERE id = ?1').bind(rowId(id)).run();
  return done();
}
