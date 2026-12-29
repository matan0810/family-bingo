import { COLORS, NO_COLOR } from '../../shared/game/config';
import { autoEmoji } from '../../shared/game/logic';

/** The people of a group that is not on screen, with their emojis and colours. */
export function facesOf<T extends { name: string; emoji?: string }>(people: readonly T[]) {
  const names = people.map((p) => p.name);
  const looks = Object.fromEntries(people.flatMap((p) => (p.emoji ? [[p.name, p.emoji]] : [])));
  return people.map((p) => {
    const emoji = p.emoji ?? autoEmoji(p.name, names, looks);
    return { ...p, emoji, color: COLORS.get(emoji) ?? NO_COLOR };
  });
}
