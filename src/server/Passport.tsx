import type { GroupSummary } from '../../shared/view';
import { useI18n } from '../i18n/context';
import { passportOf, type Stamp } from './stamps';
import { isWaiting } from './waiting';

const MEDALS = ['🏆', '🥈', '🥉'];
/** For the place, beside the trip's own symbols; first with nothing marked is no win. */
const medalOf = ({ place, won }: Stamp) => {
  if (place === null) return '🏁';
  return place > 1 || won ? MEDALS[place - 1] : undefined;
};

/** My trips: how many, what I marked and won, and a stamp for each that ended. */
export function Passport({ groups }: { groups: readonly GroupSummary[] }) {
  const { t } = useI18n();
  const { stamps: all, ...sums } = passportOf(groups, isWaiting);
  const stamps = all.map((stamp) => ({ ...stamp, medal: medalOf(stamp) }));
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
        <ul className="stamps" tabIndex={0} aria-label={t.passport.stamps}>
          {stamps.map(({ key, title, symbols, place, won, medal }) => (
            <li key={key} data-place={place ?? ''} className={won ? 'won' : undefined}>
              <i aria-hidden="true" data-n={symbols.length}>
                {(symbols.length ? symbols : ['🚗']).map((symbol) => (
                  <span key={symbol}>{symbol}</span>
                ))}
                {medal && <em>{medal}</em>}
              </i>
              <span>
                <b dir="auto">{title}</b>
                {place === null ? t.passport.covered : t.passport.place(place)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p>{t.passport.none}</p>
      )}
    </section>
  );
}
