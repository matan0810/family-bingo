import type { ReactNode } from 'react';
import { colorOf } from '../store/select';
import { useGame } from '../store/store';
import { Avatar } from './Avatar';

/** A number for every player, as chips; `children` adds more of them. */
export function PlayerCounts(props: {
  id?: string;
  count: (player: string) => number;
  children?: ReactNode;
}) {
  const s = useGame();
  return (
    <div className="counts" id={props.id}>
      {s.config.players.map((p) => (
        <span key={p} style={{ '--c': colorOf(s, p) }}>
          <Avatar player={p} />
          {p} <b>{props.count(p)}</b>
        </span>
      ))}
      {props.children}
    </div>
  );
}
