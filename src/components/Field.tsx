import type { ComponentProps } from 'react';

interface Props extends Omit<ComponentProps<'input'>, 'onChange' | 'className'> {
  id: string;
  label: string;
  /** With its label only read aloud, and written inside while it is empty. */
  bare?: boolean;
  value: string;
  onChange: (value: string) => void;
}

/** A line of text that a person types, in either direction, with its label. */
export function Field({ id, label, bare = false, onChange, ...rest }: Props) {
  return (
    <>
      {!bare && (
        <label className="label" htmlFor={id}>
          {label}
        </label>
      )}
      <input
        className="field"
        id={id}
        dir="auto"
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        {...(bare && { 'aria-label': label, placeholder: label })}
        {...rest}
      />
    </>
  );
}
