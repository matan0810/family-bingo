import { emojiFor } from '../../shared/game/emojis';
import { maybe, rows, text, type Sql } from './sql';

/** Someone a person knows. An account's id never leaves the server: `id` is what names them. */
export interface Known {
  id: string;
  user: string;
  name: string;
  /** What they are seen with. */
  emoji: string;
  /** Whether they chose it, and did not just get it by their place in a game. */
  chosen: boolean;
  friend?: true;
}

/**
 * Whoever has an account and shares a group with me now, the last group first; each once, as they
 * are in the last one we joined together, by their member's id there.
 */
export async function companionsOf(sql: Sql, user: string): Promise<Known[]> {
  const found = await rows(
    sql
      .prepare(
        `SELECT m.group_id, m.id, m.name, m.emoji, m.user FROM members mine
           JOIN members m ON m.group_id = mine.group_id AND m.active = 1
          WHERE mine.user = ?1 ORDER BY mine.joined_at DESC, mine.group_id, m.joined_at, m.id`,
      )
      .bind(user),
  );
  const each = new Map<string, Known>();
  const groups = new Set(found.map((row) => text(row, 'group_id')));
  for (const id of groups) {
    const group = found.filter((row) => row.group_id === id);
    const names = group.map((row) => text(row, 'name'));
    const looks = Object.fromEntries(
      group.flatMap((row) => (row.emoji === null ? [] : [[text(row, 'name'), text(row, 'emoji')]])),
    );
    for (const row of group) {
      const theirs = maybe(row, 'user', text);
      if (theirs === null || theirs === user || each.has(theirs)) continue;
      const name = text(row, 'name');
      each.set(theirs, {
        id: text(row, 'id'),
        user: theirs,
        name,
        emoji: emojiFor(name, names, looks),
        chosen: row.emoji !== null,
      });
    }
  }
  return [...each.values()];
}
