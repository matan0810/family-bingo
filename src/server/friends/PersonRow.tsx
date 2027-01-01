import type { ReactNode } from 'react';
import { COLORS, NO_COLOR } from '../../../shared/game/config';

interface Props {
  person: { name: string; emoji: string };
  /** Under the name, smaller. */
  note?: string;
  /** Behind ⋯. */
  children: ReactNode;
}

export function Face({ emoji }: { emoji: string }) {
  return (
    <span className="av" style={{ '--c': COLORS.get(emoji) ?? NO_COLOR }} aria-hidden="true">
      {emoji}
    </span>
  );
}

/** Someone, and behind ⋯ what may be done about them. */
export function PersonRow({ person, note, children }: Props) {
  return (
    <details data-person={person.name}>
      <summary>
        <Face emoji={person.emoji} />
        <span className="name" dir="auto">
          {person.name}
          {note && <i>{note}</i>}
        </span>
        <span className="dots" aria-hidden="true">
          ⋯
        </span>
      </summary>
      <div className="row">{children}</div>
    </details>
  );
}
