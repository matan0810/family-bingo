import type { FriendsView } from '../../../shared/friends/view';
import { GoLine } from '../../components/Line';
import { useSending } from '../../hooks/sending';
import { useI18n } from '../../i18n/context';
import { facesOf } from '../faces';
import { acceptFriend, askFriend, block, refuseFriend, removeFriend } from './actions';
import { Blocked } from './Blocked';
import type { Waiting } from './CardPage';
import { Face, PersonRow } from './PersonRow';

interface Props {
  view: FriendsView;
  /** To my card: to change it, or first, for what waits for it. */
  onCard: (waiting: Waiting | null) => void;
}

/** Whoever asks, my friends, whoever I played with, my card, and whoever I blocked. */
export function FriendsPage({ view, onCard }: Props) {
  const { t } = useI18n();
  const { busy, run } = useSending();
  const { card, asking, friends, met, blocked } = view;
  const withCard = (act: Waiting['act'], person: Waiting['person']) => {
    if (!card) return onCard({ act, person });
    void run(() => (act === 'ask' ? askFriend : acceptFriend)(person));
  };
  return (
    <>
      {asking.map((p) => (
        <section key={p.id} className="roster asks" data-asks={p.name}>
          <PersonRow person={p} note={t.friends.asks}>
            <button
              type="button"
              className="ghost small warn"
              data-do="block"
              onClick={() => void block(p)}
            >
              {t.friends.block}
            </button>
          </PersonRow>
          <div className="answers">
            <button
              type="button"
              data-do="accept"
              disabled={busy}
              onClick={() => withCard('accept', p)}
            >
              {t.friends.accept}
            </button>
            <button
              type="button"
              className="ghost"
              data-do="refuse"
              disabled={busy}
              onClick={() => void run(() => refuseFriend(p))}
            >
              {t.friends.refuse}
            </button>
          </div>
        </section>
      ))}

      <h3 className="part">
        {t.friends.mine} {friends.length > 0 && <small>({friends.length})</small>}
      </h3>
      {!friends.length && <p className="muted">{t.friends.none}</p>}
      <ul className="roster" id="myFriends">
        {friends.map((p) => (
          <li key={p.id}>
            <PersonRow person={p}>
              <button
                type="button"
                className="ghost small"
                data-do="remove"
                onClick={() => void removeFriend(p)}
              >
                {t.friends.remove}
              </button>
              <button
                type="button"
                className="ghost small warn"
                data-do="block"
                onClick={() => void block(p)}
              >
                {t.friends.block}
              </button>
            </PersonRow>
          </li>
        ))}
      </ul>

      {met.length > 0 && (
        <>
          <h3 className="part">{t.friends.met}</h3>
          <ul className="roster" id="met">
            {facesOf(met).map((p) => (
              <li key={p.id} data-met={p.name}>
                <Face emoji={p.emoji} />
                <span className="name" dir="auto">
                  {p.name}
                </span>
                {p.asked ? (
                  <small>{t.friends.asked}</small>
                ) : (
                  <button
                    type="button"
                    className="ghost"
                    data-do="ask"
                    aria-label={t.friends.addThem(p.name)}
                    disabled={busy}
                    onClick={() => withCard('ask', p)}
                  >
                    {t.friends.add}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="lines">
        <GoLine
          to="friends/card"
          icon={card?.emoji ?? '🙂'}
          color="#4cc9f0"
          label={t.friends.card}
          value={card?.name}
          run={() => onCard(null)}
        />
      </div>
      <Blocked blocked={blocked} met={met} />
    </>
  );
}
