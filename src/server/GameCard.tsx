import type { GroupSummary } from '../../shared/view';
import type { Strings } from '../i18n/strings';
import { useI18n } from '../i18n/context';
import { enter } from './account';
import { facesOf } from './faces';

/** The little grid of a game whose cards are not dealt. */
const EMPTY = Array<boolean>(9).fill(false);
/** More people than this are counted, not shown. */
const FACES = 6;

/** Where a game stands, in a line. */
function standing({ status, card = [], first = [], wrote = 0 }: GroupSummary, t: Strings) {
  if (status === 'entry') return t.game.wrote(wrote);
  if (status === 'rate') return t.game.rating;
  const lead = first.length
    ? t.game.first(new Intl.ListFormat(t.locale, { type: 'conjunction' }).format(first))
    : '';
  if (status === 'ended') return lead;
  return [t.game.marked(card.filter(Boolean).length, card.length), lead]
    .filter(Boolean)
    .join(' · ');
}

/** One of my games: its phase, how it stands, my card in small, and who is in it. */
export function GameCard({ group }: { group: GroupSummary }) {
  const { t } = useI18n();
  const { status, title, card } = group;
  const faces = facesOf(group.members);
  const more = faces.length - FACES;
  const cells = card?.length ? card : EMPTY;
  const live = status === 'play';
  return (
    <section className="game" data-status={status} data-group={title}>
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
        className={live ? undefined : 'ghost'}
        aria-label={`${live ? t.game.goOn : t.group.enter}: ${title}`}
        onClick={() => enter(group.id)}
      >
        {live ? t.game.goOn : t.group.enter}
      </button>
    </section>
  );
}
