import { isUse, type Use } from '../../shared/usage';
import { isRecord } from '../../shared/check';
import { utcDay } from '../../shared/time';

/** What this device already counted today, read back and checked. */
export interface Counted {
  day: string;
  uses: Use[];
}

/** The saved list, or an empty one when it is another day's or does not read. */
export function readCounted(raw: string | null, now: number): Counted {
  const day = utcDay(now);
  try {
    const saved: unknown = JSON.parse(raw ?? 'null');
    if (isRecord(saved) && saved.day === day && Array.isArray(saved.uses))
      return { day, uses: saved.uses.filter(isUse) };
  } catch {
    // Read as nothing counted.
  }
  return { day, uses: [] };
}

/** Whether the browser asks sites not to follow its user: then nothing is counted. */
export const asksNotToCount = (browser: object): boolean =>
  Reflect.get(browser, 'globalPrivacyControl') === true ||
  Reflect.get(browser, 'doNotTrack') === '1';
