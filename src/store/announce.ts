/** What the player is told when the game moves on: toasts, confetti, "also on your card". */
import type { Game, Marks } from '../../shared/game/types';
import { strings } from '../i18n/current';
import { confetti } from '../ui/confetti';
import { toast } from '../ui/toast';
import { nudge } from './marks';
import { colorOf, who, winOf } from './select';
import { getState } from './store';

export const throwConfetti = (n: number) => {
  const s = getState();
  confetti(
    n,
    s.config.players.map((p) => colorOf(s, p)),
  );
};

/** Tells what changed in the game since the last time. */
export function announceGame(was: Game | null, now: Game) {
  if (was?.status !== 'play') return;
  // The confetti waits for the winner (screens/Ended.tsx).
  if (now.status === 'ended') toast(strings().gameOver);
  const { me } = getState();
  const [before, after] = [was, now].map((g) => String((me && g.cards[me]) ?? ''));
  if (now.status === 'play' && before && after && before !== after) toast(strings().gotNewCard);
}

/** Tells of new bingos and full cards, and of marks that are also on this player's card. */
export function announceMarks(was: Record<string, Marks>, now: Record<string, Marks>) {
  const s = getState();
  for (const [p, m] of Object.entries(now)) {
    const before = was[p];
    if (!before) continue;
    if (!before.blackout && m.blackout) {
      toast(strings().someoneFull(who(s, p)));
      throwConfetti(260);
    } else if (!before.bingo && m.bingo) {
      const wins = winOf(s) === 'line';
      toast(strings().someoneBingo(who(s, p), wins));
      throwConfetti(wins ? 260 : p === s.me ? 140 : 70);
    }
    if (p !== s.me)
      for (const id of m.marked.filter((one) => !before.marked.includes(one))) nudge(p, id);
  }
}
