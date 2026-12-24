import {
  MONTH_DAYS,
  USE_BODY_MAX,
  USES_PER_DAY,
  USES_PER_HOUR,
  WEEK_DAYS,
  parseUses,
  dayOfUse,
  USES,
  type AdminUse,
} from '../../shared/usage';
import type { Env } from './env';
import { HttpError, json, readJson } from './http';
import { address, hit } from './rate';
import { int, rows } from './sql';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * POST /uses: what a device did today for the first time, added to the day's sums. Anonymous
 * and never tied to a session, so it is limited by address and for everyone together.
 */
export async function countUses(request: Request, env: Env): Promise<Response> {
  const now = Date.now();
  await hit(env, 'use', address(request), USES_PER_HOUR, 60 * 60, now);
  await hit(env, 'uses', 'everyone', USES_PER_DAY, 24 * 60 * 60, now);
  const uses = parseUses(await readJson(request, USE_BODY_MAX));
  if (!uses) throw new HttpError(400, 'Not a use');
  await env.DB.batch(
    uses.map((event) =>
      env.DB.prepare(
        `INSERT INTO uses (day, event, devices) VALUES (?1, ?2, 1)
           ON CONFLICT (day, event) DO UPDATE SET devices = uses.devices + 1`,
      ).bind(dayOfUse(now), event),
    ),
  );
  return json({ ok: true }, 201);
}

/** The sums for `GET /admin`: the last week and the last month, today in both. */
export async function listUses(env: Env, now: number = Date.now()): Promise<AdminUse[]> {
  const since = (days: number) => dayOfUse(now - (days - 1) * DAY_MS);
  const found = await rows(
    env.DB.prepare(
      `SELECT event, SUM(CASE WHEN day >= ?1 THEN devices ELSE 0 END) AS week,
              SUM(devices) AS month
         FROM uses WHERE day >= ?2 GROUP BY event`,
    ).bind(since(WEEK_DAYS), since(MONTH_DAYS)),
  );
  // In the list's order. A use no longer counted stays in the table until its time, unshown.
  return USES.flatMap((event) => {
    const row = found.find((r) => r.event === event);
    return row ? [{ event, week: int(row, 'week'), month: int(row, 'month') }] : [];
  });
}
