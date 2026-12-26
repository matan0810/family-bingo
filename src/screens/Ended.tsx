import { useEffect, useRef, useState } from 'react';
import { winnersOf } from '../../shared/game/logic';
import { Winner } from '../components/Winner';
import { useI18n } from '../i18n/context';
import { getView } from '../server/group';
import { throwConfetti } from '../store/announce';
import { resultsOf } from '../store/select';
import { update, useGame } from '../store/store';
import { isUncovered, saveUncovered } from '../store/uncovered';
import { Card } from './Card';
import { Ceremony } from './ceremony/Ceremony';
import { Everyone } from './Everyone';
import { ShareResults } from './ShareResults';
import { Summary } from './Summary';
import { History } from './History';

const seenHere = () => {
  const view = getView();
  return view?.startedAt === undefined || isUncovered(view.id, view.startedAt);
};

/** The end: the results are uncovered once, and then stand: the cards, the moments, my card. */
export function Ended() {
  const s = useGame();
  const { t } = useI18n();
  const results = resultsOf(s);
  const winners = winnersOf(results);
  const [waiting, setWaiting] = useState(() => !seenHere());
  const covered = waiting || s.replaying;
  const title = useRef<HTMLHeadingElement>(null);
  /** Uncovered just now: the reader's place moves to the winner. */
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    if (fresh && !covered) title.current?.focus();
  }, [fresh, covered]);

  // Leaving in the middle of a repeat ends it.
  useEffect(() => () => update({ replaying: false }), []);

  const uncover = () => {
    const view = getView();
    if (view?.startedAt !== undefined) saveUncovered(view.id, view.startedAt);
    setWaiting(false);
    update({ replaying: false });
    setFresh(true);
    window.scrollTo(0, 0);
    throwConfetti(200);
  };
  if (covered && winners.length > 0) return <Ceremony results={results} onDone={uncover} />;

  const headline = winners.length ? t.winners(winners.map((r) => r.player)) : t.nobodyWon;
  return (
    <div className="cols ended">
      <div className="podium" data-winners={winners.length}>
        <div className="won">
          {winners.map((r) => (
            <Winner key={r.player} result={r} />
          ))}
        </div>
        <h2 className="wtitle" id="winner" ref={title} tabIndex={-1}>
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
        <History />
      </div>
    </div>
  );
}
