import type { ReactNode } from 'react';
import { Fold, type FoldState } from '../components/Fold';
import { useI18n } from '../i18n/context';
import { backToRating, endGame, newGame, resetGame } from '../store/phases';
import { isFounder, sizeOf, winOf } from '../store/select';
import { useGame } from '../store/store';
import { EntryStep } from './EntryStep';
import { NewCards } from './NewCards';
import { NextStep } from './NextStep';
import { PhaseBar } from './PhaseBar';
import { RateStep } from './RateStep';
import { StepButton } from './StepButton';
import { StuckNames } from './StuckNames';

/** Running the game: where it is, the one next step, and rarer tools folded away. */
export function AdminTab({ fold }: { fold: FoldState }) {
  const s = useGame();
  const { t } = useI18n();
  const n = sizeOf(s);
  const step: Record<typeof s.game.status, () => ReactNode> = {
    entry: () => <EntryStep />,
    rate: () => <RateStep fold={fold} />,
    play: () => (
      <>
        <NextStep title={t.playNext(n, t.wins[winOf(s)])} act="end" label={t.endGame} run={endGame}>
          <p className="muted">{t.playNextNote}</p>
        </NextStep>
        {isFounder(s, s.me) && <NewCards fold={fold} />}
      </>
    ),
    ended: () => <NextStep title={t.endedNext} act="new" label={t.newGame} run={newGame} />,
  };
  return (
    <section className="pane" id="adm">
      <PhaseBar />
      {step[s.game.status]()}
      <StuckNames fold={fold} />
      {s.game.status === 'play' && (
        <Fold {...fold('danger')} className="danger" title={t.danger}>
          <p className="muted">{t.dangerPlayNote}</p>
          <div className="row">
            <StepButton className="ghost warn" act="backRate" run={backToRating}>
              {t.playToRating}
            </StepButton>
            <StepButton className="ghost warn" act="reset" run={resetGame}>
              {t.reset}
            </StepButton>
          </div>
        </Fold>
      )}
    </section>
  );
}
