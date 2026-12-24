/** What the players do, as Firestore writes. The rules (firestore.rules) check every one. */

import { anotherCard, bingoCells, isBlackout, makeCards } from '../../shared/game/logic';
import type { Win } from '../../shared/game/config';
import type { Item, Suggestion } from '../../shared/game/types';
import { strings } from '../i18n/current';
import { cardOf, marksOf, ranking, rulesOf, sizeOf, summaryOf, winOf } from '../store/select';
import { getState } from '../store/store';
import { setTextHere } from '../store/texts';
import { getDoc, newRef, ref, serverTimestamp } from './firebase';
import { str } from '../game/parse';
import { add, clearMarks, EMPTY_MARKS, inBatch, remove, set, writeGame } from './write';

export const readText = async (id: string) =>
  str((await getDoc(ref('texts', id))).data(), 'text') || null;

/** Who a prediction is about, and its text apart from it: the rules guard the text. */
export function addPrediction(about: string[], text: string) {
  const { me } = getState();
  const item = newRef('items');
  setTextHere(item.id, text);
  return inBatch((b) => {
    b.set(item, { about, author: me, weight: 1, at: serverTimestamp() });
    b.set(ref('texts', item.id), { text });
  });
}
export const deletePrediction = (id: string) =>
  inBatch((b) => {
    b.delete(ref('items', id));
    b.delete(ref('texts', id));
  });
export const setText = (id: string, text: string) => set('texts', id, { text });

export function rate(id: string, stars: number) {
  const { me } = getState();
  return set('ratings', `${id}_${me ?? ''}`, { item: id, player: me, stars });
}
export function suggest(i: Item, text: string) {
  const s = getState();
  return add('suggestions', {
    item: i.id,
    from: s.me,
    fromUid: s.uid,
    toUid: s.claims[i.author],
    text,
    at: serverTimestamp(),
  });
}
/** The new text in and the suggestion gone, together. */
export const acceptSuggestion = ({ id, item, text }: Omit<Suggestion, 'from'>) =>
  inBatch((b) => {
    b.set(ref('texts', item), { text });
    b.delete(ref('suggestions', id));
  });
export const declineSuggestion = (id: string) => remove('suggestions', id);

/** My marks, and the journal's entry of the one that changed, in one batch. */
export async function mark(id: string, marking: boolean) {
  const s = getState();
  const { me } = s;
  if (!me) return false;
  const was = s.marks[me];
  const ids = cardOf(s, me);
  const on = new Set(marksOf(s, me));
  if (marking) on.add(id);
  else on.delete(id);
  const bingo = bingoCells(ids, on, sizeOf(s)).size > 0;
  const blackout = isBlackout(ids, on);
  // A time the server has set stays. One still on its way (offline) reads as null: ask again.
  const time = (now: boolean, before: boolean | undefined, at: unknown) =>
    now ? (before && at) || serverTimestamp() : null;
  return inBatch((b) => {
    b.set(ref('marks', me), {
      marked: [...on],
      bingo,
      blackout,
      bingoAt: time(bingo, was?.bingo, was?.bingoAt),
      blackoutAt: time(blackout, was?.blackout, was?.blackoutAt),
    });
    const entry = ref('events', `${id}_${me}`);
    if (marking) b.set(entry, { item: id, player: me, at: serverTimestamp() });
    else b.delete(entry);
  });
}
export async function setLook(emoji: string) {
  const { me } = getState();
  return me !== null && set('looks', me, { e: emoji });
}

// ---- the phases ----

/** Everyone's marks and the journal are emptied with the change, in one batch. */
const writeAfresh = (state: Record<string, unknown>, denied?: string) =>
  inBatch((b) => {
    b.set(ref('game', 'state'), state);
    clearMarks(b);
  }, denied);

export function moveTo(status: 'entry' | 'rate') {
  const played = ['play', 'ended'].includes(getState().game.status);
  if (status === 'entry')
    return played ? writeAfresh({ status, cards: {} }) : writeGame({ status, cards: {} });
  const state = { status, cards: {}, at: serverTimestamp() };
  return played ? writeAfresh(state) : writeGame(state);
}

// A full card is stored as no field at all, so it works under rules from before the choice.
const winField = (win: Win) => (win === 'line' ? { win } : {});

export function deal(size: number, win: Win) {
  const s = getState();
  const cards = makeCards({ players: s.config.players, ...rulesOf(s, size * size) });
  return writeAfresh(
    { status: 'play', cards, size, ...winField(win), at: serverTimestamp() },
    win === 'line' ? strings().deniedLine : undefined,
  );
}

/** The results and the prophets go to the history. */
export function end() {
  const s = getState();
  const size = sizeOf(s);
  return inBatch((b) => {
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
}

export function newCard(p: string) {
  const s = getState();
  const card = anotherCard(p, s.game.cards[p] ?? [], rulesOf(s, sizeOf(s) ** 2));
  return inBatch((b) => {
    b.set(ref('game', 'state'), { ...s.game, cards: { ...s.game.cards, [p]: card } });
    b.set(ref('marks', p), EMPTY_MARKS);
    for (const [id, e] of Object.entries(s.events)) if (e.player === p) b.delete(ref('events', id));
  });
}

export const freeName = (p: string) => remove('players', p);
