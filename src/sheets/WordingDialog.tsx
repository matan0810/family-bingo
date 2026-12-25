import { Dialog } from '../components/Dialog';
import { useI18n } from '../i18n/context';
import { itemsById, whoEmoji, whoName } from '../store/select';
import { closeDialog, useGame } from '../store/store';
import { WordingForm } from './WordingForm';

/** The author edits a prediction; a rater suggests another wording. */
export function WordingDialog() {
  const s = useGame();
  const { t } = useI18n();
  const now = s.dialog?.kind === 'edit' || s.dialog?.kind === 'suggest' ? s.dialog : null;
  const item = now && itemsById(s).get(now.id);
  return (
    <Dialog
      id="editDlg"
      className="sheet"
      open={Boolean(item)}
      onClose={closeDialog}
      title={
        item &&
        (now.kind === 'suggest'
          ? t.suggestTitle
          : `${whoEmoji(s, item)} ${item.about.length ? t.predictOn(whoName(item, t)) : t.predictGeneral}`)
      }
    >
      {item && <WordingForm key={item.id} kind={now.kind} item={item} />}
    </Dialog>
  );
}
