import type { ReactNode } from 'react';
import { open, type Path } from '../router/route';

interface Props {
  icon: string;
  /** Behind the icon. */
  color: string;
  label: string;
  /** Under it, smaller. */
  note?: string;
}
/** The start of a line of the account: what it is. */
function Start({ icon, color, label, note }: Props) {
  return (
    <>
      <i style={{ '--c': color }} aria-hidden="true">
        {icon}
      </i>
      <span>
        {label}
        {note && <small>{note}</small>}
      </span>
    </>
  );
}

/** A line that does something. */
export function ActLine({ name, run, ...start }: Props & { name: string; run: () => void }) {
  return (
    <button type="button" className="ln" data-set={name} onClick={run}>
      <Start {...start} />
    </button>
  );
}

interface PickProps<T extends string> extends Props {
  name: string;
  value: T;
  options: readonly { value: T; label: string; lang?: string }[];
  onChoose: (value: T) => void;
}
/** A line with a choice at its end: the few options, all in sight. */
export function PickLine<T extends string>(props: PickProps<T>) {
  const { name, value, options, onChoose, ...start } = props;
  return (
    <div className="ln" role="group" aria-label={start.label} data-pick={name}>
      <Start {...start} />
      <div className="tabs">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            data-value={option.value}
            lang={option.lang}
            aria-pressed={option.value === value}
            onClick={() => onChoose(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A line with a small button at its end, which does it. */
export function ButtonLine({
  name,
  act,
  run,
  ...start
}: Props & { name: string; act: string; run: () => void }) {
  return (
    <div className="ln">
      <Start {...start} />
      <button type="button" className="ghost small" data-set={name} onClick={run}>
        {act}
      </button>
    </div>
  );
}

/** A line that opens to what is under it. */
export function OpenLine({
  id,
  value,
  children,
  ...start
}: Props & { id: string; value: string; children: ReactNode }) {
  return (
    <details id={id}>
      <summary className="ln">
        <Start {...start} />
        <em>{value}</em>
      </summary>
      {children}
    </details>
  );
}

/** A line that leads to a page of its own, with how things stand there. */
export function GoLine({
  to,
  value,
  run = () => open(to),
  ...start
}: Props & {
  to: Path;
  value?: string | number | undefined;
  /** In place of just going there. */
  run?: () => void;
}) {
  return (
    <button type="button" className="ln leads" data-go={to} onClick={run}>
      <Start {...start} />
      {value !== undefined && <em>{value}</em>}
    </button>
  );
}
