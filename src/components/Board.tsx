import type { Result } from '../store/select';

/** A card in small: on each cell, whoever it is about. */
export function Board({ result: { cells, color } }: { result: Result }) {
  return (
    <div
      className="board"
      style={{ '--c': color, '--n': Math.sqrt(cells.length) }}
      aria-hidden="true"
    >
      {cells.map(({ emoji, on, inLine }, k) => (
        <span key={k} className={`${on ? 'on' : ''}${inLine ? ' line' : ''}`} style={{ '--k': k }}>
          <i>{emoji}</i>
        </span>
      ))}
    </div>
  );
}
