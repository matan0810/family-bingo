import { Dialog } from '../components/Dialog';
import { Winner } from '../components/Winner';
import { useI18n } from '../i18n/context';
import { resultsOf } from '../store/select';
import { closeDialog, useGame } from '../store/store';

/** After the game, someone's card in large. */
export function BoardDialog() {
  const s = useGame();
  const { t } = useI18n();
  const player = s.dialog?.kind === 'board' ? s.dialog.player : null;
  const result =
    player !== null && s.game.status === 'ended'
      ? resultsOf(s).find((r) => r.player === player)
      : undefined;
  return (
    <Dialog
      id="boardDlg"
      open={result !== undefined}
      onClose={closeDialog}
      title={result && t.placeOf(result.place, result.player)}
    >
      {result && (
        <div className="podium">
          <div className="won">
            <Winner result={result} />
          </div>
        </div>
      )}
    </Dialog>
  );
}
