import { useI18n } from '../i18n/context';
import { open } from '../router/route';
import { endGame, startRating } from '../store/phases';
import { ratersOf, sizeOf, whoAll, winOf } from '../store/select';
import { useGame } from '../store/store';
import { StepButton } from './StepButton';

/** The one next step of the phase, for whoever runs the game. After the end there is none. */
export function NextStep() {
  const s = useGame();
  const { t } = useI18n();
  const { status } = s.game;
  if (status === 'ended') return null;
  const n = sizeOf(s);
  const step = {
    entry: {
      title: t.entryNext,
      note: t.entryNextNote(whoAll(s, ratersOf(s))),
      button: (
        <StepButton className="wide" act="rate" run={startRating}>
          {s.ratings.length ? t.backToRating : t.toRating}
        </StepButton>
      ),
    },
    rate: {
      title: t.rateNext,
      note: t.ratersAre(whoAll(s, ratersOf(s))),
      button: (
        <button
          type="button"
          className="wide"
          data-go="settings/cards"
          onClick={() => open('settings/cards')}
        >
          {t.toCards}
        </button>
      ),
    },
    play: {
      title: t.playNext(n, t.wins[winOf(s)]),
      note: t.playNextNote,
      button: (
        <StepButton className="wide" act="end" run={endGame}>
          {t.endGame}
        </StepButton>
      ),
    },
  }[status];
  return (
    <div className="next">
      <small>{t.phase[status]}</small>
      <h3>{step.title}</h3>
      <p>{step.note}</p>
      {step.button}
    </div>
  );
}
