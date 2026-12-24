import { GENERAL } from '../config';
import type { Item } from '../game/types';
import { colorOf, emojiOf } from '../store/select';
import { useGame } from '../store/store';

/** A player's emoji, in a circle of its colour. */
export function Avatar({ player }: { player: string }) {
  const s = useGame();
  return (
    <span className="av" style={{ '--c': colorOf(s, player) }}>
      {emojiOf(s, player)}
    </span>
  );
}

export function GeneralAvatar() {
  return (
    <span className="av" style={{ '--c': GENERAL.color }}>
      {GENERAL.emoji}
    </span>
  );
}

/** Everyone a prediction is about, or the globe of a general event. */
export function AboutAvatars({ item }: { item: Item }) {
  if (!item.about.length) return <GeneralAvatar />;
  return item.about.map((p) => <Avatar key={p} player={p} />);
}
