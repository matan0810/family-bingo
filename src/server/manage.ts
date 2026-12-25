/** The owner's and the admins' actions on the group. Each asks first where it matters. */
import { isRecord } from '../../shared/check';
import type { MemberView } from '../../shared/view';
import { strings } from '../i18n/current';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { dropGroup } from './account';
import { call } from './api';
import { getView, refusalText, send } from './group';
import { keepInvite, parseInvite } from './invites';
import { readLog } from './read';

export const setTitle = (title: string) => send('POST', '/title', { title });
export const setSymbols = (symbols: readonly string[]) => send('POST', '/symbols', { symbols });
export const addName = (name: string) => send('POST', '/names', { name });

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

/** The owner offers, and the other accepts: a group never changes hands by one tap. */
export async function offer(m: MemberView | null) {
  const { group } = strings();
  if (m && !(await ask({ text: group.offerAsk(m.name), yes: group.offer }))) return;
  void send('POST', '/offer', { to: m?.id ?? null });
}
export async function acceptOffer() {
  const { group } = strings();
  if (await ask({ text: group.acceptAsk, yes: group.accept })) void send('POST', '/owner');
}

export async function newInvite() {
  const view = getView();
  const { group } = strings();
  if (!view || !(await ask({ text: group.newLinkAsk, yes: group.newLink }))) return;
  const answer = await call('POST', `/groups/${view.id}/invite`, { body: {} });
  if (!answer.ok) return toast(refusalText(answer.why));
  const invite = parseInvite({
    id: view.id,
    secret: isRecord(answer.body) ? answer.body.invite : undefined,
  });
  if (!invite) return;
  keepInvite(invite);
  toast(group.newLinkMade);
}
export async function copyInvite(link: string) {
  const { group } = strings();
  try {
    await navigator.clipboard.writeText(link);
    toast(group.copied);
  } catch {
    // Refused by the browser: shown, to be copied by hand.
    await ask({ text: group.copyByHand, copy: link });
  }
}
/** By the phone's own sharing, or copied where there is none. */
export async function shareInvite(link: string, title: string) {
  if (!('share' in navigator)) return copyInvite(link);
  try {
    await navigator.share({ text: strings().group.inviteText(title), url: link });
  } catch (e) {
    // Closed without choosing whom to send it to.
    if (!(e instanceof DOMException && e.name === 'AbortError')) await copyInvite(link);
  }
}

export async function fetchLog() {
  const view = getView();
  const answer = view && (await call('GET', `/groups/${view.id}/audit`));
  return answer?.ok ? readLog(answer.body) : undefined;
}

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
