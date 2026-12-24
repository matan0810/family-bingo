import type { ReactNode } from 'react';

interface Props {
  id?: string;
  title: string;
  className?: 'fold' | 'danger' | 'mine';
  open?: boolean;
  onToggle?: (open: boolean) => void;
  children: ReactNode;
}

/** A fold whose state outlives the tab. */
export type FoldState = (id: string) => {
  id: string;
  open: boolean;
  onToggle: (open: boolean) => void;
};

/** What is rare or dangerous waits under its title. */
export function Fold({ id, title, className = 'fold', open, onToggle, children }: Props) {
  return (
    <details
      id={id}
      className={className}
      open={open}
      onToggle={(e) => onToggle?.(e.currentTarget.open)}
    >
      <summary>{title}</summary>
      {children}
    </details>
  );
}
