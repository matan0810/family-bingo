/** Marking cells, and the "also on your card" offers. */
import { bingoCells, isBlackout } from '../../shared/game/logic';
import { ref, serverTimestamp } from './firebase';
import { cardOf, marksOf, sizeOf } from './select';
import { getState, update, type State } from './store';
import { inBatch } from './write';

/** Marks a cell of my card or takes the mark back, with its journal entry, in one batch. */
export function toggle(id: string) {
  const s = getState();
  const { me } = s;
  if (s.game.status !== 'play' || !me) return;
  const ids = cardOf(s, me);
  // Left on screen from before a new card.
  if (!ids.includes(id)) return;
  const was = s.marks[me];
  const on = new Set(marksOf(s, me));
  const marking = !on.has(id);
  if (marking) on.add(id);
  else on.delete(id);
  // Missing on iPhones, whatever the types say.
  if ('vibrate' in navigator) navigator.vibrate(25);

  const bingo = bingoCells(ids, on, sizeOf(s)).size > 0;
  const blackout = isBlackout(ids, on);
  // A time the server has set stays. One still on its way (offline) reads as null: ask again.
  const time = (now: boolean, before: boolean | undefined, at: unknown) =>
    now ? (before && at) || serverTimestamp() : null;
  void inBatch((b) => {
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
