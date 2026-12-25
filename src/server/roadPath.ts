export interface Point {
  x: number;
  y: number;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** A bend from one point down to another, leaving and arriving straight down. */
function bend(from: Point, to: Point) {
  const lean = (to.y - from.y) * 0.62;
  return `C ${[from.x, from.y + lean, to.x, to.y - lean, to.x, to.y].map(round).join(' ')}`;
}

/** A road that winds through the points, as the path up to each of them. */
export function roadPath(points: readonly Point[]): string[] {
  const [start, ...rest] = points;
  if (!start) return [];
  const paths = [`M ${round(start.x)} ${round(start.y)}`];
  let from = start;
  for (const to of rest) {
    paths.push(`${paths.at(-1) ?? ''} ${bend(from, to)}`);
    from = to;
  }
  return paths;
}
