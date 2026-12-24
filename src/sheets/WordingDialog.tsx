import { Dialog } from '../components/Dialog';
import { useI18n } from '../i18n/context';
import { itemsById } from '../store/select';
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
      open={Boolean(item)}
      onClose={closeDialog}
      title={now?.kind === 'suggest' ? t.suggestTitle : t.editTitle}
    >
      {item && <WordingForm key={item.id} kind={now.kind} item={item} />}
    </Dialog>
  );
}
