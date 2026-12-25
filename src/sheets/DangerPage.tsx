import { can } from '../../shared/capabilities';
import { useI18n } from '../i18n/context';
import { useView } from '../server/group';
import { deleteGroup, wipeHistory, wipeTrip } from '../server/manage';
import { backToRating, resetGame } from '../store/phases';
import { StepButton } from './StepButton';

/** What cannot be undone. Each says what goes and what stays, and takes a typed word. */
export function DangerPage() {
  const { t } = useI18n();
  const view = useView();
  const role = view?.members.find((m) => m.id === view.me)?.role;
  if (!view || !role) return null;
  return (
    <div className="stack">
      {view.status === 'play' && (
        <>
          <p className="muted">{t.dangerPlayNote}</p>
          <StepButton className="ghost warn" act="backRate" run={backToRating}>
            {t.playToRating}
          </StepButton>
          <StepButton className="ghost warn" act="reset" run={resetGame}>
            {t.reset}
          </StepButton>
        </>
      )}
      {can(role, 'group.delete') && (
        <>
          <p className="muted">{t.group.dangerNote}</p>
          {view.status === 'entry' && (
            <button
              type="button"
              className="ghost warn"
              data-grp="wipe"
              onClick={() => void wipeTrip()}
            >
              {t.wipe}
            </button>
          )}
          {view.history.length > 0 && (
            <button
              type="button"
              className="ghost warn"
              data-grp="wipeHist"
              onClick={() => void wipeHistory()}
            >
              {t.wipeHistory}
            </button>
          )}
          <button
            type="button"
            className="ghost warn"
            data-grp="delete"
            onClick={() => void deleteGroup()}
          >
            {t.group.delete}
          </button>
        </>
      )}
    </div>
  );
}
