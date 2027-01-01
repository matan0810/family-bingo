import { useState } from 'react';
import { Dialog } from '../../components/Dialog';
import { Loading } from '../../components/Loading';
import { useAnswer } from '../../hooks/answer';
import { useI18n } from '../../i18n/context';
import { back, close, open as openPath, useRoute } from '../../router/route';
import { Refused } from '../Refused';
import { CardPage, type Waiting } from './CardPage';
import { FriendsPage } from './FriendsPage';
import { fetchFriends, useFriends } from './known';

/** Requests, friends, and whoever I played with; and my card, on a page of its own. */
export function FriendsDialog({ open }: { open: boolean }) {
  const { t } = useI18n();
  const onCard = useRoute().parts[1] === 'card';
  const view = useFriends();
  const { why, again } = useAnswer(fetchFriends, { wanted: open });
  /** What waits for me to have a card. */
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const toCard = (next: Waiting | null) => {
    setWaiting(next);
    openPath('friends/card');
  };
  return (
    <Dialog
      id="friendsDlg"
      className="sheet"
      open={open}
      onClose={close}
      onBack={onCard ? () => back('friends') : undefined}
      title={onCard ? t.friends.card : t.friends.title}
    >
      {why && <Refused why={why} again={again} />}
      {!view && !why && <Loading />}
      {view && onCard && <CardPage card={view.card} waiting={view.card ? null : waiting} />}
      {view && !onCard && <FriendsPage view={view} onCard={toCard} />}
    </Dialog>
  );
}
