import type { InvitationView } from '../../shared/view';
import { useSending } from '../hooks/sending';
import { useI18n } from '../i18n/context';
import { acceptInvitation, declineInvitation } from './account';

interface Props {
  invitation: InvitationView;
  /** Pointed at, or reached by the keyboard. */
  onNear: () => void;
  onAnswered: () => void;
}

/** A game I am invited to, a stop on the way that is not mine yet. */
export function InvitationCard({ invitation, onNear, onAnswered }: Props) {
  const { t } = useI18n();
  const { title, symbols, from } = invitation;
  const { busy, run } = useSending();
  return (
    <section
      className="game invitation"
      data-invitation={title}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onNear()}
      onFocus={onNear}
    >
      <span className="pin" data-n={symbols.length} aria-hidden="true">
        {symbols.join('\u200b') || '💌'}
      </span>
      <div className="sign">
        <div className="about">
          <span className="phase">{t.group.invitation}</span>
          <h3>
            <bdi>{title}</bdi>
          </h3>
          <p className="muted">{t.group.from(from)}</p>
        </div>
        <div className="answers">
          <button
            type="button"
            data-act="accept"
            aria-label={`${t.group.joinIt}: ${title}`}
            disabled={busy}
            onClick={() =>
              void run(async () => {
                // Refused: it may be gone, so the list is read again.
                if (!(await acceptInvitation(invitation))) onAnswered();
              })
            }
          >
            {t.group.joinIt}
          </button>
          <button
            type="button"
            className="ghost"
            data-act="decline"
            aria-label={`${t.group.notNow}: ${title}`}
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await declineInvitation(invitation);
                onAnswered();
              })
            }
          >
            {t.group.notNow}
          </button>
        </div>
      </div>
    </section>
  );
}
