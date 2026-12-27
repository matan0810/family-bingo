import type { SiteMessage } from '../../shared/site';
import type { Env } from './env';
import { json } from './http';
import { first, int, text, type Sql } from './sql';

/** What the site's admin tells everyone right now, if anything. */
export async function messageNow(sql: Sql): Promise<SiteMessage | null> {
  const row = await first(
    sql.prepare('SELECT he, en, until FROM site_message WHERE until > ?1').bind(Date.now()),
  );
  if (!row) return null;
  return {
    he: text(row, 'he'),
    ...(row.en !== null && { en: text(row, 'en') }),
    until: int(row, 'until'),
  };
}

/** GET /site: the same for everyone, so it asks nobody who they are: one small read, never a write. */
export async function readSite(_request: Request, env: Env): Promise<Response> {
  return json({ message: await messageNow(env.DB) });
}
