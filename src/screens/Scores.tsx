import { ScoreRow } from '../components/ScoreRow';
import { useI18n } from '../i18n/context';
import { cardOf, ranking, winOf } from '../store/select';
import { useGame } from '../store/store';

/** The scoreboard, with a badge for a bingo and for a full card. */
export function Scores() {
  const s = useGame();
  const { t } = useI18n();
  const badge = (r: { bingo: boolean; blackout: boolean }) => {
    if (winOf(s) === 'line') return r.bingo && t.badgeWin;
    return r.blackout ? t.badgeFull : r.bingo && t.badgeBingo;
  };
  return (
    <ul className="score" id="score">
      {ranking(s).map((r) => {
        const cells = cardOf(s, r.p).length;
        const won = badge(r);
        return (
          <ScoreRow
            key={r.p}
            player={r.p}
            place={r.place}
            part={r.n / cells}
            number={`${r.n}/${cells}`}
          >
            {won && <span className="win">{won}</span>}
          </ScoreRow>
        );
      })}
    </ul>
  );
}
