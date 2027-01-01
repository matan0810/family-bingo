import { useState } from 'react';
import { winnersOf } from '../../../shared/game/places';
import { SmallCard } from '../../components/SmallCard';
import { useI18n } from '../../i18n/context';
import type { CeremonyProps } from './Ceremony';

/** One card at a time, from the last place to the first. */
export function Places({ results, onDone }: CeremonyProps) {
  const { t } = useI18n();
  const [shown, setShown] = useState(0);
  const others = results.slice(winnersOf(results).length);
  const now = shown ? others.at(-shown) : undefined;
  const last = shown === others.length;
  return (
    <>
      <div role="status">
        <h2 className="wtitle">{now ? t.placeOf(now.place, now.player) : t.whoWon}</h2>
      </div>
      <button
        type="button"
        className="go"
        data-act="uncover"
        onClick={() => (last ? onDone() : setShown(shown + 1))}
      >
        {last ? t.ceremony.last : shown ? t.ceremony.next : t.ceremony.start.places}
      </button>
      <ol className="everyone">
        {others.map((r, k) =>
          k >= others.length - shown ? (
            <li key={r.player} className="small-card in">
              <SmallCard result={r} placed />
            </li>
          ) : (
            <li key={r.player} className="small-card blank" aria-hidden="true">
              {r.place}
            </li>
          ),
        )}
      </ol>
    </>
  );
}
