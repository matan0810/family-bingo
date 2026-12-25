import { GeneralAvatar } from '../components/GeneralAvatar';
import { PlayerCounts } from '../components/PlayerCounts';
import { GENERAL } from '../../shared/game/config';
import { subjectOf } from '../../shared/game/logic';
import { useI18n } from '../i18n/context';
import { useGame } from '../store/store';
import { Hello } from './Hello';
import { MyPredictions } from './MyPredictions';
import { PredictionForm } from './PredictionForm';
import { History } from './History';

/** Writing predictions: everyone sees only their own. */
export function Entry({ me }: { me: string }) {
  const { items } = useGame();
  const { t } = useI18n();
  const countOf = (subject?: string) => items.filter((i) => subjectOf(i) === subject).length;
  return (
    <>
      <div className="cols write">
        <div>
          <Hello me={me} />
          <h2>{t.newPrediction}</h2>
          <PredictionForm me={me} />
          <h2>{t.countsTitle}</h2>
          <PlayerCounts id="counts" count={countOf}>
            <span style={{ '--c': GENERAL.color }}>
              <GeneralAvatar />
              {t.general} <b>{countOf()}</b>
            </span>
          </PlayerCounts>
        </div>
        <div>
          <h2>{t.myPredictions}</h2>
          <p className="muted">{t.secrecy}</p>
          <MyPredictions me={me} canDelete />
          <History />
        </div>
      </div>
    </>
  );
}
