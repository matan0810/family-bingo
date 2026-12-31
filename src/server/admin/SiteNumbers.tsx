import type { Totals } from '../../../shared/admin';
import { MONTH_DAYS, USES, type AdminUse } from '../../../shared/usage';
import { useI18n } from '../../i18n/context';

interface Props {
  totals: Totals;
  uses: readonly AdminUse[];
}

/** The site in sums, never whose. */
export function SiteNumbers({ totals, uses }: Props) {
  const { t } = useI18n();
  const count = new Intl.NumberFormat(t.locale);
  const labels: Record<keyof Totals, string> = {
    games: t.admin.games,
    playing: t.admin.playing,
    finished: t.admin.finished,
    accounts: t.admin.accounts,
    active: t.admin.active(MONTH_DAYS),
  };
  const line = (key: keyof Totals) => (
    <div key={key} data-total={key}>
      <dt>{labels[key]}</dt>
      <dd>{count.format(totals[key])}</dd>
    </div>
  );
  return (
    <section aria-labelledby="numbers">
      <h3 id="numbers">{t.admin.numbers}</h3>
      <dl className="totals">{(['games', 'playing', 'finished'] as const).map(line)}</dl>
      <dl className="totals">{(['accounts', 'active'] as const).map(line)}</dl>
      <dl className="totals">
        {USES.map((use) => {
          const { week = 0, month = 0 } = uses.find(({ event }) => event === use) ?? {};
          return (
            <div key={use} data-use={use}>
              <dt>
                {t.admin.uses[use]}
                <br />
                <small>{t.admin.thisWeek(count.format(week))}</small>
              </dt>
              <dd>{count.format(month)}</dd>
            </div>
          );
        })}
      </dl>
      <p className="muted">{t.admin.usesHint(MONTH_DAYS)}</p>
    </section>
  );
}
