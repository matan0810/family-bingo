import { useEffect, useState } from 'react';
import { Loading } from '../components/Loading';
import { useI18n } from '../i18n/context';
import { useRoute } from '../router/route';
import { again } from '../load/again';
import { lateDialog } from '../load/LateDialog';
import { fetchGroups, savedGroups } from './account';
import { GameMap } from './GameMap';
import { refusalText } from './group';
import { NewGroup } from './NewGroup';
import { NoGroups } from './NoGroups';

const account = again(() => import('./AccountDialog'), 'AccountDialog');
const AccountDialog = lateDialog(async () => (await account()).AccountDialog);
const passport = again(() => import('../passport/PassportDialog'), 'PassportDialog');
const PassportDialog = lateDialog(async () => (await passport()).PassportDialog);

/** My games, and opening a new one. */
export function HomeScreen() {
  const [screen, over] = useRoute().parts;
  const { t } = useI18n();
  const [groups, setGroups] = useState(savedGroups);
  const [refused, setRefused] = useState<Exclude<
    Awaited<ReturnType<typeof fetchGroups>>,
    unknown[]
  > | null>(null);
  const [tries, setTries] = useState(0);
  const making = screen === 'new';
  useEffect(() => {
    if (making) return;
    let here = true;
    void fetchGroups().then((next) => {
      if (!here) return;
      if (typeof next === 'string') return setRefused(next);
      setRefused(null);
      setGroups(next);
    });
    return () => {
      here = false;
    };
  }, [tries, making]);

  // On coming back to the site, or into reception, the games have gone on.
  useEffect(() => {
    const reread = () => {
      if (!document.hidden) setTries((n) => n + 1);
    };
    document.addEventListener('visibilitychange', reread);
    window.addEventListener('online', reread);
    return () => {
      document.removeEventListener('visibilitychange', reread);
      window.removeEventListener('online', reread);
    };
  }, []);

  if (making) return <NewGroup />;
  if (groups === null && refused === null) return <Loading />;
  // What is being played comes first.
  const inOrder = [...(groups ?? [])].sort(
    (a, b) => Number(b.status === 'play') - Number(a.status === 'play'),
  );
  return (
    <>
      {refused !== null && (
        <div className="row refused" role="alert">
          <span className="muted">{refusalText(refused)}</span>
          <button type="button" className="ghost" onClick={() => setTries((n) => n + 1)}>
            {t.group.again}
          </button>
        </div>
      )}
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
