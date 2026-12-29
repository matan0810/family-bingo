import './passport.css';
import { useState } from 'react';
import type { GroupSummary } from '../../shared/view';
import { useI18n } from '../i18n/context';
import { InkFilters } from './InkFilters';
import { passportOf } from './stamps';
import { TripStamp } from './TripStamp';
import { isWaiting } from './waiting';

/** The last ones, two rows on a phone; the rest open by a button. */
const SHOWN = 4;

/** My trips: how many, what I marked and won, and a stamp for each that ended. */
export function Passport({ groups }: { groups: readonly GroupSummary[] }) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const { stamps, ...sums } = passportOf(groups, isWaiting);
  const counts = [
    [sums.trips, t.passport.trips],
    [sums.marks, t.passport.marks],
    [sums.wins, t.passport.wins],
  ] as const;
  return (
    <section className="passport" id="passport">
      <h3>{t.passport.title}</h3>
      <dl>
        {counts.map(([n, label]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
      {stamps.length ? (
        <div className="paper">
          <InkFilters />
          <ul className="stamps" aria-label={t.passport.stamps}>
            {(all ? stamps : stamps.slice(0, SHOWN)).map((stamp) => (
              <TripStamp key={stamp.key} stamp={stamp} />
            ))}
          </ul>
          {!all && stamps.length > SHOWN && (
            <button type="button" data-set="all-stamps" onClick={() => setAll(true)}>
              {t.passport.all(stamps.length)}
            </button>
          )}
        </div>
      ) : (
        <p>{t.passport.none}</p>
      )}
    </section>
  );
}
