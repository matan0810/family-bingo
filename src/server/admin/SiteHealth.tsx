import { FAILURE_KEEP_DAYS, type Health } from '../../../shared/admin';
import { FREE } from '../../../shared/free';
import { useI18n } from '../../i18n/context';

/** What runs and since when, how full the database is, and what failed on the server. */
export function SiteHealth({ health }: { health: Health }) {
  const { t } = useI18n();
  const { version, deployedAt, bytes, failures } = health;
  const when = new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium', timeStyle: 'short' });
  const size = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 1 });
  const share = new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 1 });
  const lines: [label: string, value: string][] = [
    [t.admin.siteVersion, __APP_VERSION__],
    [t.admin.serverVersion, version ?? t.admin.unknown],
    [t.admin.deployed, deployedAt === null ? t.admin.unknown : when.format(deployedAt)],
    [
      t.admin.database,
      bytes === null
        ? t.admin.unknown
        : t.admin.used(size.format(bytes / 1e6), share.format(bytes / FREE.databaseBytes)),
    ],
  ];
  return (
    <section aria-labelledby="health">
      <h3 id="health">{t.admin.health}</h3>
      <dl className="facts">
        {lines.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <bdi>{value}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      {failures.length === 0 ? (
        <p className="muted">✅ {t.admin.noFailures(FAILURE_KEEP_DAYS)}</p>
      ) : (
        <>
          <p className="label">{t.admin.failures}</p>
          <ul className="log" id="failures">
            {failures.map(({ where, kind, times, lastAt }) => (
              <li key={`${where} ${kind}`}>
                <bdi dir="ltr">
                  {where} · {kind}
                </bdi>
                <small>{t.admin.times(times, when.format(lastAt))}</small>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
