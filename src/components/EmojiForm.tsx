import { useState } from 'react';
import { COLORS } from '../../shared/game/config';
import { useSending } from '../hooks/sending';
import { useI18n } from '../i18n/context';
import { toast } from '../ui/toast';
import { EmojiGrid } from './EmojiGrid';

interface Props {
  mine: string | null;
  /** Those someone else has. */
  taken?: ReadonlySet<string>;
  /** Whether it may be none: the chosen one, tapped again. */
  optional?: boolean;
  /** Whether it was kept. */
  onSave: (emoji: string | null) => boolean | Promise<boolean>;
}

/** Choosing an emoji: it shows in large, and nothing changes before the save button. */
export function EmojiForm({ mine, taken, optional, onSave }: Props) {
  const { t } = useI18n();
  const [picked, setPicked] = useState(mine);
  const { busy, submit } = useSending();
  const save = async () => {
    if (await onSave(picked)) toast(t.saved);
  };
  return (
    <form onSubmit={submit(save)}>
      <div
        className="myface"
        style={{ '--c': COLORS.get(picked ?? '') ?? 'var(--line)' }}
        aria-hidden="true"
      >
        {picked ?? '?'}
      </div>
      <EmojiGrid
        mine={picked}
        {...(taken && { taken })}
        onChoose={(next) => setPicked(optional && next === picked ? null : next)}
      />
      <div className="row save">
        <button type="submit" disabled={busy || picked === mine}>
          {t.save}
        </button>
      </div>
    </form>
  );
}
