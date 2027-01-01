import type { Friend, FriendsView } from '../../../shared/friends/view';
import { companionsOf, type Known } from '../companions';
import { first, int, rows, text, type Row, type Sql } from '../sql';

// Whom a person knows, and what they may see of them. Everything told or done about friends
// starts here, so nobody is reached by an id they were not shown.

interface Of {
  user: string;
}
interface Everyone {
  card: FriendsView['card'];
  asking: (Friend & Of)[];
  friends: (Friend & Of)[];
  /** `asked`: by me, and no yes has come. `asks`: they asked me, and I am yet to answer. */
  met: (Known & { asked: boolean; asks: boolean })[];
  blocked: FriendsView['blocked'];
  /** Requests of mine that wait. */
  sent: number;
}

const friendIn = (row: Row): Friend & Of => ({
  id: text(row, 'id'),
  name: text(row, 'nickname'),
  emoji: text(row, 'emoji'),
  user: text(row, 'other'),
});

export async function everyoneOf(sql: Sql, user: string): Promise<Everyone> {
  const [card, ties, blocks, companions] = await Promise.all([
    first(sql.prepare('SELECT nickname, emoji FROM friend_cards WHERE user = ?1').bind(user)),
    // Whoever I asked may have no card: nothing of theirs is told before their yes.
    rows(
      sql
        .prepare(
          `SELECT t.*, c.nickname, c.emoji FROM (
             SELECT id, high AS other, asker, asked_at, accepted_at, refused FROM friendships
              WHERE low = ?1
             UNION ALL
             SELECT id, low, asker, asked_at, accepted_at, refused FROM friendships
              WHERE high = ?1) t
             LEFT JOIN friend_cards c ON c.user = t.other
            ORDER BY t.asked_at DESC, t.id`,
        )
        .bind(user),
    ),
    rows(
      sql
        .prepare(
          `SELECT id, user, blocked, nickname FROM blocks WHERE user = ?1 OR blocked = ?1
            ORDER BY created_at DESC, id`,
        )
        .bind(user),
    ),
    companionsOf(sql, user),
  ]);
  const friends = ties.filter((row) => row.accepted_at !== null).map(friendIn);
  const requests = ties.filter((row) => row.accepted_at === null);
  const sent = requests.filter((row) => row.asker === user).map((row) => text(row, 'other'));
  const asking = requests
    .filter((row) => row.asker !== user && int(row, 'refused') === 0)
    .map(friendIn);
  // A block hides each from the other.
  const hidden = new Set([
    ...friends.map((one) => one.user),
    ...blocks.flatMap((row) => [text(row, 'user'), text(row, 'blocked')]),
  ]);
  return {
    card: card && { name: text(card, 'nickname'), emoji: text(card, 'emoji') },
    asking,
    friends: friends.sort((a, b) => a.name.localeCompare(b.name)),
    met: companions
      .filter((one) => !hidden.has(one.user))
      .map((one) => ({
        ...one,
        asked: sent.includes(one.user),
        asks: asking.some(({ user: asker }) => asker === one.user),
      })),
    blocked: blocks
      .filter((row) => row.user === user)
      .map((row) => ({ id: text(row, 'id'), name: text(row, 'nickname') })),
    sent: sent.length,
  };
}

/** What they are told of it: without any account. */
export async function friendsView(sql: Sql, user: string): Promise<FriendsView> {
  const { card, asking, friends, met, blocked } = await everyoneOf(sql, user);
  const shown = ({ id, name, emoji }: Friend): Friend => ({ id, name, emoji });
  return {
    ...(card && { card }),
    asking: asking.map(shown),
    friends: friends.map(shown),
    met: met
      .filter((one) => !one.asks)
      .map(({ id, name, emoji, asked }) => ({
        id,
        name,
        emoji,
        ...(asked && { asked }),
      })),
    blocked,
  };
}

/** Whom a person may invite by name to a group: their friends, and then whoever they met. */
export async function invitees(sql: Sql, user: string): Promise<Known[]> {
  const { friends, met } = await everyoneOf(sql, user);
  return [...friends.map((one) => ({ ...one, chosen: true, friend: true as const })), ...met];
}
