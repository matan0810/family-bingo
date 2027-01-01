import { useEffect } from 'react';
import { Loading } from '../components/Loading';
import { useAnswer } from '../hooks/answer';
import { onComingBack } from '../hooks/comingBack';
import { useI18n } from '../i18n/context';
import { useRoute } from '../router/route';
import { again } from '../load/again';
import { lateDialog } from '../load/LateDialog';
import { fetchHome, savedHome } from './account';
import { GameMap } from './GameMap';
import { NewGroup } from './NewGroup';
import { NoGroups } from './NoGroups';
import { Refused } from './Refused';

const account = again(() => import('./AccountDialog'), 'AccountDialog');
const AccountDialog = lateDialog(async () => (await account()).AccountDialog);
const passport = again(() => import('../passport/PassportDialog'), 'PassportDialog');
const PassportDialog = lateDialog(async () => (await passport()).PassportDialog);

const friends = again(() => import('./friends/FriendsDialog'), 'FriendsDialog');
const FriendsDialog = lateDialog(async () => (await friends()).FriendsDialog);

/** My games, and opening a new one. */
export function HomeScreen() {
  const [screen, over] = useRoute().parts;
  const { t } = useI18n();
  const making = screen === 'new';
  const {
    body: home,
    why,
    again: reread,
  } = useAnswer(fetchHome, { wanted: !making, first: savedHome });
  // On coming back, the games have gone on.
  useEffect(() => onComingBack(reread), [reread]);

  if (making) return <NewGroup />;
  if (!home && !why) return <Loading />;
  const { groups = [], invitations = [] } = home ?? {};
  // What is being played comes first.
  const inOrder = [...groups].sort(
    (a, b) => Number(b.status === 'play') - Number(a.status === 'play'),
  );
  return (
    <>
      {why && <Refused why={why} again={reread} />}
      {groups.length + invitations.length > 0 && (
        <>
          <h2 className="mine-title">{t.group.mine}</h2>
          <GameMap groups={inOrder} invitations={invitations} onAnswered={reread} />
        </>
      )}
      {home && !groups.length && !invitations.length && <NoGroups />}
      <AccountDialog open={screen === 'account' && over !== 'how'} />
      <FriendsDialog open={screen === 'friends'} />
      <PassportDialog open={screen === 'passport'} groups={groups} />
    </>
  );
}
