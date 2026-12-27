import type { SiteLogEntry } from '../../../shared/admin';
import { Fold } from '../../components/Fold';
import { useI18n } from '../../i18n/context';

/** What the site's admin did and when, never of whom. */
export function SiteLog({ log }: { log: readonly SiteLogEntry[] }) {
  const { t } = useI18n();
  const when = new Intl.DateTimeFormat(t.locale, { dateStyle: 'short', timeStyle: 'short' });
  return (
    <Fold id="siteLog" title={t.admin.log}>
      {log.length === 0 && <p className="muted">{t.admin.logNone}</p>}
      <ul className="log">
        {log.map(({ at, action }, k) => (
          <li key={`${at}-${k}`}>
            <span>{t.admin.logged[action]}</span>
            <small>{when.format(at)}</small>
          </li>
        ))}
      </ul>
    </Fold>
  );
}
