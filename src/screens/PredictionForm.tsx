import { useState } from 'react';
import { Avatar, GeneralAvatar } from '../components/Avatar';
import { GENERAL, MAX_LENGTH } from '../config';
import { without } from '../game/logic';
import { useI18n } from '../i18n/context';
import { addPrediction } from '../store/predictions';
import { colorOf } from '../store/select';
import { useGame } from '../store/store';
import { toast } from '../ui/toast';

function PlayerChip(props: {
  name: string;
  player: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const s = useGame();
  return (
    <label className="chip" style={{ '--c': colorOf(s, props.player) }}>
      <input
        type="checkbox"
        name={props.name}
        value={props.player}
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
      />
      <Avatar player={props.player} />
      {props.player}
    </label>
  );
}

/** One subject or a general event, whoever else is involved, and the text. */
export function PredictionForm({ me }: { me: string }) {
  const s = useGame();
  const { t } = useI18n();
  const [subject, setSubject] = useState<string | null>(null);
  const [general, setGeneral] = useState(false);
  const [involved, setInvolved] = useState<string[]>([]);
  const [text, setText] = useState('');
  const others = without(s.config.players, me);

  // One of them, or none: a tap on the chosen one clears it, on another moves the choice.
  const choose = (next: string | null, isGeneral = false) => {
    setSubject(next);
    setGeneral(isGeneral);
    setInvolved(next === null ? [] : without(involved, next));
  };
  const submit = async () => {
    const typed = text.trim();
    if (!typed) return;
    if (subject === null && !general) return toast(t.chooseWhom);
    setText('');
    // A failure gives the text back, unless another is being typed already.
    if (!(await addPrediction(subject === null ? [] : [subject, ...involved], typed)))
      setText((now) => now || typed);
  };

  return (
    <form
      id="add"
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="muted">{t.aboutWhom}</div>
      <div className="chips">
        {others.map((p) => (
          <PlayerChip
            key={p}
            name="about"
            player={p}
            checked={p === subject}
            onChange={(on) => choose(on ? p : null)}
          />
        ))}
        <label className="chip" style={{ '--c': GENERAL.color }}>
          <input
            type="checkbox"
            name="general"
            checked={general}
            onChange={(e) => choose(null, e.target.checked)}
          />
          <GeneralAvatar />
          {t.general}
        </label>
      </div>
      {subject !== null && (
        <div className="with">
          <div className="muted">{t.involved}</div>
          <div className="chips">
            {without(others, subject).map((p) => (
              <PlayerChip
                key={p}
                name="with"
                player={p}
                checked={involved.includes(p)}
                onChange={(on) => setInvolved(on ? [...involved, p] : without(involved, p))}
              />
            ))}
          </div>
        </div>
      )}
      <textarea
        id="text"
        required
        dir="auto"
        maxLength={MAX_LENGTH.text}
        aria-label={t.prediction}
        placeholder={t.predictionExample}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="row">
        <button type="submit">{t.addPrediction}</button>
      </div>
    </form>
  );
}
