import { useState } from 'react';
import { MAX_LENGTH } from '../../shared/game/config';
import { SymbolGrid } from '../components/SymbolGrid';
import { useI18n } from '../i18n/context';
import { backFromHere } from '../router/route';
import { toast } from '../ui/toast';
import { useView } from './group';
import { setSymbols, setTitle } from './manage';

/** The game's name and its symbols, saved together by one button. */
export function NamePage() {
  const { t } = useI18n();
  const view = useView();
  const [title, setTyped] = useState(view?.title ?? '');
  const [symbols, setChosen] = useState<readonly string[]>(view?.symbols ?? []);
  const [busy, setBusy] = useState(false);
  if (!view) return null;
  const next = title.trim();
  const renamed = next !== view.title;
  const redrawn = symbols.join(' ') !== view.symbols.join(' ');
  const save = async () => {
    const done = backFromHere('settings');
    setBusy(true);
    const kept = (!renamed || (await setTitle(next))) && (!redrawn || (await setSymbols(symbols)));
    setBusy(false);
    if (!kept) return;
    toast(t.saved);
    done();
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label className="label" htmlFor="grpTitle">
        {t.group.title}
      </label>
      <input
        className="field"
        id="grpTitle"
        required
        dir="auto"
        autoComplete="off"
        maxLength={MAX_LENGTH.title}
        value={title}
        onChange={(e) => setTyped(e.target.value)}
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
