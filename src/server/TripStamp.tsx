import { useI18n } from '../i18n/context';
import { inkOf } from './inks';
import { ring } from './ring';
import type { Stamp } from './stamps';

const TILTS = [-9, 7, -4, 11];
/** The size of a title, in parts of the stamp: a long one is smaller, to stay inside the ring. */
const sizeOf = ({ length }: string) => (length > 26 ? 7.2 : length > 14 ? 8.6 : 10.5);

/** A trip that ended, as a passport's stamp: one ink, worn a little, never quite straight. */
export function TripStamp({ stamp }: { stamp: Stamp }) {
  const { t } = useI18n();
  const { title, symbols, at, place, won, nth } = stamp;
  const { color, filter } = inkOf(nth);
  const day = new Intl.DateTimeFormat(t.locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(at);
  const letters = [
    ...ring(t.brand.toUpperCase(), { rtl: t.dir === 'rtl', step: 11.5 }),
    ...ring(day, { bottom: true, step: 9.4 }),
  ];
  const result = won
    ? t.passport.won
    : place === null
      ? t.passport.covered
      : t.passport.place(place);
  return (
    <li
      data-place={place ?? ''}
      className={won ? 'won' : undefined}
      style={{ '--c': color, '--tilt': `${TILTS[nth % TILTS.length] ?? 0}deg` }}
    >
      <svg viewBox="0 0 200 200" role="img" aria-label={day}>
        <g fill="none" stroke="currentColor">
          <circle cx="100" cy="100" r="96" strokeWidth="5" />
          <circle cx="100" cy="100" r="89" strokeWidth="1.5" />
          <circle cx="100" cy="100" r="65" strokeWidth="2" />
        </g>
        <g
          fill="currentColor"
          fontSize="16"
          fontWeight="700"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {letters.map(({ letter, x, y, turn }, k) => (
            <text key={k} x={x} y={y} transform={`rotate(${turn} ${x} ${y})`}>
              {letter}
            </text>
          ))}
          <text x="23" y="100">
            ★
          </text>
          <text x="177" y="100">
            ★
          </text>
        </g>
      </svg>
      <i aria-hidden="true" style={{ filter, fontSize: `${symbols.length > 2 ? 10.5 : 13}cqi` }}>
        {(symbols.length ? symbols : ['🚗']).map((symbol) => (
          <span key={symbol}>{symbol}</span>
        ))}
      </i>
      <b dir="auto" style={{ fontSize: `${sizeOf(title)}cqi` }}>
        {title}
      </b>
      <span>{result}</span>
    </li>
  );
}
