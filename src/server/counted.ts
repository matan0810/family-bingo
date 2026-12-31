import { isRecord } from '../../shared/check';
import { utcDay } from '../../shared/time';
import { isUse, type Use } from '../../shared/usage';
import { readStored } from '../hooks/storage';

/** What this device already counted today, read back and checked. */
interface Counted {
  day: string;
  uses: Use[];
}

/** The saved list, or an empty one when it is another day's or does not read. */
export function readCounted(raw: string | null, now: number): Counted {
  const day = utcDay(now);
  return readStored<Counted>(raw, { day, uses: [] }, (saved) =>
    isRecord(saved) && saved.day === day && Array.isArray(saved.uses)
      ? { day, uses: saved.uses.filter(isUse) }
      : undefined,
  );
}

/** Whether the browser asks sites not to follow its user: then nothing is counted. */
export const asksNotToCount = (browser: object): boolean =>
  Reflect.get(browser, 'globalPrivacyControl') === true ||
  Reflect.get(browser, 'doNotTrack') === '1';
