import { SmallCard } from '../components/SmallCard';
import { useI18n } from '../i18n/context';
import type { Result } from '../store/select';
import { openDialog } from '../store/store';

/** The other cards, by place; a tap opens one in large. */
export function Everyone({ results }: { results: readonly Result[] }) {
  const { t } = useI18n();
  if (!results.length) return null;
  // With nothing marked, there are no places.
  const placed = results.some((r) => r.n > 0 || r.place > 1);
  return (
    <>
      <h2>{t.everyone}</h2>
      <ol className="everyone" id="everyone">
        {results.map((r) => (
          <li key={r.player} data-player={r.player}>
            <button
              type="button"
              className="small-card"
              onClick={() => openDialog({ kind: 'board', player: r.player })}
            >
              <SmallCard result={r} placed={placed} />
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}
