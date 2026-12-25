import { useState } from 'react';
import type { Item } from '../../shared/game/types';
import { useHold } from '../hooks/hold';
import { useI18n } from '../i18n/context';
import { stamp } from '../store/marks';
import { shownText, whoColor, whoEmoji, whoName } from '../store/select';
import { openDialog, useGame } from '../store/store';

interface Props {
  item: Item;
  on: boolean;
  /** Its place among the cells that make a line; none when it is in no line. */
  lineAt: number | null;
}

/** A tap opens the cell; while playing, a long press marks it. */
export function Cell({ item, on, lineAt }: Props) {
  const s = useGame();
  const { t } = useI18n();
  const inLine = lineAt !== null;
  // Only what is made while the card is on screen moves, not what it opened with.
  const [old, setOld] = useState({ on, inLine });
  if ((old.on && !on) || (old.inLine && !inLine))
    setOld({ on: old.on && on, inLine: old.inLine && inLine });
  const { held, handlers } = useHold({
    onHold: s.game.status === 'play' ? () => stamp(item.id) : null,
    onTap: () => openDialog({ kind: 'cell', id: item.id }),
  });
  const state = [
    on && 'on',
    on && !old.on && 'pop',
    inLine && 'line',
    inLine && !old.inLine && 'lit',
    held && 'held',
  ].filter(Boolean);
  return (
    <button
      type="button"
      className={['cell', ...state].join(' ')}
      style={{ '--k': lineAt ?? 0, '--x': held?.x, '--y': held?.y }}
      data-cell={item.id}
      aria-pressed={on}
      {...handlers}
    >
      <span className="txt" dir="auto">
        {shownText(item, t)}
      </span>
      <span className="tag" style={{ '--c': whoColor(s, item) }}>
        <i>{whoEmoji(s, item)}</i>
        <b>{whoName(item, t)}</b>
      </span>
    </button>
  );
}
