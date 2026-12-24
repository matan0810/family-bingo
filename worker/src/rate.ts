import type { Env } from './env';
import { HttpError } from './http';
import { keyed } from './pepper';
import { first, int } from './sql';

/**
 * Counts an attempt against a limit in a time window, in the database, and refuses with 429
 * past it. A counter's key never holds an address in clear: only its keyed hash, and the
 * Worker's schedule deletes it once its window is over.
 */
export async function hit(
  env: Env,
  what: string,
  who: string,
  limit: number,
  windowSeconds: number,
  now: number = Date.now(),
): Promise<void> {
  const key = `${what}:${await keyed(env, who)}`;
  const until = now + windowSeconds * 1000;
  const row = await first(
    env.DB.prepare(
      `INSERT INTO counters (key, until, count) VALUES (?1, ?2, 1)
         ON CONFLICT (key) DO UPDATE SET
           count = CASE WHEN counters.until > ?3 THEN counters.count + 1 ELSE 1 END,
           until = CASE WHEN counters.until > ?3 THEN counters.until ELSE ?2 END
         RETURNING count, until`,
    ).bind(key, until, now),
  );
  if (row && int(row, 'count') > limit) {
    const retry = Math.max(1, Math.ceil((int(row, 'until') - now) / 1000));
    throw new HttpError(429, 'Too many requests', { 'Retry-After': String(retry) });
  }
}

/** The caller's internet address, as Cloudflare reports it; tests and local runs have none. */
export function address(request: Request): string {
  return request.headers.get('CF-Connecting-IP') ?? 'local';
}
