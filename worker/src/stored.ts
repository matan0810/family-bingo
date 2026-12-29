/** A game's rows, read out of the database and checked. What a person may see of them is view.ts's. */
import { ROLES } from '../../shared/capabilities';
import { averageStars } from '../../shared/game/stars';
import type { PastResult, Prophet } from '../../shared/game/types';
import type { MemberView, PastGameView } from '../../shared/view';
import { int, known, maybe, rows, text, type Row, type Sql } from './sql';

/** A prediction as stored: its people by their ids, its subject first. */
export interface Stored {
  id: string;
  author: string;
  about: string[];
  text: string;
  at: number;
}

/** The predictions in the game, the oldest first: none by or about someone who is out. */
export async function predictionsIn(sql: Sql, groupId: string): Promise<Stored[]> {
  const found = await rows(
    sql
      .prepare(
        `SELECT p.id, p.author, p.text, p.created_at,
           (SELECT json_group_array(member) FROM
             (SELECT member FROM about WHERE prediction = p.id ORDER BY place)) AS about
           FROM predictions p JOIN members m ON m.id = p.author
          WHERE p.group_id = ?1 AND m.active = 1
            AND NOT EXISTS (SELECT 1 FROM about a JOIN members x ON x.id = a.member
                             WHERE a.prediction = p.id AND x.active = 0)
          ORDER BY p.created_at, p.id`,
      )
      .bind(groupId),
  );
  return found.map((row) => ({
    id: text(row, 'id'),
    author: text(row, 'author'),
    about: ids(text(row, 'about')),
    text: text(row, 'text'),
    at: int(row, 'created_at'),
  }));
}

const ids = (stored: string): string[] => {
  const list: unknown = JSON.parse(stored);
  return Array.isArray(list) ? list.map(String) : [];
};

export interface StoredRating {
  prediction: string;
  member: string;
  stars: number;
}
export async function ratingsIn(sql: Sql, groupId: string): Promise<StoredRating[]> {
  const found = await rows(
    sql
      .prepare(
        `SELECT r.prediction, r.member, r.stars FROM ratings r
           JOIN predictions p ON p.id = r.prediction WHERE p.group_id = ?1`,
      )
      .bind(groupId),
  );
  return found.map((row) => ({
    prediction: text(row, 'prediction'),
    member: text(row, 'member'),
    stars: int(row, 'stars'),
  }));
}

/** A wording suggested to the author of a prediction. */
export interface Suggested {
  id: string;
  prediction: string;
  author: string;
  from: string;
  text: string;
}
/** Those that `member` suggested, or was suggested. */
export async function suggestionsOf(
  sql: Sql,
  groupId: string,
  member: string,
): Promise<Suggested[]> {
  const found = await rows(
    sql
      .prepare(
        `SELECT s.id, s.prediction, s.member, s.text, p.author FROM suggestions s
           JOIN predictions p ON p.id = s.prediction
          WHERE p.group_id = ?1 AND (s.member = ?2 OR p.author = ?2)
          ORDER BY s.created_at, s.id`,
      )
      .bind(groupId, member),
  );
  return found.map((row) => ({
    id: text(row, 'id'),
    prediction: text(row, 'prediction'),
    author: text(row, 'author'),
    from: text(row, 'member'),
    text: text(row, 'text'),
  }));
}

/** Everyone's cards, each in the order of its places. */
export const cardsIn = async (sql: Sql, groupId: string) =>
  cardsOf(
    await rows(
      sql
        .prepare(
          `SELECT c.member, c.prediction, c.marked_at FROM cards c JOIN members m ON m.id = c.member
            WHERE m.group_id = ?1 ORDER BY m.joined_at, c.member, c.place`,
        )
        .bind(groupId),
    ),
  );

/** Rows of the table `cards`, by whose card each is on. */
export function cardsOf(found: readonly Row[]) {
  const cards = new Map<string, { prediction: string | null; markedAt: number | null }[]>();
  for (const row of found) {
    const member = text(row, 'member');
    const card = cards.get(member) ?? [];
    card.push({
      prediction: maybe(row, 'prediction', text),
      markedAt: maybe(row, 'marked_at', int),
    });
    cards.set(member, card);
  }
  return cards;
}

const memberView = (row: Row): MemberView => ({
  id: text(row, 'id'),
  name: text(row, 'name'),
  role: known(row, 'role', ROLES),
  ...(row.emoji !== null && { emoji: text(row, 'emoji') }),
  ...(int(row, 'active') ? {} : { away: true as const }),
  ...(row.user === null && int(row, 'active') ? { waiting: true as const } : {}),
});

/** The members, those out of the game among them: a past game may name them. */
export const membersIn = async (sql: Sql, groupId: string): Promise<MemberView[]> =>
  (
    await rows(
      sql
        .prepare(
          `SELECT id, name, role, emoji, active, user FROM members
            WHERE group_id = ?1 ORDER BY joined_at, id`,
        )
        .bind(groupId),
    )
  ).map(memberView);

export const pastGame = (row: Row): PastGameView => {
  // Written by the Worker itself (game.ts), from its own typed values.
  const results = JSON.parse(text(row, 'results')) as PastResult[];
  const prophets = JSON.parse(text(row, 'prophets')) as Prophet[];
  return {
    id: text(row, 'id'),
    at: int(row, 'ended_at'),
    title: text(row, 'title'),
    size: int(row, 'size'),
    results,
    prophets,
  };
};

/** The games the group has finished, the last first. */
export async function pastGamesIn(sql: Sql, groupId: string): Promise<PastGameView[]> {
  const found = await rows(
    sql
      .prepare('SELECT * FROM past_games WHERE group_id = ?1 ORDER BY ended_at DESC, id')
      .bind(groupId),
  );
  return found.map(pastGame);
}

/** The average stars of each rated prediction, by the game's own rule. */
export const averageOf = (ratings: readonly StoredRating[]) =>
  averageStars(ratings.map((r) => ({ item: r.prediction, stars: r.stars })));
