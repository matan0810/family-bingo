import { useState } from 'react';
import { MAX_LENGTH } from '../../shared/game/config';
import { without } from '../../shared/game/logic';
import { PlayerChip } from '../components/PlayerChip';
import { useI18n } from '../i18n/context';
import { useGame } from '../store/store';

export interface Draft {
  text: string;
  involved: readonly string[];
}
interface Props {
  subject: string | null;
  draft: Draft;
  onChange: (draft: Draft) => void;
  onSave: () => Promise<void>;
}

/** The words, and behind one more tap whoever else they are about. */
export function WriteForm({ subject, draft, onChange, onSave }: Props) {
  const { config, me } = useGame();
  const { t } = useI18n();
  const { text, involved } = draft;
  const [more, setMore] = useState(involved.length > 0);
  const [busy, setBusy] = useState(false);
  const others = config.players.filter((p) => p !== me && p !== subject);
  const save = async () => {
    setBusy(true);
    await onSave();
    setBusy(false);
  };
  return (
    <form
      id="add"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <textarea
        id="text"
        className="words"
        autoFocus
        // The example is in the site's language, which `auto` does not look at.
        dir={text ? 'auto' : undefined}
        maxLength={MAX_LENGTH.text}
        aria-label={t.prediction}
        placeholder={t.predictionExample}
        value={text}
        onChange={(e) => onChange({ ...draft, text: e.target.value })}
      />
      {more && (
        <div className="with">
          <p className="muted">{t.involved}</p>
          <div className="chips">
            {others.map((p) => (
              <PlayerChip
                key={p}
                name="with"
                player={p}
                checked={involved.includes(p)}
                onChange={(on) =>
                  onChange({ text, involved: on ? [...involved, p] : without(involved, p) })
                }
              />
            ))}
          </div>
        </div>
      )}
      <div className="row save">
        <button type="submit" disabled={busy || !text.trim()}>
          {t.save}
        </button>
      </div>
      {!more && subject !== null && others.length > 0 && (
        <button type="button" className="quiet" data-act="more" onClick={() => setMore(true)}>
          {t.involvedMore}
        </button>
      )}
    </form>
  );
}
