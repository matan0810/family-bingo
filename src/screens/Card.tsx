import type { KeyboardEvent } from 'react';
import { bingoCells, isBlackout } from '../../shared/game/logic';
import { useI18n } from '../i18n/context';
import { cardOf, itemsById, marksOf, sizeOf } from '../store/select';
import { useGame } from '../store/store';
import { Cell } from './Cell';

/** The arrows move between the cells, as they look on screen. */
function moveFocus(e: KeyboardEvent<HTMLElement>, n: number) {
  const ahead = getComputedStyle(e.currentTarget).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const back = ahead === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
  const step = { [ahead]: 1, [back]: -1, ArrowDown: n, ArrowUp: -n }[e.key];
  if (step === undefined || !(document.activeElement instanceof HTMLElement)) return;
  const cells = [...e.currentTarget.children];
  const next = cells[cells.indexOf(document.activeElement) + step];
  e.preventDefault();
  if (next instanceof HTMLElement) next.focus();
}

/**
 * My card. A cell opens with its full text, and while playing, the button that marks it;
 * a long press marks it at once.
 */
export function Card() {
  const s = useGame();
  const { t } = useI18n();
  const ids = cardOf(s, s.me);
  const on = marksOf(s, s.me);
  const n = sizeOf(s);
  const byId = itemsById(s);
  const inLine = [...bingoCells(ids, on, n)].sort((a, b) => a - b);
  return (
    <div
      className={`grid${isBlackout(ids, on) ? ' full' : ''}`}
      id="card"
      data-n={n}
      onKeyDown={(e) => moveFocus(e, n)}
      style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}
    >
      {ids.map((id, k) => {
        const item = byId.get(id);
        return item ? (
          <Cell
            key={id}
            item={item}
            on={on.has(id)}
            lineAt={inLine.includes(k) ? inLine.indexOf(k) : null}
          />
        ) : (
          <div key={id} className="cell">
            <span className="txt">{t.deleted}</span>
          </div>
        );
      })}
    </div>
  );
}
