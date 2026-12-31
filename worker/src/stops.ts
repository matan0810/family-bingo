import { STOPS, type Stop } from '../../shared/admin';
import { first, rows, type Sql } from './sql';

/** Whether the site's admin stopped it. */
export const isStopped = async (sql: Sql, what: Stop): Promise<boolean> =>
  (await first(sql.prepare('SELECT what FROM stops WHERE what = ?1').bind(what))) !== undefined;

export async function listStopped(sql: Sql): Promise<Stop[]> {
  const found = await rows(sql.prepare('SELECT what FROM stops'));
  return STOPS.filter((what) => found.some((row) => row.what === what));
}
