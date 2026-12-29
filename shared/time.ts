export const DAY_MS = 24 * 60 * 60 * 1000;

/** The day a time falls on, by UTC, the same on every device and on the server: `2026-12-27`. */
export const utcDay = (at: number): string => new Date(at).toISOString().slice(0, 10);
