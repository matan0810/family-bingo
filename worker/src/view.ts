/** The group as one of its members may see it. Every answer about a game is made here, and nowhere else. */
import type { Role } from '../../shared/capabilities';
import { marksOf, type CardCell } from '../../shared/game/marks';
import { mayRate } from '../../shared/game/predictions';
import type {
  GroupView,
  MemberView,
  PlayView,
  PredictionView,
  RatingView,
} from '../../shared/view';
import type { Who } from './change';
import type { Sql } from './sql';
import {
  averageOf,
  cardsIn,
  membersIn,
  pastGamesIn,
  predictionsIn,
  ratingsIn,
  suggestionsOf,
  type Stored,
  type StoredRating,
  type Suggested,
} from './stored';

/** Whether a member may read a prediction's words now (DESIGN.md, "What each one sees"). */
function mayRead(who: Who, card: ReadonlySet<string>, p: Stored): boolean {
  if (who.group.status === 'ended' || p.author === who.id) return true;
  // Whatever else goes wrong, nobody reads of themselves before the end.
  if (p.about.includes(who.id)) return false;
  if (who.group.status === 'play') return card.has(p.id);
  return who.group.status === 'rate' && who.role !== 'member';
}

/** How many predictions there are about each, for all to know while they are written. */
function countsOf(predictions: readonly Stored[]): GroupView['counts'] {
  const about: Record<string, number> = {};
  for (const [subject] of predictions.map((p) => p.about))
    if (subject) about[subject] = (about[subject] ?? 0) + 1;
  return { about, general: predictions.filter((p) => !p.about.length).length };
}

/** How far a rater has come. */
function progressOf(
  member: string,
  predictions: readonly Stored[],
  ratings: readonly StoredRating[],
) {
  const given = new Set(ratings.filter((r) => r.member === member).map((r) => r.prediction));
  const theirs = predictions.filter((p) => mayRate(p, member));
  return { member, done: theirs.filter((p) => given.has(p.id)).length, total: theirs.length };
}

/** What the cards will be drawn by, for whoever makes them: never the words, nor whose they are. */
function drawingOf(
  predictions: readonly Stored[],
  ratings: readonly StoredRating[],
): NonNullable<RatingView['drawing']> {
  const averages = averageOf(ratings);
  return predictions.map(({ id, about }) => ({ id, about, stars: averages.get(id) ?? null }));
}

const isRater = ({ role }: { role: Role }) => role !== 'member';

/** The rating, as `who` may see it: how far each has come, and of the stars only their own. */
function ratingView(
  who: Who,
  members: readonly MemberView[],
  predictions: readonly Stored[],
  ratings: readonly StoredRating[],
  suggestions: readonly Suggested[],
): RatingView {
  return {
    progress: members
      .filter((m) => isRater(m) && !m.away)
      .map((m) => progressOf(m.id, predictions, ratings)),
    mine: ratings
      .filter((r) => r.member === who.id)
      .map(({ prediction, stars }) => ({ prediction, stars })),
    received: suggestions
      .filter((s) => s.author === who.id)
      .map(({ id, prediction, from, text }) => ({ id, prediction, from, text })),
    sent: suggestions.filter((s) => s.from === who.id).map((s) => s.prediction),
    ...(isRater(who) && { drawing: drawingOf(predictions, ratings) }),
  };
}

type Cards = ReadonlyMap<string, readonly CardCell[]>;
/** The cells of a card that are marked, by their predictions. */
const markedOn = (card: readonly CardCell[]) =>
  card.flatMap(({ prediction, markedAt }) =>
    prediction && markedAt !== null ? [{ prediction, at: markedAt }] : [],
  );

/** The game on: my card whole, and of each other's how it stands and the marks that I have too. */
function playView(cards: Cards, me: string, size: number): PlayView {
  const mine = cards.get(me) ?? [];
  const onMine = new Set(mine.map((cell) => cell.prediction));
  return {
    card: mine.map((cell) => cell.prediction),
    scores: [...cards].map(([member, card]) => {
      const { marked, bingoAt, blackoutAt } = marksOf(card, size);
      return {
        member,
        cells: card.length,
        marked: marked.length,
        ...(bingoAt && { bingoAt: bingoAt.seconds * 1000 }),
        ...(blackoutAt && { fullAt: blackoutAt.seconds * 1000 }),
      };
    }),
    also: [...cards]
      .filter(([member]) => member !== me)
      .flatMap(([member, card]) =>
        markedOn(card)
          .filter((m) => onMine.has(m.prediction))
          .map((m) => ({ member, ...m })),
      ),
    mine: markedOn(mine),
  };
}

/** Every card, once the game ended. */
const cardsView = (cards: Cards) =>
  Object.fromEntries(
    [...cards].map(([member, card]) => [
      member,
      card.map(({ prediction, markedAt }) => ({ prediction, at: markedAt })),
    ]),
  );

export async function viewOf(sql: Sql, who: Who): Promise<GroupView> {
  const { group, id: me } = who;
  const { status } = group;
  const [rating, ended] = [status === 'rate', status === 'ended'];
  const dealt = status === 'play' || ended;
  const [members, predictions, ratings, suggestions, cards, history] = await Promise.all([
    membersIn(sql, group.id),
    predictionsIn(sql, group.id),
    rating || ended ? ratingsIn(sql, group.id) : [],
    rating ? suggestionsOf(sql, group.id, me) : [],
    dealt ? cardsIn(sql, group.id) : new Map<string, never[]>(),
    pastGamesIn(sql, group.id),
  ]);
  const onMine = new Set((cards.get(me) ?? []).flatMap((cell) => cell.prediction ?? []));
  return {
    id: group.id,
    title: group.title,
    symbols: group.symbols,
    stamp: group.stamp,
    version: group.version,
    me,
    members,
    status,
    ...(group.size !== null && { size: group.size }),
    win: group.win,
    ceremony: group.ceremony,
    ...(group.startedAt !== null && { startedAt: group.startedAt }),
    counts: countsOf(predictions),
    predictions: predictions
      .filter((p) => mayRead(who, onMine, p))
      .map(({ author, ...p }): PredictionView => {
        const told = status !== 'play' || author === me;
        return { ...p, ...(told && { author }) };
      }),
    history,
    ...(rating && { rating: ratingView(who, members, predictions, ratings, suggestions) }),
    ...(dealt && { play: playView(cards, me, group.size ?? 0) }),
    ...(ended && { reveal: { cards: cardsView(cards), ratings } }),
  };
}
