import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/context';
import { useQuestion, type Question } from '../ui/ask';
import { Dialog } from './Dialog';

/** The site's one question: what will happen, going ahead, and not. */
export function AskDialog() {
  const question = useQuestion();
  const [title = '', ...notes] = question?.text.split('\n').filter(Boolean) ?? [];
  return (
    <Dialog
      id="askDlg"
      open={question !== null}
      onClose={() => question?.answer(false)}
      title={title}
      plain
    >
      {question && <Answer {...question} notes={notes} />}
    </Dialog>
  );
}

function Answer(props: Question & { notes: string[]; answer: (yes: boolean) => void }) {
  const { notes, yes, danger, word, copy, answer } = props;
  const { t } = useI18n();
  const [typed, setTyped] = useState('');
  const no = useRef<HTMLButtonElement>(null);
  // The safe answer is the one at hand.
  useEffect(() => no.current?.focus(), []);
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  return (
    <form
      className="asked"
      onSubmit={(e) => {
        e.preventDefault();
        answer(true);
      }}
    >
      {notes.map((note) => (
        <p key={note}>{note}</p>
      ))}
      {copy !== undefined && (
        <input
          className="field"
          readOnly
          dir="ltr"
          aria-label={t.group.copyByHand}
          value={copy}
          onFocus={(e) => e.target.select()}
        />
      )}
      {word !== undefined && (
        <label>
          {t.typeToConfirm} <b dir="auto">{word}</b>
          <input
            className="field"
            dir="auto"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </label>
      )}
      {yes !== undefined && (
        <button
          type="submit"
          className={danger ? 'wide bad' : 'wide'}
          data-ask="yes"
          disabled={word !== undefined && !same(typed, word)}
        >
          {yes}
        </button>
      )}
      <button
        type="button"
        className="ghost wide"
        data-ask="no"
        ref={no}
        onClick={() => answer(false)}
      >
        {yes === undefined ? t.gotIt : t.cancel}
      </button>
    </form>
  );
}
