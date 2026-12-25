import { describe, expect, it } from 'vitest';
import { roadPath } from './roadPath';

describe('the road on the home screen', () => {
  it('passes through every point, in order', () => {
    const points = [
      { x: 50, y: 0 },
      { x: 90, y: 100 },
      { x: 10, y: 240 },
    ];
    const paths = roadPath(points);
    expect(paths).toHaveLength(points.length);
    for (const [k, path] of paths.entries())
      expect(path.endsWith(`${points[k]?.x} ${points[k]?.y}`)).toBe(true);
    expect(paths[2]?.startsWith(paths[1] ?? '-')).toBe(true);
  });
  it('is nothing with nowhere to go', () => {
    expect(roadPath([])).toEqual([]);
  });
});
