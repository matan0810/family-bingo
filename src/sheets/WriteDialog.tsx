import { useState } from 'react';
import { Dialog } from '../components/Dialog';
import { useI18n } from '../i18n/context';
import { addPrediction } from '../server/actions';
import { emojiOf } from '../store/select';
import { closeDialog, useGame } from '../store/store';
import { GENERAL } from '../../shared/game/config';
import { toast } from '../ui/toast';
import { WriteForm, type Draft } from './WriteForm';

const EMPTY: Draft = { text: '', involved: [] };

/** A new prediction, about one person or a general event. */
export function WriteDialog() {
  const s = useGame();
  const { t } = useI18n();
  /** What was typed and not saved, by whom it is about: a tap outside loses nothing. */
  const [drafts, setDrafts] = useState<Readonly<Record<string, Draft>>>({});
  const now = s.dialog?.kind === 'write' && s.game.status === 'entry' ? s.dialog : null;
  const subject = now?.subject ?? null;
  const open = now !== null && (subject === null || s.config.players.includes(subject));
  const key = subject ?? '';
  const keep = (draft: Draft) => setDrafts((all) => ({ ...all, [key]: draft }));
  const draft = drafts[key] ?? EMPTY;

  const save = async () => {
    const about = subject === null ? [] : [subject, ...draft.involved];
    if (!(await addPrediction(about, draft.text.trim()))) return;
    keep(EMPTY);
    closeDialog();
    toast(t.saved);
  };
  return (
    <Dialog
      id="writeDlg"
      className="sheet"
      open={open}
      onClose={closeDialog}
      title={
        <>
          {subject === null ? GENERAL.emoji : emojiOf(s, subject)}{' '}
          {subject === null ? t.predictGeneral : t.predictOn(subject)}
        </>
      }
    >
      <WriteForm key={key} subject={subject} draft={draft} onChange={keep} onSave={save} />
    </Dialog>
  );
}
