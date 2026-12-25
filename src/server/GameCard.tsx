import type { Status } from '../../shared/game/config';
import type { GroupSummary } from '../../shared/view';
import type { Strings } from '../i18n/strings';
import { useI18n } from '../i18n/context';
import { isUncovered } from '../store/uncovered';
import { facesOf } from './faces';

/** The little grid of a game whose cards are not dealt. */
const EMPTY = Array<boolean>(9).fill(false);
/** More people than this are counted, not shown. */
const FACES = 6;
const PINS: Record<Status, string> = { entry: '🔮', rate: '⭐', play: '🎲', ended: '🏁' };

/** Over, and who won was not uncovered here yet. */
const isWaiting = ({ id, status, first = [], startedAt }: GroupSummary) =>
  status === 'ended' && first.length > 0 && startedAt !== undefined && !isUncovered(id, startedAt);

/** Where a game stands, in a line. */
function standing(group: GroupSummary, t: Strings) {
  const { status, card = [], first = [], wrote = 0 } = group;
  if (status === 'entry') return t.game.wrote(wrote);
  if (status === 'rate') return t.game.rating;
  if (isWaiting(group)) return t.game.waiting;
  const lead = first.length
    ? t.game.first(new Intl.ListFormat(t.locale, { type: 'conjunction' }).format(first))
    : '';
  if (status === 'ended') return lead;
  return [t.game.marked(card.filter(Boolean).length, card.length), lead]
    .filter(Boolean)
    .join(' · ');
}

interface Props {
  group: GroupSummary;
  onEnter: () => void;
  /** Pointed at, or reached by the keyboard. */
  onNear: () => void;
}

/** One of my games, a stop on the way: its phase, how it stands, my card in small, its people. */
export function GameCard({ group, onEnter, onNear }: Props) {
  const { t } = useI18n();
  const { status, title, card } = group;
  const faces = facesOf(group.members);
  const more = faces.length - FACES;
  const cells = card?.length ? card : EMPTY;
  const calls = status === 'play' || isWaiting(group);
  const label = status === 'play' ? t.game.goOn : isWaiting(group) ? t.game.uncover : t.group.enter;
  return (
    <section
      className="game"
      data-status={status}
      data-group={title}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onNear()}
    >
      <span className="pin" aria-hidden="true">
        {PINS[status]}
      </span>
      <div className="sign">
        <div className="about">
          <span className="phase">{t.game.phase[status]}</span>
          <h3>
            <bdi>{title}</bdi>
          </h3>
          <p className="muted">{standing(group, t)}</p>
        </div>
        <div className="dots" style={{ '--n': Math.sqrt(cells.length) }} aria-hidden="true">
          {cells.map((on, k) => (
            <i key={k} className={on ? 'on' : undefined} />
          ))}
        </div>
        <div className="faces" role="img" aria-label={t.group.players(faces.length)}>
          {faces.slice(0, more > 1 ? FACES : undefined).map((p) => (
            <span key={p.name} className="av" style={{ '--c': p.color }}>
              {p.emoji}
            </span>
          ))}
          {more > 1 && <b dir="ltr">+{more}</b>}
        </div>
        <button
          type="button"
          className={calls ? undefined : 'ghost'}
          aria-label={`${label}: ${title}`}
          onFocus={onNear}
          onClick={onEnter}
        >
          {label}
        </button>
      </div>
    </section>
  );
}
