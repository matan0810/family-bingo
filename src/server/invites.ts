/** The invite that was opened on this device, until it is answered. */
import { isRecord } from '../../shared/check';
import { ID, SECRET } from '../../shared/ids';
import { readSaved, readStored, writeStored } from '../hooks/storage';
import { createValue } from '../hooks/value';
import { SAVED } from '../saved';

export interface Invite {
  id: string;
  secret: string;
}

/** An invite out of an address (`#/join/<group>/<secret>`) or a saved one, checked. */
export function parseInvite(value: unknown): Invite | undefined {
  if (!isRecord(value)) return undefined;
  const { id, secret } = value;
  if (typeof id !== 'string' || typeof secret !== 'string') return undefined;
  return ID.test(id) && SECRET.test(secret) ? { id, secret } : undefined;
}

/** The one being answered: kept over the way to Google and back, never part of its address. */
const joining = createValue(readStored<Invite | null>(readSaved(SAVED.joining), null, parseInvite));
export const useJoining = joining.useValue;
export function saveJoining(invite: Invite | null) {
  joining.set(invite);
  writeStored(SAVED.joining, invite ?? undefined);
}
