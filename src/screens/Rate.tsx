import { Fold } from '../components/Fold';
import { ScoreRow } from '../components/ScoreRow';
import { useI18n } from '../i18n/context';
import { isAdmin, progressOf, ratersOf } from '../store/select';
import { useGame } from '../store/store';
import { Hello } from './Hello';
import { MyPredictions } from './MyPredictions';
import { RateList } from './RateList';
import { Suggestions } from './Suggestions';
import { History } from './History';

/** The admins rate; the others wait, and answer suggested wordings. */
export function Rate({ me }: { me: string }) {
  const s = useGame();
  const { t } = useI18n();
  return (
    <>
      <div className="cols rate">
        <div>
          <Hello me={me} />
          {isAdmin(s, me) ? <RateList me={me} /> : <div className="panel wait">{t.rateWait}</div>}
        </div>
        <div>
          <Suggestions me={me} />
          <h2>{t.ratersTitle}</h2>
          <ul className="score" id="raters">
            {ratersOf(s).map((p) => {
              const { done, total } = progressOf(s, p);
              return (
                <ScoreRow
                  key={p}
                  player={p}
                  part={total ? done / total : 1}
                  number={`${done}/${total}`}
                />
              );
            })}
          </ul>
          <Fold className="mine" title={t.myPredictionsRate}>
            <MyPredictions me={me} canDelete={false} />
          </Fold>
          <History />
        </div>
      </div>
    </>
  );
}
