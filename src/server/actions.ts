/** What the players do, as requests to the server, which checks every one. */
import { bingoCells, isBlackout } from '../../shared/game/logic';
import type { Status, Win } from '../../shared/game/config';
import type { Item, Marks, Suggestion } from '../../shared/game/types';
import { strings } from '../i18n/current';
import { announceMarks } from '../store/announce';
import { cardOf, marksOf, sizeOf } from '../store/select';
import { getState, update } from '../store/store';
import { idOf, send } from './group';

/** The texts come with the predictions: one that did not may not be read. */
export const readText = () => Promise.resolve(null);

export const addPrediction = (about: string[], text: string) =>
  send('POST', '/predictions', { about: about.map(idOf), text });
export const deletePrediction = (id: string) => send('DELETE', `/predictions/${id}`);
export const setText = (id: string, text: string) =>
  send('POST', `/predictions/${id}/text`, { text });
export const suggest = (item: Item, text: string) =>
  send('POST', `/predictions/${item.id}/suggestion`, { text });
export const acceptSuggestion = ({ id }: Omit<Suggestion, 'from'>) =>
  send('POST', `/suggestions/${id}`);
export const declineSuggestion = (id: string) => send('DELETE', `/suggestions/${id}`);

/** Drawn at once: a rater goes through dozens. */
export function rate(id: string, stars: number) {
  const { me, ratings, hidden } = getState();
  if (me === null) return Promise.resolve(false);
  const others = ratings.filter((r) => r.item !== id || r.player !== me);
  const mine = hidden?.progress[me];
  const first = others.length === ratings.length;
  update({
    ratings: [...others, { item: id, player: me, stars }],
    ...(hidden &&
      mine &&
      first && {
        hidden: {
          ...hidden,
          progress: { ...hidden.progress, [me]: { ...mine, done: mine.done + 1 } },
        },
      }),
  });
  return send('POST', `/predictions/${id}/stars`, { stars });
}

/** Drawn at once too, with the bingo it makes. */
export function mark(id: string, marking: boolean) {
  const s = getState();
  const { me } = s;
  // A cell whose prediction was deleted is free, and stays so.
  if (me === null || !s.items.some((i) => i.id === id)) return Promise.resolve(false);
  const now = { seconds: Date.now() / 1000 };
  const was = s.marks[me];
  const on = new Set(marksOf(s, me));
  if (marking) on.add(id);
  else on.delete(id);
  const ids = cardOf(s, me);
  const bingo = bingoCells(ids, on, sizeOf(s)).size > 0;
  const blackout = isBlackout(ids, on);
  const mine: Marks = {
    marked: [...on],
    bingo,
    blackout,
    bingoAt: bingo ? (was?.bingoAt ?? now) : null,
    blackoutAt: blackout ? (was?.blackoutAt ?? now) : null,
  };
  const key = `${id}_${me}`;
  const events = Object.fromEntries(Object.entries(s.events).filter(([k]) => k !== key));
  const marks = { ...s.marks, [me]: mine };
  update({
    marks,
    events: marking ? { ...events, [key]: { item: id, player: me, at: now } } : events,
  });
  announceMarks(s.marks, marks);
  return send('POST', `/predictions/${id}/mark`, { on: marking });
}

export const setLook = (emoji: string) =>
  send('POST', '/emoji', { emoji }, { 'name-taken': strings().group.emojiTaken });

const move = (to: Status, more = {}) =>
  send('POST', '/phase', { from: getState().game.status, to, ...more });
export const moveTo = (to: 'entry' | 'rate') => move(to);
export const deal = (size: number, win: Win) =>
  move('play', { deal: { size, win, tune: getState().pick.tune } });
export const end = () => move('ended');
export const newCard = (player: string) => send('POST', `/members/${idOf(player)}/card`);
export const freeName = (player: string) => send('POST', `/members/${idOf(player)}/release`);
