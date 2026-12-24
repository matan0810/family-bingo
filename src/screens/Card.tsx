import { useState } from 'react';
import { bingoCells, isBlackout } from '../game/logic';
import type { Item } from '../game/types';
import { useI18n } from '../i18n/context';
import {
  cardOf,
  itemsById,
  marksOf,
  shownText,
  sizeOf,
  whoColor,
  whoEmoji,
  whoName,
} from '../store/select';
import { openDialog, useGame } from '../store/store';
import { useTexts } from '../store/texts';

function Cell({ item, on, inLine }: { item: Item; on: boolean; inLine: boolean }) {
  const s = useGame();
  const { t } = useI18n();
  // Only a mark made while the card is on screen is stamped, not the ones it opened with.
  const [old, setOld] = useState(on);
  if (old && !on) setOld(false);
  const state = `${on ? ' on' : ''}${on && !old ? ' pop' : ''}${inLine ? ' line' : ''}`;
  return (
    <button
      type="button"
      className={`cell${state}`}
      data-cell={item.id}
      aria-pressed={on}
      onClick={() => openDialog({ kind: 'cell', id: item.id })}
    >
      <span className="txt" dir="auto">
        {shownText(s, item, t)}
      </span>
      <span className="tag" style={{ '--c': whoColor(s, item) }}>
        <i>{whoEmoji(s, item)}</i>
        <b>{whoName(item, t)}</b>
      </span>
    </button>
  );
}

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
