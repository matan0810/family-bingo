import { LIMITER_SECONDS, type Limiter } from '../../shared/limits';
import { DAY_MS, utcDay } from '../../shared/time';
import type { Env } from './env';
import { HttpError, kindOf } from './http';
import { hasPepper, keyed } from './pepper';
import { first, type Sql } from './sql';

/** One more refusal today, for the daily check (scripts/usage.ts): a sum, with nothing of who. */
async function countRefusal(sql: Sql, now: number): Promise<void> {
  try {
    await sql
      .prepare(
        `INSERT INTO refusals (day, count) VALUES (?1, 1)
         ON CONFLICT (day) DO UPDATE SET count = count + 1`,
      )
      .bind(utcDay(now))
      .run();
  } catch {
    // The request is refused all the same.
  }
}

async function tooMany(env: Env, seconds: number, now: number): Promise<HttpError> {
  await countRefusal(env.DB, now);
  return new HttpError(429, 'Too many requests', { 'Retry-After': String(Math.max(1, seconds)) });
}

/** How long to wait for Cloudflare's rate limiter before letting a request through. */
const LIMITER_WAIT_MS = 1000;

/**
 * Refuses with 429 past the limit of one of Cloudflare's rate limiters (`shared/limits.ts`). It
 * is handed a keyed hash alone, keeps it in memory for the minute, and stores nothing. A limiter
 * that fails or is slow lets the request through: it guards the site, and must not close it.
 */
export async function limited(
  env: Env,
  limiter: Limiter,
  who: string,
  what: string = limiter,
): Promise<void> {
  // Without its key the Worker hashes nothing, and signs nobody in either.
  if (!hasPepper(env)) return;
  const key = await keyed(env, `${what}:${who}`);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), LIMITER_WAIT_MS);
  });
  const outcome = await Promise.race([env[limiter].limit({ key }), late])
    .catch((error: unknown) => {
      console.error('limiter', limiter, kindOf(error));
      return null;
    })
    .finally(() => clearTimeout(timer));
  if (outcome?.success === false) throw await tooMany(env, LIMITER_SECONDS, Date.now());
}

/**
 * At most `limit` of something in a day (by UTC), counted in the database. For what is written down:
 * however many addresses a flood comes from, it cannot use up the free plan's day. `what` names
 * everyone's together, or one account's by a keyed hash of its own. It ends with the day, not a
 * day after the first one, so it does not tell when that was. Past the limit it is not even
 * counted: the count comes back only when it went up.
 */
export async function capped(env: Env, what: string, limit: number, now: number): Promise<void> {
  const until = (Math.floor(now / DAY_MS) + 1) * DAY_MS;
  const row = await first(
    env.DB.prepare(
      `INSERT INTO counters (key, until, count) VALUES (?1, ?2, 1)
         ON CONFLICT (key) DO UPDATE SET
           count = CASE WHEN counters.until > ?3 THEN counters.count + 1 ELSE 1 END,
           until = ?2
         WHERE counters.until <= ?3 OR counters.count < ?4
         RETURNING count`,
    ).bind(what, until, now, limit),
  );
  if (!row) throw await tooMany(env, Math.ceil((until - now) / 1000), now);
}

/** The caller's internet address, as Cloudflare reports it; tests and local runs have none. */
export function address(request: Request): string {
  return request.headers.get('CF-Connecting-IP') ?? 'local';
}
