/**
 * Running the game: moving between the phases, making cards, ending. Every step asks first. Each
 * returns whether it went ahead, for the settings sheet to close on the new phase.
 */
import { TUNE, type Win } from '../config';
import { cardStats, endStats, makeCards } from '../game/logic';
import type { Cards } from '../game/types';
import { strings } from '../i18n/current';
import { typedWord } from '../ui/ask';
import { newRef, ref, serverTimestamp } from './firebase';
import {
  activeItems,
  itemsById,
  nextSize,
  nextWin,
  poolFor,
  ranking,
  sizeOf,
  weightIn,
  winOf,
} from './select';
import { getState, type State } from './store';
import { clearMarks, EMPTY_MARKS, inBatch, writeGame } from './write';

/** Everyone's marks and the journal are emptied with the change, in one batch. */
const writeAfresh = (state: Record<string, unknown>, denied?: string) =>
  void inBatch((b) => {
    b.set(ref('game', 'state'), state);
    clearMarks(b);
  }, denied);

export function startRating() {
  const t = strings();
  if (!window.confirm(getState().ratings.length ? t.backToRatingAsk : t.toRatingAsk)) return false;
  void writeGame({ status: 'rate', cards: {}, at: serverTimestamp() });
  return true;
}
export function backToEntry() {
  if (!window.confirm(strings().toEntryAsk)) return false;
  void writeGame({ status: 'entry', cards: {} });
  return true;
}
export function backToRating() {
  if (!typedWord(strings().playToRatingAsk)) return false;
  writeAfresh({ status: 'rate', cards: {}, at: serverTimestamp() });
  return true;
}
export function resetGame() {
  if (!typedWord(strings().resetAsk)) return false;
  writeAfresh({ status: 'entry', cards: {} });
  return true;
}
/** After the game: the results are in the history already. */
export function newGame() {
  if (!window.confirm(strings().newGameAsk)) return false;
  writeAfresh({ status: 'entry', cards: {} });
  return true;
}

// A full card is stored as no field at all, so it works under rules from before the choice.
const winField = (win: Win) => (win === 'line' ? { win } : {});

const deal = (s: State, N: number, players: readonly string[] = s.config.players): Cards =>
  makeCards({
    players,
    items: activeItems(s),
    N,
    shared: TUNE.shared[s.pick.tune.shared],
    mix: TUNE.mix[s.pick.tune.mix],
    weight: weightIn(s),
  });

export function startGame() {
  const s = getState();
  const t = strings();
  if (s.game.status !== 'rate') return false;
  const size = nextSize(s);
  const win = nextWin(s);
  const N = size * size;
  const short = s.config.players.filter((p) => poolFor(s, p).length < N);
  if (short.length) {
    window.alert(t.notEnough(short.join(', '), N, size));
    return false;
  }
  if (!window.confirm(t.makeCardsAsk(size, t.wins[win]))) return false;
  writeAfresh(
    { status: 'play', cards: deal(s, N), size, ...winField(win), at: serverTimestamp() },
    win === 'line' ? t.deniedLine : undefined,
  );
  return true;
}

export const summaryOf = (s: State) =>
  endStats({
    players: s.config.players,
    byId: itemsById(s),
    cards: s.game.cards,
    marks: s.marks,
    events: s.events,
    ratings: s.ratings,
    startAt: s.game.at,
  });

/** Ends the game; its results and prophets go to the history. */
export function endGame() {
  if (!window.confirm(strings().endGameAsk)) return false;
  const s = getState();
  const size = sizeOf(s);
  void inBatch((b) => {
    b.set(newRef('history'), {
      at: serverTimestamp(),
      size,
      title: s.config.title,
      results: ranking(s).map(({ p, place, n, bingo, blackout }) => ({
        p,
        place,
        n,
        bingo,
        blackout,
      })),
      prophets: summaryOf(s).prophets.map(({ p, n }) => ({ p, n })),
    });
    // `at` stays the start of play: the journal and the awards count from it.
    b.set(ref('game', 'state'), {
      status: 'ended',
      cards: s.game.cards,
      size,
      ...winField(winOf(s)),
      at: s.game.at ?? serverTimestamp(),
    });
  });
  return true;
}

const TRIES = 6;
/** A new card for one player in the middle of a game: too hard, say. Their marks start over. */
export async function newCard(p: string): Promise<boolean> {
  const s = getState();
  const t = strings();
  const N = sizeOf(s) ** 2;
  const old = s.game.cards[p];
  if (s.game.status !== 'play' || !old) return false;
  if (poolFor(s, p).length < N) {
    window.alert(t.newCardShort(p, N));
    return false;
  }
  if (!window.confirm(t.newCardAsk(p, s.marks[p]?.marked.length ?? 0))) return false;
  // A few tries, for the card that differs most from the old one.
  const same = (card: readonly string[]) => card.filter((id) => old.includes(id)).length;
  const card = Array.from({ length: TRIES }, () => deal(s, N, [p])[p] ?? []).sort(
    (a, b) => same(a) - same(b),
  )[0];
  if (!card) return false;
  return inBatch((b) => {
    b.set(ref('game', 'state'), { ...s.game, cards: { ...s.game.cards, [p]: card } });
    b.set(ref('marks', p), EMPTY_MARKS);
    for (const [id, e] of Object.entries(s.events)) if (e.player === p) b.delete(ref('events', id));
  });
}

const DRY_RUNS = 12;
/** What the tuning gives, averaged over a few dry runs; null while a card cannot be filled. */
export function tunePreview(s: State) {
  const N = nextSize(s) ** 2;
  if (s.config.players.some((p) => poolFor(s, p).length < N)) return null;
  const deals = Array.from({ length: DRY_RUNS }, () => Object.values(deal(s, N)));
  return cardStats(deals, itemsById(s));
}
