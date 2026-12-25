import { useEffect, useState } from 'react';
import { isCalm } from '../../hooks/calm';
import { useI18n } from '../../i18n/context';
import type { CeremonyProps } from './Ceremony';

/** The longest drive, and a moment to see who got there. */
const DRIVE_S = 4.2;
const LOOK_S = 1.2;
/** How far from the start the last place gets. */
const LEAST = 0.2;

/** Everyone drives to the flag; the first place gets there, the others as near as their place. */
export function Race({ results, onDone }: CeremonyProps) {
  const { t } = useI18n();
  const [off, setOff] = useState(false);
  useEffect(() => {
    if (!off) return;
    const timer = setTimeout(onDone, isCalm() ? 0 : (DRIVE_S + LOOK_S) * 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one drive, whatever is drawn meanwhile
  }, [off]);
  const last = Math.max(...results.map((r) => r.place));
  const reach = (place: number) => 1 - ((1 - LEAST) * (place - 1)) / Math.max(1, last - 1);
  return (
    <>
      <h2 className="wtitle">{t.whoWon}</h2>
      <button
        type="button"
        className="go"
        data-act="uncover"
        disabled={off}
        onClick={() => setOff(true)}
      >
        {off ? t.ceremony.driving : t.ceremony.start.race}
      </button>
      <ul className={`race${off ? ' off' : ''}`}>
        {/* By name: the order must not tell. */}
        {results
          .toSorted((a, b) => a.player.localeCompare(b.player))
          .map((r) => (
            <li
              key={r.player}
              style={{
                '--c': r.color,
                '--to': reach(r.place),
                '--s': `${DRIVE_S * (0.55 + 0.45 * reach(r.place))}s`,
              }}
            >
              <span className="name">{r.player}</span>
              <span className="lane">
                <span className="av">{r.emoji}</span>
              </span>
            </li>
          ))}
      </ul>
    </>
  );
}
