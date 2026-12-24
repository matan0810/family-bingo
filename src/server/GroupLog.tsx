import { useEffect, useState } from 'react';
import type { AuditEntry } from '../../shared/audit';
import type { GroupView } from '../../shared/view';
import { Fold } from '../components/Fold';
import { useI18n } from '../i18n/context';
import { fetchLog } from './manage';

/** What was done in the group, by whom and when, for its admins. */
export function GroupLog({ view }: { view: GroupView }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [log, setLog] = useState<AuditEntry[] | 'failed' | null>(null);
  const { version, members } = view;
  useEffect(() => {
    if (!open) return;
    let here = true;
    void fetchLog().then((next) => {
      if (here) setLog(next ?? 'failed');
    });
    return () => {
      here = false;
    };
  }, [open, version]);
  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.name ?? t.group.former;
  const when = new Intl.DateTimeFormat(t.locale, { dateStyle: 'short', timeStyle: 'short' });
  return (
    <Fold id="grpLog" title={t.group.log} open={open} onToggle={setOpen}>
      {log === null && <p className="muted">{t.loading}</p>}
      {log === 'failed' && <p className="muted">{t.group.refused.failed}</p>}
      {Array.isArray(log) && (
        <ul className="log">
          {log.map((e, k) => (
            <li key={`${e.at}-${k}`}>
              <span>
                <b>{nameOf(e.actor)}</b>: {t.group.logged[e.action](nameOf(e.subject))}
              </span>
              <small>{when.format(e.at)}</small>
            </li>
          ))}
        </ul>
      )}
    </Fold>
  );
}
