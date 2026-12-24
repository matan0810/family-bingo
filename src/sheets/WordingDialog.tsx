import { useState } from 'react';
import { Dialog } from '../components/Dialog';
import { MAX_LENGTH } from '../config';
import type { Item } from '../game/types';
import { useI18n } from '../i18n/context';
import { saveWording } from '../store/predictions';
import { itemsById, textOf, whoEmoji, whoName } from '../store/select';
import { closeDialog, useGame } from '../store/store';

function WordingForm({ kind, item }: { kind: 'edit' | 'suggest'; item: Item }) {
  const s = useGame();
  const { t } = useI18n();
  const [text, setText] = useState(textOf(s, item) ?? '');
  return (
    <>
      <p className="muted" id="editSub">
        {t.about(`${whoEmoji(s, item)} ${whoName(item, t)}`)}
        {kind === 'suggest' && `. ${t.suggestTo(item.author)}`}
      </p>
      <textarea
        id="editText"
        dir="auto"
        maxLength={MAX_LENGTH.text}
        aria-label={t.prediction}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="row save">
        <button type="button" id="editSave" onClick={() => void saveWording(kind, item, text)}>
          {t.save}
        </button>
      </div>
    </>
  );
}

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
