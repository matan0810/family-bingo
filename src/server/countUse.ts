import type { Use } from '../../shared/usage';

/**
 * Counts what was done, once a day for this device (reportUses.ts, fetched apart, so it never
 * slows the screen); quiet however it goes. Only the built site: work on it is not use.
 */
export function countUse(...uses: Use[]): void {
  if (!import.meta.env.PROD) return;
  import('./reportUses').then((m) => m.reportUses(uses)).catch(() => undefined);
}
