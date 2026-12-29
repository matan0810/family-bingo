import { useEffect, useState } from 'react';
import type { AuditEntry } from '../../shared/audit';
import { Loading } from '../components/Loading';
import { useI18n } from '../i18n/context';
import { useView } from './group';
import { fetchLog } from './manage';

/** What was done in the group, by whom and when, for its admins. */
export function LogPage() {
  const { t } = useI18n();
  const view = useView();
  const [log, setLog] = useState<AuditEntry[] | 'failed' | null>(null);
  const version = view?.version;
  useEffect(() => {
    let here = true;
    void fetchLog().then((next) => {
      if (here) setLog(next ?? 'failed');
    });
    return () => {
      here = false;
    };
  }, [version]);
  if (log === null) return <Loading />;
  if (log === 'failed') return <p className="muted">{t.group.refused.failed}</p>;
  const nameOf = (id: string | null) =>
    view?.members.find((m) => m.id === id)?.name ?? t.group.former;
  const when = new Intl.DateTimeFormat(t.locale, { dateStyle: 'short', timeStyle: 'short' });
  return (
    <ul className="log">
      {log.map((e, k) => (
        <li key={`${e.at}-${k}`}>
          <span>
            <b>{e.action === 'owner.change' ? t.group.site : nameOf(e.actor)}</b>:{' '}
            {t.group.logged[e.action](nameOf(e.subject))}
          </span>
          <small>{when.format(e.at)}</small>
        </li>
      ))}
    </ul>
  );
}
