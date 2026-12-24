import { Choice } from '../components/Choice';
import { Fold, type FoldState } from '../components/Fold';
import { PlayerCounts } from '../components/PlayerCounts';
import { SIZES, WINS } from '../../shared/game/config';
import { useI18n } from '../i18n/context';
import { backToEntry, startGame } from '../store/phases';
import { nextSize, nextWin, poolFor, ratersOf, whoAll } from '../store/select';
import { update, useGame } from '../store/store';
import { Enough } from './Enough';
import { NextStep } from './NextStep';
import { StepButton } from './StepButton';
import { Tuning } from './Tuning';

/** Making the cards: the board, how to win, and how they are mixed. */
export function RateStep({ fold }: { fold: FoldState }) {
  const s = useGame();
  const { t } = useI18n();
  const size = nextSize(s);
  const win = nextWin(s);
  const pick = (change: Partial<typeof s.pick>) => update({ pick: { ...s.pick, ...change } });
  const tuning = fold('tune');
  return (
    <>
      <NextStep title={t.rateNext} act="gen" label={t.makeCards} run={startGame}>
        <p className="muted">{t.ratersAre(whoAll(s, ratersOf(s)))}</p>
        <Choice
          name="size"
          label={t.boardSize}
          value={size}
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
        <Fold {...fold('pool')} title={t.pool}>
          <p className="muted">{t.poolNote(size * size)}</p>
          <PlayerCounts count={(p) => poolFor(s, p).length} />
          <Enough />
        </Fold>
        <Fold {...tuning} title={t.tuning}>
          {tuning.open && <Tuning />}
        </Fold>
      </NextStep>
      <div className="row">
        <StepButton className="ghost small" act="back" run={backToEntry}>
          {t.toEntry}
        </StepButton>
      </div>
    </>
  );
}
