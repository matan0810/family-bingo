/** Invites: the links to groups opened on this device, and the one that was opened here. */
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

const parseLinks = (value: unknown): Record<string, string> | undefined =>
  isRecord(value)
    ? Object.fromEntries(
        Object.entries(value).flatMap(([id, secret]) => {
          const invite = parseInvite({ id, secret });
          return invite ? [[invite.id, invite.secret]] : [];
        }),
      )
    : undefined;
const links = createValue(readStored(readSaved(SAVED.invites), {}, parseLinks));

export function keepInvite({ id, secret }: Invite) {
  links.set({ ...links.get(), [id]: secret });
  writeStored(SAVED.invites, links.get());
}
export function forgetInvites() {
  links.set({});
  writeStored(SAVED.invites, undefined);
}
/** The link to a group, when this device made it: the server keeps only its hash. */
export function useInviteLink(id: string): string | null {
  const secret = links.useValue()[id];
  if (secret === undefined) return null;
  return `${window.location.origin}${import.meta.env.BASE_URL}#/join/${id}/${secret}`;
}
