import type { ReactNode } from 'react';
import { StepButton } from './StepButton';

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
