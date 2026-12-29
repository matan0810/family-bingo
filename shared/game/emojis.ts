/** The emoji of a player, chosen or not. */
import { COLORS, EMOJIS } from './config';

const FALLBACK_EMOJI = '🙂';

/** The one they chose; without one, that at their place in the list, past those taken. */
export function emojiFor(p: string, players: readonly string[], looks: Record<string, string>) {
  const chosenBy = (x: string) => {
    const e = looks[x];
    return e !== undefined && COLORS.has(e) ? e : undefined;
  };
  const mine = chosenBy(p);
  if (mine !== undefined) return mine;
  const taken = new Set(players.map(chosenBy));
  for (const [k, x] of players.entries()) {
    if (chosenBy(x)) continue;
    const from = [...EMOJIS.slice(k), ...EMOJIS.slice(0, k)];
    const e = from.find(([one]) => !taken.has(one))?.[0] ?? FALLBACK_EMOJI;
    if (x === p) return e;
    taken.add(e);
  }
  return FALLBACK_EMOJI;
}
