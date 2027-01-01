import type { Companion } from '../../shared/view';
import { useI18n } from '../i18n/context';
import { facesOf } from './faces';

interface Props {
  /** The question, where nothing above it asks. */
  title?: string;
  people: readonly Companion[];
  /** Their ids. */
  chosen: readonly string[];
  /** How many there is room for. */
  most: number;
  onChange: (chosen: string[]) => void;
}

/** Whom to invite, friends first and then whoever I played with: a tap each, or all at once. */
export function WithWhom({ title, people, chosen, most, onChange }: Props) {
  const { t } = useI18n();
  const all = people.slice(0, most).map((p) => p.id);
  const full = chosen.length >= all.length;
  const faces = facesOf(people);
  const friends = faces.filter((p) => p.friend);
  const met = faces.filter((p) => !p.friend);
  const grid = (some: typeof faces) => (
    <div className="faces-grid">
      {some.map((p) => {
        const on = chosen.includes(p.id);
        return (
          <button
            key={p.id}
            type="button"
            data-who={p.name}
            aria-pressed={on}
            disabled={!on && chosen.length >= most}
            style={{ '--c': p.color }}
            onClick={() => onChange(on ? chosen.filter((id) => id !== p.id) : [...chosen, p.id])}
          >
            <span className="e" aria-hidden="true">
              {p.emoji}
            </span>
            <bdi>{p.name}</bdi>
          </button>
        );
      })}
    </div>
  );
  return (
    <div className="with" id="withWhom" role="group" aria-label={title ?? t.group.inviteKnown}>
      <div className="head">
        {title === undefined ? (
          <span className="muted">{t.group.withWhomNote}</span>
        ) : (
          <b>{title}</b>
        )}
        <button type="button" data-act="all" onClick={() => onChange(full ? [] : all)}>
          {full ? t.group.pickNone : t.group.pickAll}
        </button>
      </div>
      {title !== undefined && <p className="muted">{t.group.withWhomNote}</p>}
      {friends.length > 0 && <p className="label">{t.friends.title}</p>}
      {friends.length > 0 && grid(friends)}
      {friends.length > 0 && met.length > 0 && <p className="label">{t.friends.met}</p>}
      {met.length > 0 && grid(met)}
    </div>
  );
}
