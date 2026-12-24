import type { ReactNode } from 'react';
import { Fold } from '../components/Fold';
import { STATUSES } from '../config';
import { useI18n } from '../i18n/context';
import { backToRating, endGame, newGame, resetGame } from '../store/phases';
import { isFounder, sizeOf, who, winOf } from '../store/select';
import { freeName } from '../store/settings';
import { useGame } from '../store/store';
import { EntryStep } from './EntryStep';
import { NewCards } from './NewCards';
import { NextStep, StepButton } from './NextStep';
import { RateStep } from './RateStep';

/** A fold whose state outlives the tab. */
export type FoldState = (id: string) => {
  id: string;
  open: boolean;
  onToggle: (open: boolean) => void;
};

function PhaseBar() {
  const { game } = useGame();
  const { t } = useI18n();
  const at = STATUSES.indexOf(game.status);
  return (
    <div className="stepper">
      {STATUSES.map((status, k) => (
        <span key={status} className={k < at ? 'done' : k === at ? 'now' : undefined}>
          {k < at && '✓ '}
          {t.stages[status]}
        </span>
      ))}
    </div>
  );
}

/** For someone whose old phone is out of reach. */
function StuckNames({ fold }: { fold: FoldState }) {
  const s = useGame();
  const { t } = useI18n();
  const taken = s.config.players.filter((p) => s.claims[p] !== undefined && p !== s.me);
  return (
    <Fold {...fold('free')} title={t.stuck}>
      <p className="muted">{t.stuckNote}</p>
      <div className="chips">
        {!taken.length && <span className="muted">{t.noneTaken}</span>}
        {taken.map((p) => (
          <button
            key={p}
            type="button"
            className="ghost"
            data-free={p}
            onClick={() => void freeName(p)}
          >
            {who(s, p)} ✕
          </button>
        ))}
      </div>
    </Fold>
  );
}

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
