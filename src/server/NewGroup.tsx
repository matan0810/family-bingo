import { useState } from 'react';
import { MAX_LENGTH } from '../../shared/game/config';
import { MiniCard } from '../components/MiniCard';
import { SymbolPicker } from '../components/SymbolPicker';
import { useSending } from '../hooks/sending';
import { Field } from '../components/Field';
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
  const { busy, submit } = useSending();
  const create = async () => {
    if (!(await createGroup(title.trim(), name.trim(), symbols))) return;
    replace('');
    open('game');
    open('settings/people');
  };
  return (
    <form className="welcome opening" onSubmit={submit(create)}>
      <MiniCard />
      <h1 className="wtitle">{t.group.create}</h1>
      <p className="wsub">{t.group.createNote}</p>
      <div className="panel">
        <Field
          id="groupTitle"
          label={t.group.title}
          required
          maxLength={MAX_LENGTH.title}
          placeholder={t.titleExample}
          value={title}
          onChange={setTitle}
        />
        <SymbolPicker chosen={symbols} onChange={setSymbols} />
        <Field
          id="groupName"
          label={t.group.myName}
          required
          maxLength={MAX_LENGTH.name}
          value={name}
          onChange={setName}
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
