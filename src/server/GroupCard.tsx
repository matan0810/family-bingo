import type { GroupSummary } from '../../shared/view';
import { useI18n } from '../i18n/context';
import { enter } from './account';
import { facesOf } from './faces';

export function GroupCard({ group, first }: { group: GroupSummary; first: boolean }) {
  const { t } = useI18n();
  return (
    <section className={first ? 'big first' : 'big'} data-group={group.title}>
      <div className="fam" aria-hidden="true">
        {facesOf(group.members).map((p, k) => (
          <span key={p.name} style={{ '--k': k }}>
            {p.emoji}
          </span>
        ))}
      </div>
      <h3 dir="auto">{group.title}</h3>
      <p className="muted">
        {t.phase[group.status]} · {t.group.players(group.members.length)}
      </p>
      <button
        type="button"
        className={first ? undefined : 'ghost'}
        aria-label={t.group.enterTo(group.title)}
        onClick={() => enter(group.id)}
      >
        {t.group.enter}
      </button>
    </section>
  );
}
