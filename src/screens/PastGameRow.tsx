import { day, medal } from '../game/format';
import type { PastGame } from '../../shared/game/types';
import { useI18n } from '../i18n/context';
import { who, whoAll } from '../store/select';
import { useGame } from '../store/store';

export function PastGameRow({ game }: { game: PastGame }) {
  const s = useGame();
  const { t } = useI18n();
  const top = Math.max(0, ...game.prophets.map((x) => x.n));
  const prophets = game.prophets.filter((x) => x.n === top).map((x) => x.p);
  return (
    <li className="hist">
      {game.title && <b dir="auto">{game.title}</b>}
      <div className="muted">
        {day(game.at, t.locale, t.now)} · {game.size}×{game.size}
      </div>
      <div>
        {game.results.map((r) => (
          <span className="res" key={r.p}>
            {medal(r.place)} {who(s, r.p)}{' '}
            <small>
              {r.blackout ? '🏆' : r.bingo && '🎉'}
              {r.n}/{game.size ** 2}
            </small>
          </span>
        ))}
      </div>
      {top > 0 && <div className="muted">{t.historyProphets(whoAll(s, prophets), top)}</div>}
    </li>
  );
}
