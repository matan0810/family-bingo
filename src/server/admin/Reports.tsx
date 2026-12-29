import type { AdminOverview } from '../../../shared/admin';
import type { AdminReport } from '../../../shared/reports';
import { useI18n } from '../../i18n/context';
import { finishReport } from './actions';

interface Props {
  reports: readonly AdminReport[];
  onChange: (site: AdminOverview) => void;
}

/** The problems people told of, each until it is handled. Nobody knows whose they are. */
export function Reports({ reports, onChange }: Props) {
  const { t } = useI18n();
  const day = new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const finish = async (id: number) => {
    const site = await finishReport(id);
    if (site) onChange(site);
  };
  return (
    <section aria-labelledby="reportsTitle">
      <h3 id="reportsTitle">{t.admin.reports}</h3>
      {reports.length === 0 && <p className="muted">{t.admin.reportsNone}</p>}
      {reports.length > 0 && (
        <ul className="log" id="reports">
          {reports.map((report) => (
            <li key={report.id}>
              <span>
                <span dir="auto">{report.words}</span>
                <br />
                <small>
                  {day.format(new Date(report.day))} ·{' '}
                  <bdi dir="ltr">
                    {report.screen} · v{report.version}
                  </bdi>
                </small>
              </span>
              <button
                type="button"
                className="ghost"
                data-report={report.id}
                onClick={() => void finish(report.id)}
              >
                {t.admin.reportDone}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
