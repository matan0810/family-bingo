import { useState } from 'react';
import { FLAGS, MAX_SYMBOLS, SCENES } from '../../shared/game/symbols';
import { without } from '../../shared/lists';
import { useI18n } from '../i18n/context';

const KINDS = ['scenes', 'flags'] as const;

interface Props {
  chosen: readonly string[];
  onChange: (symbols: string[]) => void;
}

/** Up to three emojis that stand for a trip: scenes, and the flags of the world by name. */
export function SymbolGrid({ chosen, onChange }: Props) {
  const { t, language } = useI18n();
  const [kind, setKind] = useState<(typeof KINDS)[number]>('scenes');
  const [search, setSearch] = useState('');
  const full = chosen.length >= MAX_SYMBOLS;
  const flags = () => {
    const names = new Intl.DisplayNames(language, { type: 'region' });
    const wanted = search.trim().toLocaleLowerCase(language);
    return (
      FLAGS.map(({ region, flag }) => ({ flag, name: names.of(region) ?? region }))
        // Another search never hides what is chosen: it can be taken off.
        .filter(
          ({ flag, name }) =>
            name.toLocaleLowerCase(language).includes(wanted) || chosen.includes(flag),
        )
        .sort((a, b) => a.name.localeCompare(b.name, language))
    );
  };

  const button = (symbol: string, name?: string) => {
    const on = chosen.includes(symbol);
    return (
      <button
        key={symbol}
        type="button"
        data-symbol={symbol}
        className={on ? 'on' : undefined}
        aria-label={name}
        title={name}
        aria-pressed={on}
        disabled={!on && full}
        onClick={() => onChange(on ? without(chosen, symbol) : [...chosen, symbol])}
      >
        {symbol}
      </button>
    );
  };
  return (
    <div className="symbols">
      <p className="muted">{t.symbols.note(MAX_SYMBOLS)}</p>
      <div className="tabs">
        {KINDS.map((one) => (
          <button
            key={one}
            type="button"
            data-kind={one}
            aria-pressed={one === kind}
            onClick={() => setKind(one)}
          >
            {t.symbols.kinds[one]}
          </button>
        ))}
      </div>
      {kind === 'flags' && (
        <input
          className="field"
          type="search"
          id="flagSearch"
          autoComplete="off"
          aria-label={t.symbols.search}
          placeholder={t.symbols.search}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          // In a form: searching is not sending it.
          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
        />
      )}
      <div className="scroll" key={kind}>
        {kind === 'scenes' ? (
          <div className="emojis">{SCENES.flat().map((symbol) => button(symbol))}</div>
        ) : (
          <div className="emojis">{flags().map(({ flag, name }) => button(flag, name))}</div>
        )}
      </div>
    </div>
  );
}
