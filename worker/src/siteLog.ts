import {
  isSiteAction,
  SITE_LOG_SHOWN,
  type SiteAction,
  type SiteLogEntry,
} from '../../shared/admin';
import { int, rows, type Sql, type Statement, type Value } from './sql';

/**
 * The line of something the admin does: only the act and its time, never a name or an id. It goes
 * in the act's own batch, before it, and is written only if there is `something` to act on (a
 * query, with its value as ?3).
 */
export function siteLog(
  sql: Sql,
  action: SiteAction,
  something = 'SELECT 1',
  ...value: Value[]
): Statement {
  return sql
    .prepare(`INSERT INTO site_log (at, action) SELECT ?1, ?2 WHERE EXISTS (${something})`)
    .bind(Date.now(), action, ...value);
}

export async function listSiteLog(sql: Sql): Promise<SiteLogEntry[]> {
  const found = await rows(
    sql.prepare('SELECT at, action FROM site_log ORDER BY id DESC LIMIT ?1').bind(SITE_LOG_SHOWN),
  );
  return found.flatMap(({ action, ...row }) =>
    isSiteAction(action) ? [{ at: int(row, 'at'), action }] : [],
  );
}
