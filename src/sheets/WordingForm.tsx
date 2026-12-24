import { useState } from 'react';
import { MAX_LENGTH } from '../../shared/game/config';
import type { Item } from '../../shared/game/types';
import { useI18n } from '../i18n/context';
import { saveWording } from '../store/predictions';
import { textOf, whoEmoji, whoName } from '../store/select';
import { useGame } from '../store/store';

export function WordingForm({ kind, item }: { kind: 'edit' | 'suggest'; item: Item }) {
  const s = useGame();
  const { t } = useI18n();
  // Until something is typed, the text itself: it may still be on its way.
  const [typed, setTyped] = useState<string | null>(null);
  const text = typed ?? textOf(s, item) ?? '';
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
        onChange={(e) => setTyped(e.target.value)}
      />
      <div className="row save">
        <button type="button" id="editSave" onClick={() => void saveWording(kind, item, text)}>
          {t.save}
        </button>
      </div>
    </>
  );
}
