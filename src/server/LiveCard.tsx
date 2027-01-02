import { useEffect, useState } from 'react';
import { bingoCells } from '../../shared/game/board';
import { shuffle } from '../../shared/game/cards';
import { COLORS } from '../../shared/game/config';
import { without } from '../../shared/lists';
import { MINI, MINI_MORE } from '../config';
import { useI18n } from '../i18n/context';
import { confetti } from '../ui/confetti';

const SIZE = 3;
/** How long a bingo stands before the next card. */
const NEXT_MS = 2600;
const [FIRST] = MINI;
/** With the first one marked, it makes a line. */
const HINTED = MINI[4];

/** A little card to play with before signing in: three in a line are a bingo, and another card comes. */
export function LiveCard() {
  const { t } = useI18n();
  const [cells, setCells] = useState<readonly string[]>(MINI);
  const [marked, setMarked] = useState<readonly string[]>([FIRST]);
  const [touched, setTouched] = useState(false);
  const line = bingoCells(cells, new Set(marked), SIZE);
  const won = line.size > 0;

  useEffect(() => {
    if (!won) return;
    confetti(110, [...COLORS.values()]);
    const next = setTimeout(() => {
      setCells(shuffle([...MINI, ...MINI_MORE]).slice(0, SIZE ** 2));
      setMarked([]);
    }, NEXT_MS);
    return () => clearTimeout(next);
  }, [won]);

  const tap = (cell: string) => {
    if (won) return;
    setTouched(true);
    setMarked(marked.includes(cell) ? without(marked, cell) : [...marked, cell]);
  };
  return (
    <div className="live">
      <div className={won ? 'mini cheers' : 'mini'} role="group" aria-label={t.bingoTry}>
        {cells.map((cell, k) => (
          <button
            key={cell}
            type="button"
            aria-pressed={marked.includes(cell)}
            className={line.has(k) ? 'line' : !touched && cell === HINTED ? 'beckon' : undefined}
            style={line.has(k) ? { '--k': k } : undefined}
            onClick={() => tap(cell)}
          >
            <span>{cell}</span>
          </button>
        ))}
        <b className="yay" role="status">
          {won && t.bingoShout}
        </b>
      </div>
      <p className="try" aria-hidden="true">
        {!touched && `👆 ${t.bingoTry}`}
      </p>
    </div>
  );
}
