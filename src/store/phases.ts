/**
 * Running the game: moving between the phases, making cards, ending. Every step asks first. Each
 * returns whether it went ahead, for the settings sheet to close on the new phase.
 */
import { strings } from '../i18n/current';
import * as server from '../server/actions';
import { typedWord } from '../ui/ask';
import { nextSize, nextWin, poolFor, sizeOf } from './select';
import { getState } from './store';

export function startRating() {
  const t = strings();
  if (!window.confirm(getState().ratings.length ? t.backToRatingAsk : t.toRatingAsk)) return false;
  void server.moveTo('rate');
  return true;
}
export function backToEntry() {
  if (!window.confirm(strings().toEntryAsk)) return false;
  void server.moveTo('entry');
  return true;
}
export function backToRating() {
  if (!typedWord(strings().playToRatingAsk)) return false;
  void server.moveTo('rate');
  return true;
}
export function resetGame() {
  if (!typedWord(strings().resetAsk)) return false;
  void server.moveTo('entry');
  return true;
}
/** After the game: the results are in the history already. */
export function newGame() {
  if (!window.confirm(strings().newGameAsk)) return false;
  void server.moveTo('entry');
  return true;
}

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
  void server.deal(size, win);
  return true;
}

export function endGame() {
  if (!window.confirm(strings().endGameAsk)) return false;
  void server.end();
  return true;
}

/** A new card for one player in the middle of a game: too hard, say. Their marks start over. */
export async function newCard(p: string): Promise<boolean> {
  const s = getState();
  const t = strings();
  const N = sizeOf(s) ** 2;
  if (s.game.status !== 'play' || !s.game.cards[p]) return false;
  // Told only to who may know it: the owner's server counts for itself.
  if (!s.hidden && poolFor(s, p).length < N) {
    window.alert(t.newCardShort(p, N));
    return false;
  }
  if (!window.confirm(t.newCardAsk(p, s.marks[p]?.marked.length ?? 0))) return false;
  return server.newCard(p);
}
