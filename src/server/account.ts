/** The account and its groups: opening one, joining, leaving, and leaving for good. */
import { isRecord } from '../../shared/check';
import type { GroupSummary, InvitationView } from '../../shared/view';
import { readSaved, readStored, writeSaved, writeStored } from '../hooks/storage';
import { strings } from '../i18n/current';
import { open } from '../router/route';
import { SAVED } from '../saved';
import { forgetDrafts } from '../sheets/drafts';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { call, callFor } from './api';
import { dropGroup, getView, goHome, leaveGroup, openGroup } from './group';
import { saveFirstLook, takeFirstLook } from './firstLook';
import { fetchFriends, forgetFriends } from './friends/known';
import { parseInvite, saveJoining, type Invite } from './invites';
import { forgetPassport } from '../passport/design';
import { readCompanions, readGroups, readInvitations, readInviteView } from './read';
import { accepted, refusalText } from './refused';
import { saveAccount } from './session';

export async function fetchGroups() {
  const answer = await callFor(readGroups, 'GET', '/groups');
  if (answer.ok) writeStored(SAVED.groups, answer.body);
  return answer;
}
/** My games as the server told them last: shown until it answers, and with no reception. */
const savedGroups = () =>
  readStored<GroupSummary[] | null>(readSaved(SAVED.groups), null, readGroups);

/** Who I was in the last game I joined. */
export const lastNickname = () => savedGroups()?.[0]?.me;

export const fetchInvitations = () => callFor(readInvitations, 'GET', '/invitations');
/** What the home screen shows: my games, those that wait for my answer, and how many requests do. */
export async function fetchHome() {
  // Only for the number on their button, which the games do not wait for.
  void fetchFriends();
  const [groups, invitations] = await Promise.all([fetchGroups(), fetchInvitations()]);
  // The games are what matters: without the invitations they show all the same.
  if (!groups.ok) return groups;
  return {
    ok: true as const,
    body: { groups: groups.body, invitations: invitations.ok ? invitations.body : [] },
  };
}
export function savedHome() {
  const groups = savedGroups();
  return groups && { groups, invitations: [] as InvitationView[] };
}

/** Whom I may invite: to a new game, or to this one. */
export const fetchCompanions = (group?: string) =>
  callFor(readCompanions, 'GET', `${group === undefined ? '' : `/groups/${group}`}/companions`);

/** Into the game I was invited to, by the name that waits for me. */
export async function acceptInvitation({ id, group }: InvitationView): Promise<boolean> {
  const answer = await call('POST', `/invitations/${id}`, { body: {} });
  if (!accepted(answer)) return false;
  enter(group, answer.body);
  takeFirstLook();
  return true;
}
/** Not this time, once asked. */
export async function declineInvitation({ id, title }: InvitationView): Promise<boolean> {
  const { group } = strings();
  if (!(await ask({ text: group.notNowAsk(title), yes: group.notNow }))) return false;
  return accepted(await call('DELETE', `/invitations/${id}`));
}

/** A group just opened, with the invite to it. */
function readMade(body: unknown) {
  if (!isRecord(body)) return undefined;
  const { group, invite: secret } = body;
  const invite = parseInvite({ id: isRecord(group) ? group.id : undefined, secret });
  return invite && { id: invite.id, group };
}
export async function createGroup(
  title: string,
  name: string,
  symbols: string[],
  invite: string[],
): Promise<boolean> {
  const answer = await callFor(readMade, 'POST', '/groups', {
    body: {
      title,
      name,
      ...(symbols.length > 0 && { symbols }),
      ...(invite.length > 0 && { invite }),
    },
  });
  if (!accepted(answer)) return false;
  openGroup(answer.body.id, answer.body.group);
  takeFirstLook();
  return true;
}

const withInvite = ({ secret }: Invite) => ({ 'X-Invite': secret });

/** What an invite opens. */
export const fetchInvite = (invite: Invite) =>
  callFor(readInviteView, 'GET', `/groups/${invite.id}/invite`, { headers: withInvite(invite) });

/** `claim`: the name is there already, and waits for me. */
export async function join(invite: Invite, name: string, claim: boolean): Promise<boolean> {
  const answer = await call('POST', `/groups/${invite.id}/members`, {
    body: { name, claim },
    headers: withInvite(invite),
  });
  if (!accepted(answer)) return false;
  enter(invite.id, answer.body);
  takeFirstLook();
  return true;
}

/** Into a group, from the list or from an invite. */
export function enter(id: string, now?: unknown) {
  saveJoining(null);
  openGroup(id, now);
  // Over the home screen, so that back leads there.
  goHome();
  open('game');
}

/** Out of the group on screen, for good. */
export async function quitGroup() {
  const view = getView();
  const { group } = strings();
  if (!view || !(await ask({ text: group.quitAsk(view.title), yes: group.quit, danger: true })))
    return;
  const answer = await call('DELETE', `/groups/${view.id}/members/me`);
  if (accepted(answer)) dropGroup();
}

export async function signOut() {
  const t = strings();
  if (!(await ask({ text: t.group.signOutAsk, yes: t.logout }))) return;
  // With no reception the session lives on at the server, but nothing here can use it.
  await call('DELETE', '/auth/session');
  forgetDrafts();
  saveAccount(null);
  goHome();
}

export async function deleteAccount() {
  const t = strings();
  const sure = await ask({
    text: t.group.deleteAccountAsk,
    yes: t.group.deleteAccount,
    danger: true,
    word: t.typeWord,
  });
  if (!sure) return;
  const answer = await call('DELETE', '/me');
  if (!answer.ok)
    return toast(
      answer.why === 'owner-stays'
        ? t.group.deleteAccountOwner
        : `${refusalText(answer.why)}. ${t.nothingDeleted}`,
    );
  forgetDrafts();
  saveAccount(null);
  goHome();
  toast(t.group.accountDeleted);
}

/** Nothing of the account that was here stays on the device. */
export function forgetAccount() {
  leaveGroup();
  writeSaved(SAVED.view, null);
  writeSaved(SAVED.groups, null);
  writeSaved(SAVED.uncovered, null);
  forgetPassport();
  saveFirstLook(null);
  forgetFriends();
}
