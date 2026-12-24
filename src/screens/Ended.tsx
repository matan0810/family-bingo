import { useI18n } from '../i18n/context';
import { ranking, whoAll } from '../store/select';
import { useGame } from '../store/store';
import { Card } from './Card';
import { Scores } from './Scores';
import { Summary } from './Summary';
import { Tail } from './Tail';

export function Ended() {
  const s = useGame();
  const { t } = useI18n();
  const winners = ranking(s)
    .filter((r) => r.place === 1)
    .map((r) => r.p);
  return (
    <>
      <div className="banner" id="winner">
        {winners.length ? t.winners(whoAll(s, winners)) : t.phase.ended}
      </div>
      <div className="cols ended">
        <div>
          <h2>{t.results}</h2>
          <Scores />
          <Summary />
        </div>
        <div>
          <h2>{t.myCard}</h2>
          <Card />
          <Tail />
        </div>
      </div>
    </>
  );
}
