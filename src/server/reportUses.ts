import type { Use } from '../../shared/usage';
import { readSaved, writeSaved } from '../hooks/storage';
import { SAVED } from '../saved';
import { call } from './api';
import { asksNotToCount, readCounted } from './counted';
import { fetchMe } from './me';
import { readAccount } from './session';

/**
 * Tells the server what this device did today for the first time: never who, and with no
 * session. The admin's own visits are left out, and so is a device that cannot save, which
 * would count again on every visit.
 */
export async function reportUses(uses: readonly Use[]): Promise<void> {
  if (!navigator.onLine || asksNotToCount(navigator)) return;
  const isFresh = (use: Use) =>
    !readCounted(readSaved(SAVED.counted), Date.now()).uses.includes(use);
  if (!uses.some(isFresh)) return;
  // Asked once a day at most, and only to leave the admin out. With no answer, the next visit counts.
  const me = readAccount() ? await fetchMe() : null;
  if (me && !me.ok) return;
  // Read again: another tab may have counted meanwhile.
  const counted = readCounted(readSaved(SAVED.counted), Date.now());
  const fresh = uses.filter(isFresh);
  if (!fresh.length) return;
  const text = JSON.stringify({ day: counted.day, uses: [...counted.uses, ...fresh] });
  writeSaved(SAVED.counted, text);
  if (readSaved(SAVED.counted) !== text || me?.body.admin) return;
  await call('POST', '/uses', { body: { uses: fresh }, nameless: true });
}
