/** The account and its groups: opening one, joining, leaving, and leaving for good. */
import { isRecord } from '../../shared/check';
import type { GroupSummary, InviteView } from '../../shared/view';
import { readSaved, readStored, writeSaved, writeStored } from '../hooks/storage';
import { strings } from '../i18n/current';
import { open } from '../router/route';
import { SAVED } from '../saved';
import { forgetDrafts } from '../sheets/drafts';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { call, type Answer } from './api';
import { getView, goHome, leaveGroup, openGroup, refusalText } from './group';
import { saveFirstLook, takeFirstLook } from './firstLook';
import { parseInvite, saveJoining, type Invite } from './invites';
import { forgetPassport } from '../passport/design';
import { readGroups, readInviteView } from './read';
import { saveAccount } from './session';

type Why = (Answer & { ok: false })['why'];

export async function fetchGroups(): Promise<GroupSummary[] | Why> {
  const answer = await call('GET', '/groups');
  if (!answer.ok) return answer.why;
  const groups = readGroups(answer.body);
  if (!groups) return 'failed';
  writeStored(SAVED.groups, groups);
  return groups;
}
/** My games as the server told them last: shown until it answers, and with no reception. */
export const savedGroups = () =>
  readStored<GroupSummary[] | null>(readSaved(SAVED.groups), null, readGroups);

export async function createGroup(
  title: string,
  name: string,
  symbols: string[],
): Promise<boolean> {
  const answer = await call('POST', '/groups', {
    body: { title, name, ...(symbols.length > 0 && { symbols }) },
  });
  if (!answer.ok) {
    toast(refusalText(answer.why));
    return false;
  }
  const { group, invite } = isRecord(answer.body) ? answer.body : {};
  const made = parseInvite({ id: isRecord(group) ? group.id : undefined, secret: invite });
  if (!made) return false;
  openGroup(made.id, group);
  takeFirstLook();
  return true;
}

const withInvite = ({ secret }: Invite) => ({ 'X-Invite': secret });

/** What an invite opens. */
export async function fetchInvite(invite: Invite): Promise<InviteView | Why> {
  const answer = await call('GET', `/groups/${invite.id}/invite`, { headers: withInvite(invite) });
  return answer.ok ? (readInviteView(answer.body) ?? 'failed') : answer.why;
}

/** `claim`: the name is there already, and waits for me. */
export async function join(invite: Invite, name: string, claim: boolean): Promise<boolean> {
  const answer = await call('POST', `/groups/${invite.id}/members`, {
    body: { name, claim },
    headers: withInvite(invite),
  });
  if (!answer.ok) {
    toast(refusalText(answer.why));
    return false;
  }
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
  if (!answer.ok) return toast(refusalText(answer.why));
  dropGroup();
}

/** The group on screen is no longer mine. */
export function dropGroup() {
  leaveGroup();
  writeSaved(SAVED.view, null);
  goHome();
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
}
