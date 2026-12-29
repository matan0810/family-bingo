import type { ComponentProps } from 'react';
import type { passportOf } from './stamps';
import { useI18n } from '../i18n/context';
import { rosette } from './draw';
import { Page } from './Page';
import { PAGE } from './scenery';

const WOVEN = rosette([170, 150], 150, 14, 7, 16);
const BEHIND = rosette([61, 77], 92, 16, 8, 12);
const { width, height } = PAGE;
/** A line of the code at the foot of the page: words of the game, and nothing a machine would read. */
const code = (...words: (string | number)[]) => words.join('<<').padEnd(34, '<');

interface Props extends Pick<ComponentProps<typeof Page>, 'scene' | 'dark' | 'bound'> {
  name: string;
  emoji: string;
  sums: ReturnType<typeof passportOf>;
}
/** Whose passport it is: a photo, the first and the last trip, and the sums. */
export function IdentityPage({ name, emoji, sums, ...page }: Props) {
  const { t } = useI18n();
  const { stamps, trips, marks, wins } = sums;
  const [first, last] = [stamps[0], stamps.at(-1)];
  const since =
    first && new Intl.DateTimeFormat(t.locale, { month: 'long', year: 'numeric' }).format(first.at);
  const counts = [
    [trips, t.passport.trips],
    [marks, t.passport.marks],
    [wins, t.passport.wins],
  ] as const;
  return (
    <Page {...page}>
      <svg className="woven" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <path d={WOVEN} />
      </svg>
      <div className="mine-page" id="passport">
        <p className="heading">
          <b>{t.brand}</b>
          <span>{t.passport.onCover.word}</span>
        </p>
        <div className="photo" aria-hidden="true">
          <svg viewBox="0 0 122 154">
            <rect width="122" height="154" fill="#d9ecf5" />
            <path d={BEHIND} fill="none" stroke="#3f7fae" strokeWidth=".5" opacity=".55" />
          </svg>
          <em>{emoji}</em>
        </div>
        <dl className="lines-of">
          <div>
            <dt>{t.passport.name}</dt>
            <dd>{name}</dd>
          </div>
          {since && (
            <div>
              <dt>{t.passport.since}</dt>
              <dd className="s">{since}</dd>
            </div>
          )}
          {last && (
            <div>
              <dt>{t.passport.last}</dt>
              <dd className="s" dir="auto">
                {last.title}
              </dd>
            </div>
          )}
        </dl>
        <dl className="sums">
          {counts.map(([n, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
        <p className="valid">{t.passport.valid}</p>
      </div>
      <p className="code" aria-hidden="true">
        {code('BINGO', 'ON<THE<ROAD')}
        <br />
        {code(`${trips}TRIPS`, `${marks}MARKS`, `${wins}WINS`)}
      </p>
    </Page>
  );
}
