import { FAILURES_SHOWN, type Failure } from '../../shared/admin';
import { int, rows, text, type Sql } from './sql';

/**
 * Counts a failure of the server for the admin's page: at what address, by its shape, and what
 * kind of error. Best effort: the database may be what failed.
 */
export async function recordFailure(sql: Sql, place: string, kind: string): Promise<void> {
  try {
    await sql
      .prepare(
        `INSERT INTO failures (place, kind, times, first_at, last_at) VALUES (?1, ?2, 1, ?3, ?3)
           ON CONFLICT (place, kind) DO UPDATE SET times = failures.times + 1, last_at = ?3`,
      )
      .bind(place.slice(0, 100), kind.slice(0, 60), Date.now())
      .run();
  } catch {
    // The caller still gets an answer, and the log line is out.
  }
}

export async function listFailures(sql: Sql): Promise<Failure[]> {
  const found = await rows(
    sql.prepare('SELECT * FROM failures ORDER BY last_at DESC LIMIT ?1').bind(FAILURES_SHOWN),
  );
  return found.map((row) => ({
    where: text(row, 'place'),
    kind: text(row, 'kind'),
    times: int(row, 'times'),
    lastAt: int(row, 'last_at'),
  }));
}
