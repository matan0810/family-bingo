import { EMOJIS } from '../../shared/game/config';

interface Props {
  mine: string | null;
  /** Those someone else has. */
  taken?: ReadonlySet<string>;
  onChoose: (emoji: string) => void;
}

/** Every emoji a player may have. */
export function EmojiGrid({ mine, taken, onChoose }: Props) {
  return (
    <div className="emojis" id="emojis">
      {EMOJIS.map(([emoji, color]) => (
        <button
          key={emoji}
          type="button"
          data-e={emoji}
          style={{ '--c': color }}
          className={emoji === mine ? 'on' : undefined}
          aria-pressed={emoji === mine}
          disabled={emoji !== mine && taken?.has(emoji)}
          onClick={() => onChoose(emoji)}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
