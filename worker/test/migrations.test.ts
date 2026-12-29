import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { STAMPS } from '../../shared/game/stamps';

const MIGRATIONS = new URL('../migrations/', import.meta.url);

/** The database as it was before a migration, and that migration to run. */
function before(name: string) {
  const db = new DatabaseSync(':memory:');
  const files = readdirSync(MIGRATIONS).sort();
  const run = (file: string) => db.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
  files.slice(0, files.indexOf(name)).forEach(run);
  return { db, migrate: () => run(name) };
}

it('gives a game that ended before there were stamps the same one in both its places', () => {
  const { db, migrate } = before('0011_passport.sql');
  const group = db.prepare(
    "INSERT INTO groups (id, name, invite_hash, created_at, status) VALUES (?, 'x', ?, 0, ?)",
  );
  const past = db.prepare(
    `INSERT INTO past_games (id, group_id, ended_at, title, size, results, prophets)
       VALUES (?, ?, ?, 'x', 3, '[]', '[]')`,
  );
  for (let k = 0; k < 40; k++) {
    group.run(`g${k}`, `h${k}`, k % 2 ? 'ended' : 'play');
    past.run(`old${k}`, `g${k}`, 1);
    past.run(`new${k}`, `g${k}`, 2);
  }
  migrate();
  const stampOf = (table: string, id: string) =>
    String(db.prepare(`SELECT stamp FROM ${table} WHERE id = ?`).get(id)?.stamp);
  const given = new Set<string>();
  for (let k = 0; k < 40; k++) {
    const stamp = stampOf('groups', `g${k}`);
    expect(stampOf('past_games', `old${k}`)).toBe('');
    expect(stampOf('past_games', `new${k}`)).toBe(stamp);
    if (k % 2) {
      expect(STAMPS.write(STAMPS.of(stamp, 'other'))).toBe(stamp);
      given.add(stamp);
    } else expect(stamp).toBe('');
  }
  expect(given.size).toBeGreaterThan(15);
});
