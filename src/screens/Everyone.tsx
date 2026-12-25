import { Board } from '../components/Board';
import { useI18n } from '../i18n/context';
import type { Result } from '../store/select';

/** The other cards, by place. */
export function Everyone({ results }: { results: readonly Result[] }) {
  const { t } = useI18n();
  if (!results.length) return null;
  return (
    <>
      <h2>{t.everyone}</h2>
      <ol className="everyone" id="everyone">
        {results.map((r) => (
          <li key={r.player} data-player={r.player}>
            {/* With nothing marked, there are no places. */}
            {results.some((x) => x.n > 0 || x.place > 1) && (
              <span className="num" data-place={r.place}>
                {r.place}
              </span>
            )}
            <span className="name">
              <span className="av" style={{ '--c': r.color }}>
                {r.emoji}
              </span>
              <b>{r.player}</b>
            </span>
            <Board result={r} />
            <span className="muted" dir="ltr">
              {r.n}/{r.cells.length}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}
