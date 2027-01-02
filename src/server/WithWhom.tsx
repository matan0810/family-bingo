import type { Companion } from '../../shared/view';
import { Tile } from '../components/Tile';
import { useI18n } from '../i18n/context';

interface Props {
  /** The question, where nothing above it asks. */
  title?: string;
  /** Friends first, and then whoever I played with. */
  people: readonly Companion[];
  /** Their ids. */
  chosen: readonly string[];
  /** How many there is room for. */
  most: number;
  onChange: (chosen: string[]) => void;
}

/** Whom to invite: a tap each, or all at once. */
export function WithWhom({ title, people, chosen, most, onChange }: Props) {
  const { t } = useI18n();
  const all = people.slice(0, most).map((p) => p.id);
  const full = chosen.length >= all.length;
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
      <div className="tiles">
        {people.map((p) => {
          const on = chosen.includes(p.id);
          return (
            <Tile
              key={p.id}
              person={p}
              data-who={p.name}
              aria-pressed={on}
              disabled={!on && chosen.length >= most}
              onClick={() => onChange(on ? chosen.filter((id) => id !== p.id) : [...chosen, p.id])}
            />
          );
        })}
      </div>
    </div>
  );
}
