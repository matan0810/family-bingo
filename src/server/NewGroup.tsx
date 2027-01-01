import { useState } from 'react';
import { MAX_LENGTH, MAX_PLAYERS } from '../../shared/game/config';
import { MiniCard } from '../components/MiniCard';
import { SymbolPicker } from '../components/SymbolPicker';
import { useAnswer } from '../hooks/answer';
import { useSending } from '../hooks/sending';
import { Field } from '../components/Field';
import { useI18n } from '../i18n/context';
import { open, replace } from '../router/route';
import { createGroup, fetchCompanions } from './account';
import { useFriends } from './friends/known';
import { useAccount } from './session';
import { WithWhom } from './WithWhom';

/** A game of my own. From here straight to its people, where the invite is. */
export function NewGroup() {
  const { t } = useI18n();
  const account = useAccount()?.name ?? '';
  const known = useFriends()?.card?.name ?? account;
  const [title, setTitle] = useState('');
  const [name, setName] = useState(known.slice(0, MAX_LENGTH.name));
  const [symbols, setSymbols] = useState<string[]>([]);
  // With nobody to offer, or no answer, there is still the link.
  const { body: people } = useAnswer(() => fetchCompanions());
  const [invited, setInvited] = useState<string[]>([]);
  const { busy, submit } = useSending();
  const create = async () => {
    if (!(await createGroup(title.trim(), name.trim(), symbols, invited))) return;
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
        {people && people.length > 0 && (
          <WithWhom
            title={t.group.withWhom}
            people={people}
            chosen={invited}
            most={MAX_PLAYERS - 1}
            onChange={setInvited}
          />
        )}
        <div className="row">
          <button type="submit" className="wide" disabled={busy || !title.trim() || !name.trim()}>
            {t.group.createIt}
          </button>
        </div>
      </div>
    </form>
  );
}
