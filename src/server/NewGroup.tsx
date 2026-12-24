import { useState } from 'react';
import { MAX_LENGTH } from '../../shared/game/config';
import { useI18n } from '../i18n/context';
import { open, replace } from '../router/route';
import { createGroup } from './account';
import { useAccount } from './session';

/** A group of my own. From here straight to its settings, where the invite is. */
export function NewGroup() {
  const { t } = useI18n();
  const known = useAccount()?.name ?? '';
  const [title, setTitle] = useState('');
  const [name, setName] = useState(known.slice(0, MAX_LENGTH.name));
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    if (await createGroup(title.trim(), name.trim())) {
      replace('');
      open('settings/game');
    } else setBusy(false);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void create();
      }}
    >
      <h2>{t.group.create}</h2>
      <div className="panel">
        <label className="label" htmlFor="groupTitle">
          {t.group.title}
        </label>
        <input
          className="field"
          id="groupTitle"
          required
          dir="auto"
          autoComplete="off"
          maxLength={MAX_LENGTH.title}
          placeholder={t.titleExample}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <label className="label" htmlFor="groupName">
          {t.group.myName}
        </label>
        <input
          className="field"
          id="groupName"
          required
          dir="auto"
          autoComplete="off"
          maxLength={MAX_LENGTH.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="row">
          <button type="submit" className="wide" disabled={busy || !title.trim() || !name.trim()}>
            {t.group.createIt}
          </button>
          <button type="button" className="ghost" onClick={() => replace('groups')}>
            {t.group.back}
          </button>
        </div>
      </div>
    </form>
  );
}
