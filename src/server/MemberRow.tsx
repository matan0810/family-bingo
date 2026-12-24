import type { MemberView } from '../../shared/view';
import { Avatar } from '../components/Avatar';
import { useI18n } from '../i18n/context';
import { offer, removeMember, setAdmin } from './manage';

interface Props {
  member: MemberView;
  /** Whether I may change who is in and what they may do. */
  manages: boolean;
  writing: boolean;
}

/** One of the group, and behind ⋯ what may be done about them. */
export function MemberRow({ member: m, manages, writing }: Props) {
  const { t } = useI18n();
  const row = (
    <>
      <Avatar player={m.name} />
      <span className="name" dir="auto">
        {m.name}
      </span>
      <small>
        {m.waiting ? t.group.waiting : m.role === 'member' ? '' : t.group.roles[m.role]}
      </small>
    </>
  );
  // A role is a person's: a name still waiting has none to give it to.
  const acts = manages && m.role !== 'owner' && (writing || !m.waiting);
  if (!acts) return <li>{row}</li>;
  return (
    <li>
      <details data-member={m.name}>
        <summary>
          {row}
          <span className="dots" aria-hidden="true">
            ⋯
          </span>
        </summary>
        <div className="row">
          {!m.waiting && (
            <>
              <button
                type="button"
                className="ghost small"
                data-do="role"
                onClick={() => void setAdmin(m, m.role !== 'admin')}
              >
                {m.role === 'admin' ? t.group.notAdmin : t.group.makeAdmin}
              </button>
              <button
                type="button"
                className="ghost small"
                data-do="offer"
                onClick={() => offer(m)}
              >
                {t.group.offer}
              </button>
            </>
          )}
          {writing && (
            <button
              type="button"
              className="ghost small warn"
              data-do="remove"
              onClick={() => removeMember(m)}
            >
              {t.removePlayer}
            </button>
          )}
        </div>
      </details>
    </li>
  );
}
