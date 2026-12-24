import type { Env } from './env';
import { json } from './http';
import { first } from './sql';

/** GET /health: the Worker answers and so does its database, with its tables in place. */
export async function health(_request: Request, env: Env): Promise<Response> {
  await first(env.DB.prepare('SELECT COUNT(*) AS n FROM sign_ins'));
  return json({ ok: true });
}
