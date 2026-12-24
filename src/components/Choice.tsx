import { useId } from 'react';

interface Props<T> {
  label: string;
  options: readonly { value: T; label: string; lang?: string }[];
  value: T;
  onChoose: (value: T) => void;
  /** What the browser test finds the options by: data-choice="<name>:<index>". */
  name: string;
}

/** A few options, all in sight; which one is on is plain. */
export function Choice<T>({ label, options, value, onChoose, name }: Props<T>) {
  const id = useId();
  return (
    <>
      <p className="label" id={id}>
        {label}
      </p>
      <div className="chips" role="group" aria-labelledby={id}>
        {options.map((option, k) => (
          <button
            key={option.label}
            type="button"
            className={`ghost pick${option.value === value ? ' on' : ''}`}
            aria-pressed={option.value === value}
            data-choice={`${name}:${k}`}
            lang={option.lang}
            onClick={() => onChoose(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </>
  );
}
