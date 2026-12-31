/** The owner's and the admins' actions on the group. Each asks first where it matters. */
import type { StampDesign } from '../../shared/game/stamps';
import type { MemberView } from '../../shared/view';
import { strings } from '../i18n/current';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { callFor } from './api';
import { dropGroup, getView, send } from './group';
import { readLog } from './read';

export const setTitle = (title: string) => send('POST', '/title', { title });
export const setStamp = (stamp: StampDesign) => send('POST', '/stamp', stamp);
export const setSymbols = (symbols: readonly string[]) => send('POST', '/symbols', { symbols });
export const addName = (name: string) => send('POST', '/names', { name });

export const invite = (people: readonly string[]) =>
  send('POST', '/invitations', { invite: people });

export function setAdmin(m: MemberView, admin: boolean) {
  return send('POST', `/members/${m.id}/role`, { role: admin ? 'admin' : 'member' });
}
export async function removeMember(m: MemberView) {
  const t = strings();
  if (await ask({ text: t.group.removeAsk(m.name), yes: t.removePlayer, danger: true }))
    void send('DELETE', `/members/${m.id}`);
}

/** The name waits for its person, who joins again by the invite. */
export async function freeName(m: MemberView) {
  const { group } = strings();
  if (!(await ask({ text: group.freeAsk(m.name), yes: group.free }))) return;
  if (await send('POST', `/members/${m.id}/release`)) toast(group.freed(m.name));
}

export const fetchLog = (group: string) => callFor(readLog, 'GET', `/groups/${group}/audit`);

/** For what cannot be undone: the group's name is typed, and the server checks it too. */
async function wipe(path: string, text: string, yes: string) {
  const { group } = strings();
  const view = getView();
  if (!view || !(await ask({ text, yes, danger: true, word: view.title }))) return false;
  return send('DELETE', path, { confirm: view.title }, { 'confirm-wrong': group.wrongTitle });
}
export async function wipeTrip() {
  const t = strings();
  if (await wipe('/predictions', t.group.wipeTripAsk, t.wipe)) toast(t.wipeDone);
}
export async function wipeHistory() {
  const t = strings();
  if (await wipe('/history', t.group.wipeHistoryAsk, t.wipeHistory)) toast(t.wipeHistoryDone);
}
export async function deleteGroup() {
  const { group } = strings();
  if (!(await wipe('', group.deleteAsk, group.delete))) return;
  dropGroup();
  toast(group.deleted);
}
