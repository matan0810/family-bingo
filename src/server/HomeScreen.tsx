import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/context';
import { open, useRoute } from '../router/route';
import { Loading } from '../screens/Waiting';
import { fetchGroups, savedGroups } from './account';
import { AccountDialog } from './AccountDialog';
import { GameCard } from './GameCard';
import { refusalText } from './group';
import { NewGroup } from './NewGroup';
import { NoGroups } from './NoGroups';

/** My games, and opening a new one. */
export function HomeScreen() {
  const [screen] = useRoute().parts;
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
          <div className="games">
            {inOrder.map((g) => (
              <GameCard key={g.id} group={g} />
            ))}
            <button
              type="button"
              className="ghost another"
              data-act="new-group"
              onClick={() => open('new')}
            >
              <b>+ {t.group.create}</b>
              {t.group.createWhat}
            </button>
          </div>
        </>
      )}
      {groups?.length === 0 && <NoGroups />}
      <AccountDialog open={screen === 'account'} />
    </>
  );
}
