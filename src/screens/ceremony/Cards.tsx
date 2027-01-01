import { useEffect, useState } from 'react';
import { SmallCard } from '../../components/SmallCard';
import { isCalm } from '../../hooks/calm';
import { useI18n } from '../../i18n/context';
import type { CeremonyProps } from './Ceremony';

/** Time to see the last card turned. */
const LOOK_MS = 1100;

/** Everyone's card face down, turned over in any order. */
export function Cards({ results, onDone }: CeremonyProps) {
  const { t } = useI18n();
  const [up, setUp] = useState<ReadonlySet<string>>(new Set());
  const left = results.length - up.size;
  useEffect(() => {
    if (left) return;
    const timer = setTimeout(onDone, isCalm() ? 0 : LOOK_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when none is left
  }, [left]);
  return (
    <>
      <h2 className="wtitle">{t.whoWon}</h2>
      <p className="muted" role="status">
        {left > 0 && t.ceremony.left(left)}
      </p>
      <ul className="everyone turning">
        {results
          .toSorted((a, b) => a.player.localeCompare(b.player))
          .map((r) => (
            <li key={r.player} className={up.has(r.player) ? 'up' : undefined}>
              <button
                type="button"
                className="face down"
                style={{ '--c': r.color }}
                disabled={up.has(r.player)}
                aria-label={t.ceremony.turn(r.player)}
                data-turn={r.player}
                onClick={() => setUp(new Set([...up, r.player]))}
              >
                <span className="av">{r.emoji}</span>
                <b>{r.player}</b>
              </button>
              <div className="face small-card" aria-hidden={!up.has(r.player)}>
                {/* Not on the page before it is turned: nothing to peek at. */}
                {up.has(r.player) && <SmallCard result={r} placed />}
              </div>
            </li>
          ))}
      </ul>
    </>
  );
}
