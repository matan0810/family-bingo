import type { ReactNode } from 'react';
import { CEREMONIES } from '../../shared/game/config';
import { Choice } from '../components/Choice';
import { Fold, type FoldState } from '../components/Fold';
import { useI18n } from '../i18n/context';
import { AboutGame } from '../server/AboutGame';
import { setCeremony } from '../server/actions';
import { backToRating, endGame, newGame, resetGame } from '../store/phases';
import { ceremonyOf, isOwner, sizeOf, winOf } from '../store/select';
import { useGame } from '../store/store';
import { EntryStep } from './EntryStep';
import { NewCards } from './NewCards';
import { NextStep } from './NextStep';
import { PhaseBar } from './PhaseBar';
import { RateStep } from './RateStep';
import { StepButton } from './StepButton';

/** Running the game: where it is, the one next step, and rarer tools below or folded away. */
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
        {isOwner(s, s.me) && <NewCards fold={fold} />}
      </>
    ),
    ended: () => (
      <div className="round">
        <div className="step">{t.phase.ended}</div>
        <p className="muted">{t.endedNext}</p>
        <hr />
        <div className="step">{t.newGameTitle}</div>
        <p className="muted">{t.newGameNote}</p>
        <StepButton className="ghost" act="new" run={newGame}>
          {t.newGame}
        </StepButton>
      </div>
    ),
  };
  return (
    <section className="pane" id="adm">
      <PhaseBar />
      {step[s.game.status]()}
      {s.game.status !== 'entry' && (
        <>
          <Choice
            name="ceremony"
            label={t.ceremony.label}
            value={ceremonyOf(s)}
            onChoose={(next) => void setCeremony(next)}
            options={CEREMONIES.map((value) => ({ value, label: t.ceremony.names[value] }))}
          />
          <p className="muted">{t.ceremony.notes[ceremonyOf(s)]}</p>
        </>
      )}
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
      <AboutGame />
    </section>
  );
}
