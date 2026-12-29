import { STATUSES, WINS } from '../../shared/game/config';
import { marksOf } from '../../shared/game/marks';
import { scoreRows, winnersOf } from '../../shared/game/places';
import { STAMPS } from '../../shared/game/stamps';
import type { GroupSummary } from '../../shared/view';
import type { Env } from './env';
import { json } from './http';
import { userOf } from './session';
import { int, known, rows, symbolsIn, text, type Row } from './sql';
import { cardsOf, pastGame } from './stored';

// The list of my games, for the home screen and the passport.

/** GET /groups: the groups of the person signed in, the last joined first, and how each stands. */
export async function readGroups(request: Request, env: Env): Promise<Response> {
  const user = await userOf(request, env);
  const [found, dealt, past] = await Promise.all([
    rows(
      env.DB.prepare(
        `SELECT g.id, g.name AS title, g.status, g.size, g.win, g.started_at, g.symbols, mine.id AS me, m.id AS member,
                m.name, m.emoji,
                CASE WHEN m.id = mine.id
                  THEN (SELECT COUNT(*) FROM predictions p WHERE p.author = m.id) END AS wrote
           FROM members mine JOIN groups g ON g.id = mine.group_id
           JOIN members m ON m.group_id = g.id AND m.active = 1
          WHERE mine.user = ?1 ORDER BY mine.joined_at DESC, g.id, m.joined_at, m.id`,
      ).bind(user),
    ),
    rows(
      env.DB.prepare(
        `SELECT c.member, c.prediction, c.marked_at FROM members mine
           JOIN groups g ON g.id = mine.group_id AND g.status IN ('play', 'ended')
           JOIN members m ON m.group_id = g.id JOIN cards c ON c.member = m.id
          WHERE mine.user = ?1 ORDER BY c.member, c.place`,
      ).bind(user),
    ),
    rows(
      env.DB.prepare(
        `SELECT p.*, mine.id AS me FROM members mine JOIN past_games p ON p.group_id = mine.group_id
          WHERE mine.user = ?1 ORDER BY p.ended_at DESC, p.id`,
      ).bind(user),
    ),
  ]);
  const cards = cardsOf(dealt);
  const byGroup = new Map<string, Row[]>();
  for (const row of found) {
    const id = text(row, 'id');
    byGroup.set(id, [...(byGroup.get(id) ?? []), row]);
  }
  return json(
    [...byGroup].map(([id, people]) => ({
      ...summaryOf(id, people, cards),
      past: past.filter((row) => row.group_id === id).flatMap(myPart),
    })),
  );
}

/** What a finished game was for the person who asks; nothing if they did not play it. */
function myPart(row: Row) {
  const { title, at, results } = pastGame(row);
  const mine = results.find((r) => r.p === row.me);
  if (!mine) return [];
  const stamp = STAMPS.of(row.stamp, text(row, 'id'));
  return [{ title, symbols: symbolsIn(row), stamp, at, place: mine.place, n: mine.n }];
}

/** One of them, from a row for each of its people. */
function summaryOf(
  id: string,
  people: readonly Row[],
  cards: ReturnType<typeof cardsOf>,
): GroupSummary {
  const [group] = people;
  if (!group) throw new Error('A group with nobody in it');
  const names = new Map(people.map((row) => [text(row, 'member'), text(row, 'name')]));
  const mine = people.find((row) => row.member === row.me);
  const summary: GroupSummary = {
    id,
    title: text(group, 'title'),
    symbols: symbolsIn(group),
    status: known(group, 'status', STATUSES),
    members: people.map((row) => ({
      name: text(row, 'name'),
      ...(row.emoji !== null && { emoji: text(row, 'emoji') }),
    })),
    me: names.get(text(group, 'me')) ?? '',
    wrote: mine ? int(mine, 'wrote') : 0,
    ...(group.started_at !== null && { startedAt: int(group, 'started_at') }),
  };
  const players = [...names.keys()].filter((member) => cards.has(member));
  if (!players.length) return summary;
  const size = int(group, 'size');
  const marks = Object.fromEntries(
    players.map((member) => [member, marksOf(cards.get(member) ?? [], size)]),
  );
  return {
    ...summary,
    // A cell whose prediction was deleted is free.
    card: (cards.get(text(group, 'me')) ?? []).map(
      (cell) => cell.markedAt !== null || cell.prediction === null,
    ),
    first: winnersOf(scoreRows(players, marks, known(group, 'win', WINS))).map(
      ({ p }) => names.get(p) ?? '',
    ),
  };
}
