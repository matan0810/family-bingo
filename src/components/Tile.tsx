import type { ComponentProps, ReactNode } from 'react';
import { COLORS, NO_COLOR } from '../../shared/game/config';

interface Props extends Omit<ComponentProps<'button'>, 'className'> {
  person: Readonly<{ name: string; emoji: string }>;
  /** Under the name. */
  children?: ReactNode;
}

/** Someone: their emoji, their name, and one tap. Coloured once pressed, or open. */
export function Tile({ person, children, ...rest }: Props) {
  return (
    <button
      type="button"
      className="tile"
      style={{ '--c': COLORS.get(person.emoji) ?? NO_COLOR }}
      {...rest}
    >
      <span className="e" aria-hidden="true">
        {person.emoji}
      </span>
      <bdi>{person.name}</bdi>
      {children}
    </button>
  );
}
