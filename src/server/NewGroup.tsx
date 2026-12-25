import { useState } from 'react';
import { MAX_LENGTH } from '../../shared/game/config';
import { MiniCard } from '../components/MiniCard';
import { SymbolPicker } from '../components/SymbolPicker';
import { useI18n } from '../i18n/context';
import { open, replace } from '../router/route';
import { createGroup } from './account';
import { useAccount } from './session';

/** A game of my own. From here straight to its people, where the invite is. */
export function NewGroup() {
  const { t } = useI18n();
  const known = useAccount()?.name ?? '';
  const [title, setTitle] = useState('');
  const [name, setName] = useState(known.slice(0, MAX_LENGTH.name));
  const [symbols, setSymbols] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    if (await createGroup(title.trim(), name.trim(), symbols)) {
      replace('');
      open('game');
      open('settings/people');
    } else setBusy(false);
  };
  return (
    <form
      className="welcome opening"
      onSubmit={(e) => {
        e.preventDefault();
        void create();
      }}
    >
      <MiniCard />
      <h1 className="wtitle">{t.group.create}</h1>
      <p className="wsub">{t.group.createNote}</p>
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
        <SymbolPicker chosen={symbols} onChange={setSymbols} />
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
        </div>
      </div>
    </form>
  );
}
