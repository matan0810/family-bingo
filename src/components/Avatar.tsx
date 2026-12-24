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
