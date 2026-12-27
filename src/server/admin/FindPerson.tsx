import { useState } from 'react';
import type { FoundPerson } from '../../shared/admin';
import { MAX_LENGTH } from '../../shared/game/config';
import { useI18n } from '../i18n/context';
import type { Me } from './read';
import { deletePerson, findPeople } from './siteAdmin';

/** For the site's admin: finding one person by the two names, and deleting them for good. */
export function AdminPage({ me }: { me: Me | null }) {
  const { t } = useI18n();
  if (!me) return <p className="muted">{t.loading}</p>;
  if (!me.admin)
    return (
      <>
        <p className="muted">{t.admin.notYou}</p>
        <label className="label" htmlFor="accountCode">
          {t.admin.code}
        </label>
        <input
          className="field"
          id="accountCode"
          readOnly
          dir="ltr"
          value={me.code}
          onFocus={(e) => e.target.select()}
        />
      </>
    );
  return <FindPerson />;
}

function FindPerson() {
  const { t } = useI18n();
  const [title, setTitle] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  /** Whom was asked for, with who was found: the fields may have changed since. */
  const [found, setFound] = useState<{ name: string; people: FoundPerson[] } | null>(null);
  const day = new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium' });

  const look = async () => {
    setBusy(true);
    const people = await findPeople(title.trim(), name.trim());
    setBusy(false);
    setFound(people ? { name: name.trim(), people } : null);
  };
  const remove = async (id: string, whom: string) => {
    if (!(await deletePerson(id, whom))) return;
    setFound((now) => now && { ...now, people: now.people.filter((p) => p.id !== id) });
  };
  return (
    <>
      <p className="muted">{t.admin.note}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void look();
        }}
      >
        <label className="label" htmlFor="adminTitle">
          {t.group.title}
        </label>
        <input
          className="field"
          id="adminTitle"
          required
          dir="auto"
          autoComplete="off"
          maxLength={MAX_LENGTH.title}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <label className="label" htmlFor="adminName">
          {t.admin.name}
        </label>
        <input
          className="field"
          id="adminName"
          required
          dir="auto"
          autoComplete="off"
          maxLength={MAX_LENGTH.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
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
