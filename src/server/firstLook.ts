/** The emoji this person starts a game with, kept on the device; with a card, it is the card's (friends/known.ts). */
import { COLORS } from '../../shared/game/config';
import { readSaved, writeSaved } from '../hooks/storage';
import { createValue } from '../hooks/value';
import { SAVED } from '../saved';
import { emojiOf } from '../store/select';
import { getState } from '../store/store';
import { setLook } from './actions';

function read() {
  const saved = readSaved(SAVED.emoji);
  return saved !== null && COLORS.has(saved) ? saved : null;
}
const look = createValue(read());
export const useFirstLook = look.useValue;

export function saveFirstLook(emoji: string | null) {
  writeSaved(SAVED.emoji, emoji);
  look.set(emoji);
}

/** Just in a game: takes it, unless an emoji was chosen in it before or someone else has this one. */
export function takeFirstLook() {
  const emoji = look.get();
  const s = getState();
  const { me } = s;
  if (emoji === null || me === null || s.looks[me]) return;
  if (s.config.players.some((p) => p !== me && emojiOf(s, p) === emoji)) return;
  void setLook(emoji);
}
