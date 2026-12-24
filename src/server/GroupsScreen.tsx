import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/context';
import { open, useRoute } from '../router/route';
import { Loading } from '../screens/Waiting';
import { enter, fetchGroups } from './account';
import { AccountDialog } from './AccountDialog';
import { GroupCard } from './GroupCard';
import { isOpen, refusalText } from './group';
import { NewGroup } from './NewGroup';
import { NoGroups } from './NoGroups';

/** My groups, and opening a new one. */
export function GroupsScreen() {
  const { parts } = useRoute();
  const { t } = useI18n();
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
  if (typeof groups === 'string')
    return (
      <section className="welcome">
        <p className="wsub" role="alert">
          {refusalText(groups)}
        </p>
        <button type="button" className="go" onClick={() => setTries((n) => n + 1)}>
          {t.group.again}
        </button>
      </section>
    );
  return (
    <>
      {groups.length ? (
        <>
          <h2>{t.group.mine}</h2>
          <div className="bigs">
            {groups.map((g, k) => (
              <GroupCard key={g.id} group={g} first={!k} />
            ))}
            <button
              type="button"
              className="ghost another"
              data-act="new-group"
              onClick={() => open('groups/new')}
            >
              <span aria-hidden="true">+</span>
              {t.group.create}
            </button>
          </div>
        </>
      ) : (
        <NoGroups />
      )}
      <AccountDialog open={asked && parts[1] === 'account'} />
    </>
  );
}
