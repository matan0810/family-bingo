import { STATUSES } from '../../shared/game/config';
import { useI18n } from '../i18n/context';
import { useGame } from '../store/store';

export function PhaseBar() {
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
