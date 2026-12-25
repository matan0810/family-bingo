import { bingoCells, isBlackout } from '../../shared/game/logic';
import { useI18n } from '../i18n/context';
import type { Strings } from '../i18n/strings';
import { cardOf, marksOf, ranking, sizeOf, winOf } from '../store/select';
import { useGame, type State } from '../store/store';
import { Card } from './Card';
import { MyEmoji } from './MyEmoji';
import { Scores } from './Scores';
import { History } from './History';

/** What my marks have come to, by how the game is won. */
function bannerOf(s: State, me: string, t: Strings) {
  const ids = cardOf(s, me);
  const on = marksOf(s, me);
  const bingo = bingoCells(ids, on, sizeOf(s)).size > 0;
  if (winOf(s) === 'line') {
    const place = ranking(s).find((r) => r.p === me)?.place;
    return bingo && place ? (place === 1 ? t.bannerWon : t.bannerPlace(place)) : null;
  }
  return isBlackout(ids, on) ? t.bannerFull : bingo ? t.bannerBingo : null;
}

export function Play({ me }: { me: string }) {
  const s = useGame();
  const { t } = useI18n();
  const cells = cardOf(s, me).length;
  const marked = marksOf(s, me).size;
  const banner = bannerOf(s, me, t);
  return (
    <>
      <div className="cols play">
        <div>
          <div className="panel status">
            <div className="ring" id="ring" style={{ '--p': cells ? (marked / cells) * 100 : 0 }}>
              <span id="cnt" dir="ltr">
                {marked}/{cells}
              </span>
            </div>
            <div>
              <h2 className="mycard">
                {t.cardOf(me)} <MyEmoji me={me} />
              </h2>
              <div className="muted" id="rule">
                {t.rule[winOf(s)]}
              </div>
            </div>
          </div>
          <div id="banner">{banner && <div className="banner">{banner}</div>}</div>
          <Card />
          <p className="muted hint">{t.holdHint}</p>
        </div>
        <div>
          <h2>{t.scoresTitle}</h2>
          <Scores />
          <History />
        </div>
      </div>
    </>
  );
}
