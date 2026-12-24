import { Dialog } from '../components/Dialog';
import { useI18n } from '../i18n/context';
import { toggle } from '../store/marks';
import { itemsById, marksOf, shownText, whoEmoji, whoName } from '../store/select';
import { closeDialog, useGame } from '../store/store';

/** A cell's full text. Marking is a second tap, on purpose: a stray one marks nothing. */
export function CellDialog() {
  const s = useGame();
  const { t } = useI18n();
  const id = s.dialog?.kind === 'cell' ? s.dialog.id : '';
  const item = itemsById(s).get(id);
  const on = marksOf(s, s.me).has(id);
  const playing = s.game.status === 'play';
  return (
    <Dialog
      id="cellDlg"
      open={item !== undefined}
      onClose={closeDialog}
      title={item && `${whoEmoji(s, item)} ${whoName(item, t)}`}
    >
      <p className="cell-text" id="cellText" dir="auto">
        {item && shownText(s, item, t)}
      </p>
      <p className="muted">{!playing ? t.noteEnded : on ? t.noteMarked : t.noteMark}</p>
      {playing && (
        <div className="row save">
          <button
            type="button"
            id="cellMark"
            className={on ? 'ghost' : undefined}
            onClick={() => {
              closeDialog();
              toggle(id);
            }}
          >
            {on ? t.unmark : t.markIt}
          </button>
        </div>
      )}
    </Dialog>
  );
}
