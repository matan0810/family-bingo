import type { ReactNode } from 'react';
import { medal } from '../game/format';
import { colorOf } from '../store/select';
import { useGame } from '../store/store';
import { Avatar } from './Avatar';

interface Props {
  player: string;
  place?: number;
  /** How much of the bar is full, 0 to 1. */
  part: number;
  number: ReactNode;
  children?: ReactNode;
}

/** A player with a place, a bar and a number. */
export function ScoreRow({ player, place, part, number, children }: Props) {
  const s = useGame();
  return (
    <li style={{ '--c': colorOf(s, player) }}>
      {place !== undefined && <span className="place">{medal(place)}</span>}
      <Avatar player={player} />
      <span className="name">{player}</span>
      <span className="bar">
        <i style={{ width: `${part * 100}%` }} />
      </span>
      <span className="n">{number}</span>
      {children}
    </li>
  );
}
