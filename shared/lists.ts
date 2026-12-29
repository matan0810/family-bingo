/** Small questions of lists. */

export const without = <T>(list: readonly T[], x: T) => list.filter((y) => y !== x);

/** One more of `key`. */
export const addOne = <K>(counts: Map<K, number>, key: K) =>
  counts.set(key, (counts.get(key) ?? 0) + 1);

/** Of none: 0. */
export const average = (list: readonly number[]) =>
  list.length ? list.reduce((sum, x) => sum + x, 0) / list.length : 0;
