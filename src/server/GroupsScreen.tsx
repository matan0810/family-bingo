import { useEffect, useState } from 'react';
import type { GroupSummary } from '../../shared/view';
import { Fold } from '../components/Fold';
import { useI18n } from '../i18n/context';
import { replace, useRoute } from '../router/route';
import { Loading } from '../screens/Waiting';
import { enter, fetchGroups } from './account';
import { AccountItems } from './AccountItems';
import { GroupCard } from './GroupCard';
import { isOpen, refusalText } from './group';
import { NewGroup } from './NewGroup';
import { useAccount } from './session';

/** My groups, and opening a new one. */
export function GroupsScreen() {
  const { parts } = useRoute();
  const { t } = useI18n();
  const account = useAccount();
  const [groups, setGroups] = useState<Awaited<ReturnType<typeof fetchGroups>> | null>(null);
  const [tries, setTries] = useState(0);
  const asked = parts[0] === 'groups';
  const making = asked && parts[1] === 'new';
  useEffect(() => {
    let here = true;
    void fetchGroups().then((next) => {
      if (!here) return;
      const [only, ...more] = typeof next === 'string' ? [] : next;
      // Nothing to choose between, unless the list itself was asked for.
      if (only && !more.length && !asked && !isOpen()) enter(only.id);
      else setGroups(next);
    });
    return () => {
      here = false;
    };
  }, [tries, asked]);

  if (making) return <NewGroup />;
  if (groups === null) return <Loading />;
  return (
    <>
      <h2>{t.group.mine}</h2>
      {typeof groups === 'string' ? (
        <div className="panel">
          <p role="alert">{refusalText(groups)}</p>
          <button type="button" onClick={() => setTries((n) => n + 1)}>
            {t.group.again}
          </button>
        </div>
      ) : (
        <Cards groups={groups} />
      )}
      <div className="row">
        <button
          type="button"
          className={typeof groups !== 'string' && !groups.length ? 'wide' : 'ghost wide'}
          data-act="new-group"
          onClick={() => replace('groups/new')}
        >
          {t.group.create}
        </button>
      </div>
      <Fold className="fold" title={account?.name ? `👤 ${account.name}` : t.group.account}>
        <div className="menu">
          <AccountItems />
        </div>
      </Fold>
    </>
  );
}

function Cards({ groups }: { groups: readonly GroupSummary[] }) {
  const { t } = useI18n();
  if (!groups.length) return <p className="panel">{t.group.none}</p>;
  return (
    <div className="bigs">
      {groups.map((g, k) => (
        <GroupCard key={g.id} group={g} first={!k} />
      ))}
    </div>
  );
}
