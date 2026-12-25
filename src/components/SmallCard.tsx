import type { Result } from '../store/select';
import { Board } from './Board';

/** A player's card in small, with their place; none while nothing was marked. */
export function SmallCard({ result: r, placed }: { result: Result; placed: boolean }) {
  return (
    <>
      {placed && (
        <span className="num" data-place={r.place}>
          {r.place}
        </span>
      )}
      <span className="name">
        <span className="av" style={{ '--c': r.color }}>
          {r.emoji}
        </span>
        <b>{r.player}</b>
      </span>
      <Board result={r} />
      <span className="muted" dir="ltr">
        {r.n}/{r.cells.length}
      </span>
    </>
  );
}
