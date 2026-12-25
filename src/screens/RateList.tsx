import { Fold } from '../components/Fold';
import { PredictionRow } from '../components/PredictionRow';
import { byTime } from '../../shared/game/logic';
import { useI18n } from '../i18n/context';
import { progressOf, rateable, starsBy } from '../store/select';
import { useGame } from '../store/store';
import { RateDeck } from './RateDeck';
import { Stars } from './Stars';
import { SuggestButton } from './SuggestButton';

/** What this rater may rate: nothing about them, and nothing of theirs. A deck, and a list. */
export function RateList({ me }: { me: string }) {
  const s = useGame();
  const { t } = useI18n();
  const list = rateable(s, me).sort(byTime);
  const { done, total } = progressOf(s, me);
  const given = starsBy(s.ratings, me);
  return (
    <>
      <h2>
        {t.rateTitle}{' '}
        <span className="muted" id="rateCnt">
          ({done}/{total})
        </span>
      </h2>
      <p className="muted">{t.rateNote}</p>
      {list.length ? (
        <RateDeck list={list} given={given} />
      ) : (
        <div className="panel wait">{t.nothingToRate}</div>
      )}
      <Fold id="rateAll" className="mine" title={t.rateAll}>
        <ul id="rate">
          {list.map((i) => (
            <PredictionRow key={i.id} item={i}>
              <span className="stars">
                <Stars item={i} given={given.get(i.id)} />
                <SuggestButton item={i} />
              </span>
            </PredictionRow>
          ))}
        </ul>
      </Fold>
    </>
  );
}
