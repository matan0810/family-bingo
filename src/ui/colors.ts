/** Sums on colours, for what is drawn by hand: CSS does its own (`color-mix`). */
function parts(hex: string): [number, number, number] {
  const long = hex.length === 4 ? hex.replace(/[^#]/g, '$&$&') : hex;
  const n = /^#[\da-f]{6}$/i.test(long) ? parseInt(long.slice(1), 16) : 0;
  return [n >> 16, (n >> 8) & 255, n & 255];
}

/** `part` of one colour, and the rest of another. */
export function mix(one: string, other: string, part: number) {
  const b = parts(other);
  return `rgb(${parts(one)
    .map((v, k) => Math.round(v * part + (b[k] ?? 0) * (1 - part)))
    .join(' ')})`;
}
export const alpha = (hex: string, a: number) => `rgb(${parts(hex).join(' ')} / ${a})`;
