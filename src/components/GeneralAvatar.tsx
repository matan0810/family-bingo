import { GENERAL } from '../config';

export function GeneralAvatar() {
  return (
    <span className="av" style={{ '--c': GENERAL.color }}>
      {GENERAL.emoji}
    </span>
  );
}
