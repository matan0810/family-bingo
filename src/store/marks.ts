/** Marking cells, and the "also on your card" offers. */
import { bingoCells, isBlackout } from '../game/logic';
import { ref, serverTimestamp } from './firebase';
import { cardOf, marksOf, sizeOf } from './select';
import { getState, update } from './store';
import { inBatch } from './write';

/** Marks a cell of my card or takes the mark back, with its journal entry, in one batch. */
export function toggle(id: string) {
  const s = getState();
  const { me } = s;
  if (s.game.status !== 'play' || !me) return;
  const ids = cardOf(s, me);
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

/** Offered once a cell. */
const offered = new Set<string>();

/** Another player marked a cell: offered here too, if it is on my card and not marked. */
export function nudge(player: string, id: string) {
  const s = getState();
  if (s.game.status !== 'play' || offered.has(id)) return;
  if (!cardOf(s, s.me).includes(id) || marksOf(s, s.me).has(id)) return;
  offered.add(id);
  update({ nudges: [...s.nudges, { player, id }] });
}

/** Drops offers that no longer make sense: marked here since, or the game has ended. */
export function dropOldNudges() {
  const s = getState();
  const on = marksOf(s, s.me);
  const nudges = s.game.status === 'play' ? s.nudges.filter((n) => !on.has(n.id)) : [];
  if (nudges.length < s.nudges.length) update({ nudges });
}

export function answerNudge(mark: boolean) {
  const s = getState();
  const [now, ...nudges] = s.nudges;
  update({ nudges });
  if (mark && now && !marksOf(s, s.me).has(now.id)) toggle(now.id);
}
