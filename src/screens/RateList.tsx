import { PredictionRow } from '../components/PredictionRow';
import { byTime } from '../../shared/game/logic';
import { useI18n } from '../i18n/context';
import { openSuggest } from '../store/predictions';
import { progressOf, rateable, starsBy } from '../store/select';
import { useGame } from '../store/store';
import { useTexts } from '../store/texts';
import { Stars } from './Stars';

/** What this rater may rate: nothing about them, and nothing of theirs. */
export function RateList({ me }: { me: string }) {
  const s = useGame();
  const { t } = useI18n();
  const list = rateable(s, me).sort(byTime);
  const { done, total } = progressOf(s, me);
  const given = starsBy(s.ratings, me);
  const sent = new Set(s.suggestionsOut.filter((x) => x.from === me).map((x) => x.item));
  useTexts(list);
  return (
    <>
      <h2>
        {t.rateTitle}{' '}
        <span className="muted" id="rateCnt">
          ({done}/{total})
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
