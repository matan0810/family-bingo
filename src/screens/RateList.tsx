import { PredictionRow } from '../components/PredictionRow';
import { secs } from '../game/logic';
import type { Item } from '../game/types';
import { useI18n } from '../i18n/context';
import { openSuggest, rate } from '../store/predictions';
import { rateable, starsBy } from '../store/select';
import { useGame } from '../store/store';
import { useTexts } from '../store/texts';

const LEVELS = [0, 1, 2, 3];

function Stars({ item, given }: { item: Item; given: number | undefined }) {
  const { t } = useI18n();
  return LEVELS.map((k) => {
    const on = given !== undefined && (k ? given >= k : given === 0);
    return (
      <button
        key={k}
        type="button"
        className={`star${on ? ' on' : ''}`}
        data-rate={item.id}
        data-k={k}
        aria-label={t.stars(k)}
        aria-pressed={given === k}
        // A tap on the current star lowers it by one.
        onClick={() => rate(item.id, given === k && k > 0 ? k - 1 : k)}
      >
        {k ? '★' : '🥱'}
      </button>
    );
  });
}

/** What this rater may rate: nothing about them, and nothing of theirs. */
export function RateList({ me }: { me: string }) {
  const s = useGame();
  const { t } = useI18n();
  const list = rateable(s, me).sort((a, b) =>
    secs(a.at) === secs(b.at) ? 0 : secs(a.at) - secs(b.at),
  );
  const given = starsBy(s.ratings, me);
  const sent = new Set(s.suggestionsOut.filter((x) => x.from === me).map((x) => x.item));
  useTexts(list);
  return (
    <>
      <h2>
        {t.rateTitle}{' '}
        <span className="muted" id="rateCnt">
          ({list.filter((i) => given.has(i.id)).length}/{list.length})
        </span>
      </h2>
      <p className="muted">{t.rateNote}</p>
      <ul id="rate">
        {!list.length && <li className="empty">{t.nothingToRate}</li>}
        {list.map((i) => (
          <PredictionRow key={i.id} item={i}>
            <span className="stars">
              <Stars item={i} given={given.get(i.id)} />
              {sent.has(i.id) ? (
                <span className="sent">{t.suggestionSent}</span>
              ) : (
                <button
                  type="button"
                  className="star write"
                  data-suggest={i.id}
                  aria-label={t.suggest}
                  onClick={() => openSuggest(i)}
                >
                  ✏️
                </button>
              )}
            </span>
          </PredictionRow>
        ))}
      </ul>
    </>
  );
}
