import type { ReactNode } from 'react';
import { close } from '../router/route';

interface ButtonProps {
  className?: string;
  act: string;
  /** Asks, and says whether it went ahead. */
  run: () => Promise<boolean>;
  children: ReactNode;
}

/** Moves the game on. Once it did, the settings close and the new phase shows. */
export function StepButton({ className, act, run, children }: ButtonProps) {
  return (
    <button
      type="button"
      className={className}
      data-act={act}
      onClick={() =>
        void run().then((went) => {
          if (went) close();
        })
      }
    >
      {children}
    </button>
  );
}
