import { useState } from 'react';
import { SIZES, WINS } from '../../shared/game/config';
import { Choice } from '../components/Choice';
import { Fold } from '../components/Fold';
import { useI18n } from '../i18n/context';
import { backToEntry, startGame } from '../store/phases';
import { nextSize, nextWin } from '../store/select';
import { update, useGame } from '../store/store';
import { StepButton } from './StepButton';
import { Tuning } from './Tuning';

/** Making the cards: the board, how to win, and how they are mixed. */
export function CardsPage() {
  const s = useGame();
  const { t } = useI18n();
  const [tuning, setTuning] = useState(false);
  const win = nextWin(s);
  const pick = (change: Partial<typeof s.pick>) => update({ pick: { ...s.pick, ...change } });
  return (
    <>
      <Choice
        name="size"
        label={t.boardSize}
        value={nextSize(s)}
        onChoose={(n) => pick({ size: n })}
        options={SIZES.map((n) => ({ value: n, label: `${n}×${n}` }))}
      />
      <Choice
        name="win"
        label={t.howToWin}
        value={win}
        onChoose={(w) => pick({ win: w })}
        options={WINS.map((w) => ({ value: w, label: t.wins[w] }))}
      />
      <p className="muted">{t.winNote[win]}</p>
      <Fold id="tune" title={t.tuning} open={tuning} onToggle={setTuning}>
        {tuning && <Tuning />}
      </Fold>
      <div className="row save">
        <StepButton className="wide" act="gen" run={startGame}>
          {t.makeCards}
        </StepButton>
      </div>
      <StepButton className="ghost wide" act="back" run={backToEntry}>
        {t.toEntry}
      </StepButton>
    </>
  );
}
