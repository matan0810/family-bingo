import { Fragment, useState } from 'react';
import type { FriendsView } from '../../../shared/friends/view';
import { GoLine } from '../../components/Line';
import { Tile } from '../../components/Tile';
import { useSending } from '../../hooks/sending';
import { useI18n } from '../../i18n/context';
import { acceptFriend, askFriend, block, refuseFriend, removeFriend } from './actions';
import { Blocked } from './Blocked';
import type { Waiting } from './CardPage';
import { Request } from './Request';

interface Props {
  view: FriendsView;
  /** To my card: to change it, or first, for what waits for it. */
  onCard: (waiting: Waiting | null) => void;
}

/** Whoever asks, me, my friends, whom I may add, and whoever I blocked. */
export function FriendsPage({ view, onCard }: Props) {
  const { t } = useI18n();
  const { busy, run } = useSending();
  /** The friend whose buttons are open. */
  const [opened, setOpened] = useState<string | null>(null);
  const { card, asking, friends, met, blocked } = view;
  const withCard = (act: Waiting['act'], person: Waiting['person']) => {
    if (!card) return onCard({ act, person });
    void run(() => (act === 'ask' ? askFriend : acceptFriend)(person));
  };
  return (
    <>
      {asking.map((p) => (
        <Request
          key={p.id}
          person={p}
          busy={busy}
          onAccept={() => withCard('accept', p)}
          onRefuse={() => void run(() => refuseFriend(p))}
        />
      ))}

      <div className="lines">
        <GoLine
          to="friends/card"
          icon={card?.emoji ?? '🙂'}
          color="#4cc9f0"
          label={card?.name ?? t.friends.card}
          note={t.friends.seen}
          value={t.friends.change}
          run={() => onCard(null)}
        />
      </div>

      <h3 className="part">{t.friends.mine}</h3>
      {!friends.length && <p className="muted">{t.friends.none}</p>}
      <div className="tiles" id="myFriends">
        {friends.map((p) => {
          const open = p.id === opened;
          return (
            <Fragment key={p.id}>
              <Tile
                person={p}
                data-person={p.name}
                aria-expanded={open}
                onClick={() => setOpened(open ? null : p.id)}
              />
              {open && (
                <div className="acts">
                  <button
                    type="button"
                    className="ghost"
                    data-do="remove"
                    onClick={() => void removeFriend(p)}
                  >
                    {t.friends.remove}
                  </button>
                  <button
                    type="button"
                    className="ghost warn"
                    data-do="block"
                    onClick={() => void block(p)}
                  >
                    {t.friends.block}
                  </button>
                </div>
              )}
            </Fragment>
          );
        })}
      </div>

      {met.length > 0 && (
        <>
          <h3 className="part">
            {t.friends.add} <small>{t.friends.met}</small>
          </h3>
          <div className="tiles" id="met">
            {met.map((p) => (
              <Tile
                key={p.id}
                person={p}
                data-met={p.name}
                disabled={busy || p.asked}
                onClick={() => withCard('ask', p)}
              >
                <small>{p.asked ? t.friends.asked : t.friends.addOne}</small>
              </Tile>
            ))}
          </div>
        </>
      )}

      <Blocked blocked={blocked} others={[...asking, ...met]} />
    </>
  );
}
