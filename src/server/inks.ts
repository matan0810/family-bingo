/** The inks of the passport's stamps, dark enough to read on its paper. */
export const INKS = [
  [29, 63, 145],
  [163, 23, 47],
  [25, 102, 74],
  [91, 42, 134],
] as const;

export const inkOf = (n: number) => {
  const k = n % INKS.length;
  return { color: `rgb(${(INKS[k] ?? INKS[0]).join(' ')})`, filter: `url(#ink${k})` };
};
