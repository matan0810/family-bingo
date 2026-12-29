import { useState } from 'react';
import type { FoundPerson } from '../../../shared/admin';
import { MAX_LENGTH } from '../../../shared/game/config';
import { useSending } from '../../hooks/sending';
import { Field } from '../../components/Field';
import { useI18n } from '../../i18n/context';
import { deletePerson, findPeople } from './actions';

/** Finding one person by the two names, and deleting them for good, for a request that came by email. */
export function FindPerson({ onDeleted }: { onDeleted: () => void }) {
  const { t } = useI18n();
  const [title, setTitle] = useState('');
  const [name, setName] = useState('');
  const { busy, submit } = useSending();
  /** Whom was asked for, with who was found: the fields may have changed since. */
  const [found, setFound] = useState<{ name: string; people: FoundPerson[] } | null>(null);
  const day = new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium' });

  const look = async () => {
    const people = await findPeople(title.trim(), name.trim());
    setFound(people ? { name: name.trim(), people } : null);
  };
  const remove = async (id: string, whom: string) => {
    if (!(await deletePerson(id, whom))) return;
    onDeleted();
    setFound((now) => now && { ...now, people: now.people.filter((p) => p.id !== id) });
  };
  return (
    <>
      <p className="muted">{t.admin.note}</p>
      <form onSubmit={submit(look)}>
        <Field
          id="adminTitle"
          label={t.group.title}
          required
          maxLength={MAX_LENGTH.title}
          value={title}
          onChange={setTitle}
        />
        <Field
          id="adminName"
          label={t.admin.name}
          required
          maxLength={MAX_LENGTH.name}
          value={name}
          onChange={setName}
        />
        <div className="row">
          <button type="submit" className="wide" disabled={busy || !title.trim() || !name.trim()}>
            {t.admin.find}
          </button>
        </div>
      </form>
      <div role="status">
        {found?.people.length === 0 && <p className="muted">{t.admin.none}</p>}
      </div>
      {found && found.people.length > 0 && (
        <ul className="log" id="found">
          {found.people.map((p) => (
            <li key={p.id}>
              <span>
                <b dir="auto">{found.name}</b>
                <br />
                {t.admin.game(day.format(p.openedAt), t.group.players(p.players))}
              </span>
              {p.owner ? (
                <small>{t.admin.owner}</small>
              ) : (
                <button
                  type="button"
                  className="bad"
                  data-delete={p.id}
                  onClick={() => void remove(p.id, found.name)}
                >
                  {t.admin.delete}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
