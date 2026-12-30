import type { AdminOverview } from '../../../shared/admin';
import type { AdminError } from '../../../shared/errorReport';
import { useI18n } from '../../i18n/context';
import { finishError } from './actions';

interface Props {
  errors: readonly AdminError[];
  onChange: (site: AdminOverview) => void;
}

/** The errors the site met on visitors' devices, each until it is handled. Nobody knows whose. */
export function DeviceErrors({ errors, onChange }: Props) {
  const { t } = useI18n();
  const when = new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium', timeStyle: 'short' });
  const finish = async (id: number) => {
    const site = await finishError(id);
    if (site) onChange(site);
  };
  return (
    <section aria-labelledby="errorsTitle">
      <h3 id="errorsTitle">{t.admin.errors}</h3>
      {errors.length === 0 && <p className="muted">✅ {t.admin.errorsNone}</p>}
      {errors.length > 0 && (
        <ul className="log" id="errors">
          {errors.map((e) => (
            <li key={e.id}>
              <span>
                <code dir="ltr">{e.message}</code>
                <br />
                <small>
                  {t.admin.metOn(e.devices, when.format(e.lastAt))}
                  {e.crash && ` · ${t.admin.fell}`}
                  <br />
                  <bdi dir="ltr">
                    v{e.version} · {e.screen} · {e.file}:{e.at} · {e.browsers}
                  </bdi>
                </small>
              </span>
              <button
                type="button"
                className="ghost"
                data-error={e.id}
                onClick={() => void finish(e.id)}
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
