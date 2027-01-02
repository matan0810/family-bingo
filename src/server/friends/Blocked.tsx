import type { Friend, FriendsView } from '../../../shared/friends/view';
import { Fold } from '../../components/Fold';
import { useI18n } from '../../i18n/context';
import { block, unblock } from './actions';

/** Whoever I blocked, and blocking someone who never asked anything of me. */
export function Blocked({
  blocked,
  others,
}: Pick<FriendsView, 'blocked'> & { others: readonly Friend[] }) {
  const { t } = useI18n();
  if (!blocked.length && !others.length) return null;
  return (
    <Fold id="blocked" title={t.friends.blocked(blocked.length)}>
      <ul className="roster">
        {blocked.map((p) => (
          <li key={p.id} data-blocked={p.name}>
            <span className="name" dir="auto">
              {p.name}
            </span>
            <button
              type="button"
              className="ghost"
              data-do="unblock"
              aria-label={t.friends.unblockThem(p.name)}
              onClick={() => void unblock(p)}
            >
              {t.friends.unblock}
            </button>
          </li>
        ))}
      </ul>
      {others.length > 0 && (
        <>
          <p className="muted">{t.friends.blockMet}</p>
          <div className="chips">
            {others.map((p) => (
              <button
                key={p.id}
                type="button"
                className="ghost"
                data-block={p.name}
                aria-label={t.friends.blockThem(p.name)}
                onClick={() => void block(p)}
              >
                {p.name}
              </button>
            ))}
          </div>
        </>
      )}
    </Fold>
  );
}
