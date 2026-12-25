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
/** A line with a choice at its end, in the device's own list. */
export function PickLine<T extends string>(props: PickProps<T>) {
  const { name, value, options, onChoose, ...start } = props;
  return (
    <label className="ln">
      <Start {...start} />
      <select
        data-pick={name}
        value={value}
        onChange={(e) => {
          const chosen = options.find((option) => option.value === e.target.value);
          if (chosen) onChoose(chosen.value);
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} lang={option.lang}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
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
  ...start
}: Props & { to: Path; value?: string | number | undefined }) {
  return (
    <button type="button" className="ln leads" data-go={to} onClick={() => open(to)}>
      <Start {...start} />
      {value !== undefined && <em>{value}</em>}
    </button>
  );
}
