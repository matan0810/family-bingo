import { useState } from 'react';
import { MAX_LENGTH } from '../../shared/game/config';
import type { Item } from '../../shared/game/types';
import { useI18n } from '../i18n/context';
import { deletePrediction, saveWording } from '../store/predictions';
import { textOf } from '../store/select';
import { useGame } from '../store/store';

/** Another text for a prediction; its author may delete it too, while writing. */
export function WordingForm({ kind, item }: { kind: 'edit' | 'suggest'; item: Item }) {
  const { game } = useGame();
  const { t } = useI18n();
  // Until something is typed, the text itself: it may still be on its way.
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const was = textOf(item) ?? '';
  const text = typed ?? was;
  const next = text.trim();
  const save = async () => {
    setBusy(true);
    await saveWording(kind, item, next);
    setBusy(false);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {kind === 'suggest' && (
        <p className="muted" id="editSub">
          {t.suggestTo(item.author)}
        </p>
      )}
      <textarea
        id="editText"
        className="words"
        dir="auto"
        maxLength={MAX_LENGTH.text}
        aria-label={t.prediction}
        value={text}
        onChange={(e) => setTyped(e.target.value)}
      />
      <div className="row save">
        <button type="submit" id="editSave" disabled={busy || !next || next === was}>
          {t.save}
        </button>
      </div>
      {kind === 'edit' && game.status === 'entry' && (
        <button
          type="button"
          className="quiet"
          data-del={item.id}
          onClick={() => void deletePrediction(item.id)}
        >
          {t.removePrediction}
        </button>
      )}
    </form>
  );
}
