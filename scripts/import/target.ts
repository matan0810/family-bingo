import { isRecord } from '../../shared/check.ts';
import type { Target } from './convert.ts';

/** The members of every group nothing has happened in yet. */
export const EMPTY_GROUPS = `
  SELECT g.id AS group_id, g.created_at, m.id, m.name, m.emoji
    FROM groups g JOIN members m ON m.group_id = g.id
   WHERE g.status = 'entry'
     AND NOT EXISTS (SELECT 1 FROM predictions p WHERE p.group_id = g.id)
     AND NOT EXISTS (SELECT 1 FROM past_games h WHERE h.group_id = g.id)
   ORDER BY m.joined_at, m.id`;

export function targetsOf(rows: readonly unknown[]): Target[] {
  const groups = new Map<string, Target & { members: Target['members'][number][] }>();
  for (const row of rows) {
    if (!isRecord(row)) throw new Error('A row of the database is not one');
    const { group_id, created_at, id, name, emoji } = row;
    if (
      typeof group_id !== 'string' ||
      typeof created_at !== 'number' ||
      typeof id !== 'string' ||
      typeof name !== 'string'
    )
      throw new Error('A row of the database is not a member');
    const group = groups.get(group_id) ?? { id: group_id, createdAt: created_at, members: [] };
    group.members.push({ id, name, emoji: typeof emoji === 'string' ? emoji : null });
    groups.set(group_id, group);
  }
  return [...groups.values()];
}
