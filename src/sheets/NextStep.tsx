import type { ReactNode } from 'react';
import { close } from '../router/route';

interface ButtonProps {
  className?: string;
  act: string;
  /** Asks, and says whether it went ahead. */
  run: () => boolean;
  children: ReactNode;
}

/** Moves the game on. Once it did, the sheet closes and the new phase shows. */
export function StepButton({ className, act, run, children }: ButtonProps) {
  return (
    <button
      type="button"
      className={className}
      data-act={act}
      onClick={() => {
        if (run()) close();
      }}
    >
      {children}
    </button>
  );
}

/** The one next step of a phase, with the choices it takes. */
export function NextStep(props: {
  title: string;
  act: string;
  label: string;
  run: () => boolean;
  children?: ReactNode;
}) {
  return (
    <div className="next">
      <div className="step">{props.title}</div>
      {props.children}
      <div className="row">
        <StepButton act={props.act} run={props.run}>
          {props.label}
        </StepButton>
      </div>
    </div>
  );
}
