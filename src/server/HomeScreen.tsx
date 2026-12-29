import { useEffect } from 'react';
import { Loading } from '../components/Loading';
import { useAnswer } from '../hooks/answer';
import { onComingBack } from '../hooks/comingBack';
import { useI18n } from '../i18n/context';
import { useRoute } from '../router/route';
import { again } from '../load/again';
import { lateDialog } from '../load/LateDialog';
import { fetchGroups, savedGroups } from './account';
import { GameMap } from './GameMap';
import { NewGroup } from './NewGroup';
import { NoGroups } from './NoGroups';
import { Refused } from './Refused';

const account = again(() => import('./AccountDialog'), 'AccountDialog');
const AccountDialog = lateDialog(async () => (await account()).AccountDialog);
const passport = again(() => import('../passport/PassportDialog'), 'PassportDialog');
const PassportDialog = lateDialog(async () => (await passport()).PassportDialog);

/** My games, and opening a new one. */
export function HomeScreen() {
  const [screen, over] = useRoute().parts;
  const { t } = useI18n();
  const making = screen === 'new';
  const {
    body: groups,
    why,
    again: reread,
  } = useAnswer(fetchGroups, { wanted: !making, first: savedGroups });
  // On coming back, the games have gone on.
  useEffect(() => onComingBack(reread), [reread]);

  if (making) return <NewGroup />;
  if (!groups && !why) return <Loading />;
  // What is being played comes first.
  const inOrder = [...(groups ?? [])].sort(
    (a, b) => Number(b.status === 'play') - Number(a.status === 'play'),
  );
  return (
    <>
      {why && <Refused why={why} again={reread} />}
      {inOrder.length > 0 && (
        <>
          <h2 className="mine-title">{t.group.mine}</h2>
          <GameMap groups={inOrder} />
        </>
      )}
      {groups?.length === 0 && <NoGroups />}
      <AccountDialog open={screen === 'account' && over !== 'how'} />
      <PassportDialog open={screen === 'passport'} groups={groups ?? []} />
    </>
  );
}
