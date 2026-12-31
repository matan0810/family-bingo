import { beforeEach, vi } from 'vitest';
import { accountCode } from '../../shared/account';
import { hmac } from '../../shared/hash';
import { handle } from '../src/app';
import { deployedLimiters, localEnv } from './local';
import { testDatabase } from './sqlite';

/** The Worker as the tests call it: a fresh database for every test, quiet logs. */
export const env = localEnv();

beforeEach(() => {
  env.DB = testDatabase();
  delete env.ADMIN_USERS;
  Object.assign(env, deployedLimiters());
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

export function call(
  method: string,
  path: string,
  {
    body,
    from = '10.0.0.1',
    origin,
    token,
    headers: more,
    type = 'application/json',
  }: {
    body?: unknown;
    from?: string;
    origin?: string;
    token?: string;
    headers?: Record<string, string>;
    type?: string;
  } = {},
) {
  const headers: Record<string, string> = { ...more, 'CF-Connecting-IP': from };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (origin) headers.Origin = origin;
  if (body !== undefined) headers['Content-Type'] = type;
  return handle(
    new Request(`https://api.test${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    }),
    env,
  );
}

/**
 * A signed-in account made straight in the database, as a finished sign-in leaves it: its
 * stored id, and the token the site would send.
 */
export async function account(sub = 'person'): Promise<{ user: string; token: string }> {
  const pepper = env.ACCOUNT_PEPPER ?? '';
  const user = await hmac(pepper, `google:${sub}`);
  const token = `token-${sub}-0123456789abcdef`;
  const now = Date.now();
  env.DB.raw
    .prepare('INSERT OR IGNORE INTO users (id, created_at, last_seen_at) VALUES (?, ?, ?)')
    .run(user, now, now);
  env.DB.raw
    .prepare(
      'INSERT OR IGNORE INTO sessions (token_hash, user, created_at, expires_at) VALUES (?, ?, ?, ?)',
    )
    .run(await hmac(pepper, token), user, now, now + 60_000);
  return { user, token };
}

/** The token of an account that `ADMIN_USERS` names. */
export async function admin(): Promise<string> {
  const { user, token } = await account('owner');
  env.ADMIN_USERS = accountCode(user);
  return token;
}
