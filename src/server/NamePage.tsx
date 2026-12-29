import { useState } from 'react';
import { MAX_LENGTH } from '../../shared/game/config';
import { SymbolGrid } from '../components/SymbolGrid';
import { useSending } from '../hooks/sending';
import { Field } from '../components/Field';
import { useI18n } from '../i18n/context';
import { keepAndLeave } from '../ui/keep';
import { useView } from './group';
import { setSymbols, setTitle } from './manage';

/** The game's name and its symbols, saved together by one button. */
export function NamePage() {
  const { t } = useI18n();
  const view = useView();
  const [title, setTyped] = useState(view?.title ?? '');
  const [symbols, setChosen] = useState<readonly string[]>(view?.symbols ?? []);
  const { busy, submit } = useSending();
  if (!view) return null;
  const next = title.trim();
  const renamed = next !== view.title;
  const redrawn = symbols.join(' ') !== view.symbols.join(' ');
  const save = () =>
    keepAndLeave(
      'settings',
      async () => (!renamed || (await setTitle(next))) && (!redrawn || (await setSymbols(symbols))),
    );
  return (
    <form onSubmit={submit(save)}>
      <Field
        id="grpTitle"
        label={t.group.title}
        required
        maxLength={MAX_LENGTH.title}
        value={title}
        onChange={setTyped}
      />
      <p className="label">{t.symbols.label}</p>
      <SymbolGrid chosen={symbols} onChange={setChosen} />
      <div className="row save">
        <button type="submit" disabled={busy || !next || !(renamed || redrawn)}>
          {t.save}
        </button>
      </div>
    </form>
  );
}
