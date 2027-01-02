import type { Friend } from '../../../shared/friends/view';
import { COLORS, NO_COLOR } from '../../../shared/game/config';
import { useI18n } from '../../i18n/context';

interface Props {
  person: Friend;
  busy: boolean;
  onAccept: () => void;
  onRefuse: () => void;
}

/** Someone asks to be a friend: a yes, or not now. */
export function Request({ person, busy, onAccept, onRefuse }: Props) {
  const { t } = useI18n();
  return (
    <section
      className="asks"
      data-asks={person.name}
      style={{ '--c': COLORS.get(person.emoji) ?? NO_COLOR }}
    >
      <span className="e" aria-hidden="true">
        {person.emoji}
      </span>
      <p>
        <b>
          <bdi>{person.name}</bdi>
        </b>
        {t.friends.asks}
      </p>
      <div className="answers">
        <button type="button" data-do="accept" disabled={busy} onClick={onAccept}>
          {t.friends.accept}
        </button>
        <button type="button" className="ghost" data-do="refuse" disabled={busy} onClick={onRefuse}>
          {t.friends.refuse}
        </button>
      </div>
    </section>
  );
}
