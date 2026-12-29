import { Dialog } from '../components/Dialog';
import { useI18n } from '../i18n/context';
import { addPrediction } from '../server/actions';
import { emojiOf } from '../store/select';
import { closeDialog, finishDialog, useGame } from '../store/store';
import { GENERAL } from '../../shared/game/config';
import { toast } from '../ui/toast';
import { useDrafts, type Draft } from './drafts';
import { WriteForm } from './WriteForm';

const EMPTY: Draft = { text: '', involved: [] };

/**
 * A new prediction, about one person or a general event. What `member` typed and did not save
 * waits, by whom it is about: a tap outside or a refresh loses nothing.
 */
export function WriteDialog({ member }: { member: string }) {
  const s = useGame();
  const { t } = useI18n();
  const [drafts, setDraft] = useDrafts(member);
  const now = s.dialog?.kind === 'write' && s.game.status === 'entry' ? s.dialog : null;
  const subject = now?.subject ?? null;
  const open = now !== null && (subject === null || s.config.players.includes(subject));
  const key = subject ?? '';
  const keep = (draft: Draft) => setDraft(key, draft);
  const kept = drafts[key] ?? EMPTY;
  // Someone may have left the game since.
  const draft = { ...kept, involved: kept.involved.filter((p) => s.config.players.includes(p)) };

  const save = async () => {
    const about = subject === null ? [] : [subject, ...draft.involved];
    if (!(await addPrediction(about, draft.text.trim()))) return;
    keep(EMPTY);
    finishDialog(now);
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
