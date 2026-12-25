/**
 * Running the game: moving between the phases, making cards, ending. Every step asks first. Each
 * returns whether it went ahead, for the settings sheet to close on the new phase.
 */
import { strings } from '../i18n/current';
import * as server from '../server/actions';
import { ask, type Question } from '../ui/ask';
import { nextSize, nextWin, poolFor, sizeOf } from './select';
import { getState } from './store';

/** What wipes the cards takes a typed word. */
const wipes = (text: string, yes: string): Question => ({
  text,
  yes,
  danger: true,
  word: strings().typeWord,
});

/**
 * Asks, and goes ahead. While the question stood another admin may have moved the game on: then it
 * was about a phase that is over, and nothing happens.
 */
async function step(question: Question, go: () => unknown): Promise<boolean> {
  const { status } = getState().game;
  if (!(await ask(question)) || getState().game.status !== status) return false;
  void go();
  return true;
}

export function startRating() {
  const t = strings();
  const again = getState().ratings.length > 0;
  return step(
    again
      ? { text: t.backToRatingAsk, yes: t.backToRating }
      : { text: t.toRatingAsk, yes: t.toRating },
    () => server.moveTo('rate'),
  );
}
export function backToEntry() {
  const t = strings();
  return step({ text: t.toEntryAsk, yes: t.toEntry }, () => server.moveTo('entry'));
}
export function backToRating() {
  const t = strings();
  return step(wipes(t.playToRatingAsk, t.playToRating), () => server.moveTo('rate'));
}
export function resetGame() {
  const t = strings();
  return step(wipes(t.resetAsk, t.reset), () => server.moveTo('entry'));
}

export async function startGame() {
  const s = getState();
  const t = strings();
  if (s.game.status !== 'rate') return false;
  const size = nextSize(s);
  const win = nextWin(s);
  const N = size * size;
  const short = s.config.players.filter((p) => poolFor(s, p).length < N);
  if (short.length) {
    await ask({ text: t.notEnough(short.join(', '), N, size) });
    return false;
  }
  return step({ text: t.makeCardsAsk(size, t.wins[win]), yes: t.makeCards }, () =>
    server.deal(size, win),
  );
}

export function endGame() {
  const t = strings();
  return step({ text: t.endGameAsk, yes: t.endGame }, () => server.end());
}

/** A new card for one player in the middle of a game: too hard, say. Their marks start over. */
export async function newCard(p: string): Promise<boolean> {
  const s = getState();
  const t = strings();
  const N = sizeOf(s) ** 2;
  if (s.game.status !== 'play' || !s.game.cards[p]) return false;
  // Told only to who may know it: the owner's server counts for itself.
  if (!s.hidden && poolFor(s, p).length < N) {
    await ask({ text: t.newCardShort(p, N) });
    return false;
  }
  const text = t.newCardAsk(p, s.marks[p]?.marked.length ?? 0);
  if (!(await ask({ text, yes: t.newCard }))) return false;
  return server.newCard(p);
}
