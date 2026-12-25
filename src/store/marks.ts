/** Marking cells, and the "also on your card" offers. */
import { strings } from '../i18n/current';
import * as server from '../server/actions';
import { getToast, toast } from '../ui/toast';
import { cardOf, marksOf } from './select';
import { getState, update, type State } from './store';

/** Marks a cell of my card or takes the mark back. */
export function toggle(id: string) {
  const s = getState();
  const { me } = s;
  if (s.game.status !== 'play' || !me) return;
  const ids = cardOf(s, me);
  // Left on screen from before a new card.
  if (!ids.includes(id)) return;
  // Missing on iPhones, whatever the types say.
  if ('vibrate' in navigator) navigator.vibrate(25);
  void server.mark(id, !marksOf(s, me).has(id));
}

/** A long press on the card: no question asked before, so there is a way back after. */
export function stamp(id: string) {
  const marked = () => marksOf(getState(), getState().me).has(id);
  const was = marked();
  const said = getToast();
  toggle(id);
  if (marked() === was) return;
  const t = strings();
  // A bingo it made has just been told of: that stays the message.
  const told = getToast() === said ? null : getToast().text;
  toast(told ?? (was ? t.markGone : t.markMade), () => {
    if (marked() !== was) toggle(id);
  });
}

/** Offered once a cell in each game. */
const offered = new Set<string>();

/** Whether a cell is on my card, and not marked. */
function canOffer(s: State) {
  const card = cardOf(s, s.me);
  const on = marksOf(s, s.me);
  return (id: string) => s.game.status === 'play' && card.includes(id) && !on.has(id);
}

/** Another player marked a cell: offered here too, if it is on my card and not marked. */
export function nudge(player: string, id: string) {
  const s = getState();
  if (offered.has(id) || !canOffer(s)(id)) return;
  offered.add(id);
  update({ nudges: [...s.nudges, { player, id }] });
}

/** Drops offers that no longer make sense: marked here since, a new card, or the end. */
export function dropOldNudges() {
  const s = getState();
  if (s.game.status !== 'play') offered.clear();
  const can = canOffer(s);
  const nudges = s.nudges.filter((n) => can(n.id));
  if (nudges.length < s.nudges.length) update({ nudges });
}

export function answerNudge(mark: boolean) {
  const s = getState();
  const [now, ...nudges] = s.nudges;
  update({ nudges });
  if (mark && now && !marksOf(s, s.me).has(now.id)) toggle(now.id);
}
