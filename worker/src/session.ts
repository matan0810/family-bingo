import { SIGN_IN_CODE, SIGN_IN_SECRET } from '../../shared/account';
import { isRecord } from '../../shared/check';
import { sha256 } from '../../shared/hash';
import { newSecret } from '../../shared/ids';
import { DAY_MS } from '../../shared/time';
import type { Env } from './env';
import { HttpError, done, json, readJson } from './http';
import { hasPepper, keyed } from './pepper';
import { address, limited } from './rate';
import { seal, unseal } from './seal';
import { first } from './sql';

// The session of a signed-in person (the template's SERVER.md, "Sign-in"): begun with the one-time code a
// finished sign-in gave the site, named by a Bearer token on every call, ended on request.

/** How long a finished sign-in's code may be traded for the session. */
export const CODE_MS = 2 * 60 * 1000;
const SESSION_MS = 365 * DAY_MS;

/**
 * Makes or finds the account and gives the code that opens a session for it, once: a random
 * part, kept as its hash, and the person's name sealed under it.
 */
export async function giveCode(
  env: Env,
  user: string,
  name: string,
  back: string,
  device: string,
  now: number,
): Promise<string> {
  const code = newSecret();
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO users (id, created_at, last_seen_at) VALUES (?1, ?2, ?2)
       ON CONFLICT (id) DO UPDATE SET last_seen_at = ?2`,
    ).bind(user, now),
    env.DB.prepare(
      'INSERT INTO sign_in_codes (code_hash, user, back, device, created_at) VALUES (?1, ?2, ?3, ?4, ?5)',
    ).bind(await keyed(env, code), user, back, device, now),
  ]);
  return `${code}.${await seal(env, code, name)}`;
}

/**
 * POST /auth/session {code, secret}: the session, the person's first name and where they
 * were, for the browser that began the sign-in alone: a code sent to someone else is refused.
 */
export async function startSession(request: Request, env: Env): Promise<Response> {
  await limited(env, 'SIGN_IN_LIMITER', address(request), 'session');
  const body = await readJson(request, 1_000);
  const given = isRecord(body) && typeof body.code === 'string' ? body.code : '';
  const secret = isRecord(body) && typeof body.secret === 'string' ? body.secret : '';
  if (!SIGN_IN_CODE.test(given) || !SIGN_IN_SECRET.test(secret))
    throw new HttpError(400, 'Invalid code');
  const [code = '', sealed = ''] = given.split('.');
  const now = Date.now();
  const row = await first(
    env.DB.prepare(
      'DELETE FROM sign_in_codes WHERE code_hash = ?1 AND created_at >= ?2 AND device = ?3 RETURNING user, back',
    ).bind(await keyed(env, code), now - CODE_MS, await sha256(secret)),
  );
  if (!row) throw new HttpError(401, 'The code was used, has expired or is of another browser');
  const token = newSecret();
  await env.DB.prepare(
    'INSERT INTO sessions (token_hash, user, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)',
  )
    .bind(await keyed(env, token), String(row.user), now, now + SESSION_MS)
    .run();
  return json({ token, name: (await unseal(env, code, sealed)) ?? '', back: String(row.back) });
}

const bearer = (request: Request): string | undefined =>
  /^Bearer ([\w-]{20,100})$/.exec(request.headers.get('Authorization') ?? '')?.[1];

/** An account is marked as seen once in this long: reading a game must not cost a write each time. */
const SEEN_MS = DAY_MS;

/**
 * The user a request's session token names; a 401 without a valid one. It also marks the account as
 * seen, which keeps it from the deletion of idle accounts.
 */
export async function userOf(request: Request, env: Env): Promise<string> {
  const token = bearer(request);
  const now = Date.now();
  const row =
    token && hasPepper(env)
      ? await first(
          env.DB.prepare(
            `SELECT users.id, users.last_seen_at AS seen FROM sessions JOIN users ON users.id = sessions.user
             WHERE sessions.token_hash = ?1 AND sessions.expires_at > ?2`,
          ).bind(await keyed(env, token), now),
        )
      : undefined;
  if (typeof row?.id !== 'string') throw new HttpError(401, 'Not signed in');
  if (Number(row.seen) <= now - SEEN_MS)
    await env.DB.prepare('UPDATE users SET last_seen_at = ?2 WHERE id = ?1')
      .bind(row.id, now)
      .run();
  return row.id;
}

/** DELETE /auth/session: the session ends; the account and its data stay. */
export async function signOut(request: Request, env: Env): Promise<Response> {
  const token = bearer(request);
  if (token && hasPepper(env))
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1')
      .bind(await keyed(env, token))
      .run();
  return done();
}
