import { setConfettiCanvas } from '../ui/confetti';

export function Confetti() {
  return <canvas id="fx" aria-hidden="true" ref={setConfettiCanvas} />;
}
