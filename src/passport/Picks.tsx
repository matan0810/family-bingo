import type { ReactNode } from 'react';

interface Props<T extends string> {
  /** Names the row in the page, for its tests and styles. */
  name: string;
  label: string;
  options: readonly T[];
  value: T;
  names: Readonly<Record<T, string>>;
  /** What is written on every option, if anything is: said before its name. */
  written?: string;
  draw: (option: T) => ReactNode;
  onPick: (option: T) => void;
}
/** One thing to choose of a look: every option drawn, in a row. */
export function Picks<T extends string>(props: Props<T>) {
  const { name, label, options, value, names, written, draw, onPick } = props;
  return (
    <div className="picks" role="group" aria-label={label} data-picks={name}>
      <p className="label" aria-hidden="true">
        {label}
      </p>
      <div>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            data-value={option}
            aria-label={written ? `${written}, ${names[option]}` : names[option]}
            aria-pressed={option === value}
            onClick={() => onPick(option)}
          >
            {draw(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Under every row: chance, and keeping what is chosen. */
export function PickActions({
  surprise,
  save,
  disabled,
  words,
}: {
  surprise: () => void;
  save: () => void;
  disabled: boolean;
  words: { surprise: string; save: string };
}) {
  return (
    <div className="row save">
      <button type="button" className="ghost" data-act="surprise" onClick={surprise}>
        🎲 {words.surprise}
      </button>
      <button type="button" data-act="keep" disabled={disabled} onClick={save}>
        {words.save}
      </button>
    </div>
  );
}
