import { winnersOf } from '../../shared/game/logic';
import { Board } from '../components/Board';
import { useI18n } from '../i18n/context';
import { resultsOf } from '../store/select';
import { useGame } from '../store/store';
import { Card } from './Card';
import { Everyone } from './Everyone';
import { ShareResults } from './ShareResults';
import { Summary } from './Summary';
import { Tail } from './Tail';

/** The end: the winning card, everyone's, the trip's moments, and my own card. */
export function Ended() {
  const s = useGame();
  const { t } = useI18n();
  const results = resultsOf(s);
  const winners = winnersOf(results);
  const headline = winners.length ? t.winners(winners.map((r) => r.player)) : t.nobodyWon;
  return (
    <div className="cols ended">
      <div className="podium" data-winners={winners.length}>
        <div className="won">
          {winners.map((r) => (
            <div key={r.player} className="wcard">
              <Board result={r} />
              <span className="av" style={{ '--c': r.color }}>
                {r.emoji}
              </span>
              {r.bingo && (
                <b className="shout" aria-hidden="true">
                  {t.bingoShout}
                </b>
              )}
            </div>
          ))}
        </div>
        <h2 className="wtitle" id="winner">
          {headline}
        </h2>
        {winners.length > 0 && <ShareResults results={results} headline={headline} />}
      </div>
      <div>
        <Everyone
          results={winners.length ? results.filter((r) => !winners.includes(r)) : results}
        />
        <Summary />
        <h2>{t.myCard}</h2>
        <Card />
        <Tail />
      </div>
    </div>
  );
}
