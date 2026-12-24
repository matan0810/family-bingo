import { bingoCells, isBlackout } from '../../shared/game/logic';
import { useI18n } from '../i18n/context';
import { cardOf, itemsById, marksOf, sizeOf } from '../store/select';
import { useGame } from '../store/store';
import { useTexts } from '../store/texts';
import { Cell } from './Cell';

/** My card. A cell opens with its full text, and while playing, the button that marks it. */
export function Card() {
  const s = useGame();
  const { t } = useI18n();
  const ids = cardOf(s, s.me);
  const on = marksOf(s, s.me);
  const n = sizeOf(s);
  const byId = itemsById(s);
  const inLine = bingoCells(ids, on, n);
  useTexts(ids.flatMap((id) => byId.get(id) ?? []));
  return (
    <div
      className={`grid${isBlackout(ids, on) ? ' full' : ''}`}
      id="card"
      data-n={n}
      style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}
    >
      {ids.map((id, k) => {
        const item = byId.get(id);
        return item ? (
          <Cell key={id} item={item} on={on.has(id)} inLine={inLine.has(k)} />
        ) : (
          <div key={id} className="cell">
            <span className="txt">{t.deleted}</span>
          </div>
        );
      })}
    </div>
  );
}
