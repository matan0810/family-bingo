import { Loading } from '../components/Loading';
import { useAnswer } from '../hooks/answer';
import { useI18n } from '../i18n/context';
import { useView } from './group';
import { fetchLog } from './manage';
import { Refused } from './Refused';

/** What was done in the group, by whom and when, for its admins. */
export function LogPage() {
  const { t } = useI18n();
  const view = useView();
  const log = useAnswer(() => fetchLog(view?.id ?? ''), {
    wanted: view !== null,
    about: String(view?.version),
  });
  if (log.why) return <Refused why={log.why} again={log.again} />;
  if (!log.body) return <Loading />;
  const nameOf = (id: string | null) =>
    view?.members.find((m) => m.id === id)?.name ?? t.group.former;
  const when = new Intl.DateTimeFormat(t.locale, { dateStyle: 'short', timeStyle: 'short' });
  return (
    <ul className="log">
      {log.body.map((e, k) => (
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
