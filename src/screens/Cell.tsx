import { useState } from 'react';
import type { Item } from '../../shared/game/types';
import { useI18n } from '../i18n/context';
import { shownText, whoColor, whoEmoji, whoName } from '../store/select';
import { openDialog, useGame } from '../store/store';

export function Cell({ item, on, inLine }: { item: Item; on: boolean; inLine: boolean }) {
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
