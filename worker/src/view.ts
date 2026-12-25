import { ROLES } from '../../shared/capabilities';
import type { PastResult, Prophet } from '../../shared/game/types';
import { averageStars } from '../../shared/game/logic';
import { marksOf } from '../../shared/game/marks';
import type { GroupView, MemberView, PastGameView, PredictionView } from '../../shared/view';
import type { Who } from './change';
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

/** Nobody rates what is about them or by them. */
export const mayRate = (p: Stored, member: string) =>
  p.author !== member && !p.about.includes(member);

/** Whether a member may read a prediction's words now (DESIGN.md, "What each one sees"). */
function mayRead(who: Who, card: ReadonlySet<string>, p: Stored): boolean {
  if (who.group.status === 'ended' || p.author === who.id) return true;
  // Whatever else goes wrong, nobody reads of themselves before the end.
  if (p.about.includes(who.id)) return false;
  if (who.group.status === 'play') return card.has(p.id);
  return who.group.status === 'rate' && who.role !== 'member';
}

/** The group as `who` may see it. Every answer about a game is made here, and nowhere else. */
export async function viewOf(sql: Sql, who: Who): Promise<GroupView> {
  const { group, id: me } = who;
  const { status } = group;
  const rating = status === 'rate';
  const dealt = status === 'play' || status === 'ended';
  const [members, predictions, ratings, cards, history, suggestions] = await Promise.all([
    membersIn(sql, group.id),
    predictionsIn(sql, group.id),
    rating || status === 'ended' ? ratingsIn(sql, group.id) : [],
    dealt ? cardsIn(sql, group.id) : new Map<string, never[]>(),
    rows(
      sql
        .prepare('SELECT * FROM past_games WHERE group_id = ?1 ORDER BY ended_at DESC, id')
        .bind(group.id),
    ),
    rating
      ? rows(
          sql
            .prepare(
              `SELECT s.id, s.prediction, s.member, s.text, p.author FROM suggestions s
                 JOIN predictions p ON p.id = s.prediction
                WHERE p.group_id = ?1 AND (s.member = ?2 OR p.author = ?2)
                ORDER BY s.created_at, s.id`,
            )
            .bind(group.id, me),
        )
      : [],
  ]);

  const mine = cards.get(me) ?? [];
  const onMine = new Set(mine.flatMap((cell) => cell.prediction ?? []));
  const about: Record<string, number> = {};
  for (const [subject] of predictions.map((p) => p.about))
    if (subject) about[subject] = (about[subject] ?? 0) + 1;

  const view: GroupView = {
    id: group.id,
    title: group.title,
    symbols: group.symbols,
    version: group.version,
    me,
    members,
    ...(group.offeredTo && (who.role === 'owner' || group.offeredTo === me)
      ? { offeredTo: group.offeredTo }
      : {}),
    status,
    ...(group.size !== null && { size: group.size }),
    win: group.win,
    ceremony: group.ceremony,
    ...(group.startedAt !== null && { startedAt: group.startedAt }),
    counts: { about, general: predictions.filter((p) => !p.about.length).length },
    predictions: predictions
      .filter((p) => mayRead(who, onMine, p))
      .map(({ author, ...p }): PredictionView => {
        const told = status !== 'play' || author === me;
        return { ...p, ...(told && { author }) };
      }),
    history: history.map(pastGame),
  };

  if (rating) {
    const averages = averageOf(ratings);
    view.rating = {
      progress: members
        .filter((m) => m.role !== 'member' && !m.away)
        .map((m) => {
          const given = new Set(ratings.filter((r) => r.member === m.id).map((r) => r.prediction));
          const theirs = predictions.filter((p) => mayRate(p, m.id));
          return {
            member: m.id,
            done: theirs.filter((p) => given.has(p.id)).length,
            total: theirs.length,
          };
        }),
      mine: ratings
        .filter((r) => r.member === me)
        .map(({ prediction, stars }) => ({ prediction, stars })),
      received: suggestions
        .filter((s) => s.author === me)
        .map((s) => ({
          id: text(s, 'id'),
          prediction: text(s, 'prediction'),
          from: text(s, 'member'),
          text: text(s, 'text'),
        })),
      sent: suggestions.filter((s) => s.member === me).map((s) => text(s, 'prediction')),
      ...(who.role !== 'member' && {
        drawing: predictions.map((p) => ({
          id: p.id,
          about: p.about,
          stars: averages.get(p.id) ?? null,
        })),
      }),
    };
  }

  if (dealt) {
    const n = group.size ?? 0;
    const marked = (card: typeof mine) =>
      card.flatMap(({ prediction, markedAt }) =>
        prediction && markedAt !== null ? [{ prediction, at: markedAt }] : [],
      );
    view.play = {
      card: mine.map((cell) => cell.prediction),
      scores: [...cards].map(([member, card]) => {
        const { marked, bingoAt, blackoutAt } = marksOf(card, n);
        return {
          member,
          cells: card.length,
          // A cell whose prediction was deleted is free: it counts, so a full card says so.
          marked: marked.length + card.filter((cell) => !cell.prediction).length,
          ...(bingoAt && { bingoAt: bingoAt.seconds * 1000 }),
          ...(blackoutAt && { fullAt: blackoutAt.seconds * 1000 }),
        };
      }),
      also: [...cards].flatMap(([member, card]) =>
        member === me
          ? []
          : marked(card)
              .filter((m) => onMine.has(m.prediction))
              .map((m) => ({ member, ...m })),
      ),
      mine: marked(mine),
    };
  }
  if (status === 'ended')
    view.reveal = {
      cards: Object.fromEntries(
        [...cards].map(([member, card]) => [
          member,
          card.map(({ prediction, markedAt }) => ({ prediction, at: markedAt })),
        ]),
      ),
      ratings,
    };
  return view;
}

/** The average stars of each rated prediction, by the game's own rule. */
export const averageOf = (ratings: readonly StoredRating[]) =>
  averageStars(ratings.map((r) => ({ item: r.prediction, stars: r.stars })));
