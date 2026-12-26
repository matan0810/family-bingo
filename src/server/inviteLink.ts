/** The link of a group's invite, for its admins: the server keeps it, sealed. */
import { isRecord } from '../../shared/check';
import { strings } from '../i18n/current';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { call, type Answer } from './api';
import { refusalText } from './group';
import { dropInvite, keptInvite, parseInvite } from './invites';

const linkTo = (id: string, secret: string) =>
  `${window.location.origin}${import.meta.env.BASE_URL}#/join/${id}/${secret}`;

const linkIn = (id: string, answer: Answer) => {
  const secret = answer.ok && isRecord(answer.body) ? answer.body.invite : undefined;
  const invite = parseInvite({ id, secret });
  return invite ? linkTo(id, invite.secret) : null;
};

/** The link in use; null when nobody knows it any more; undefined when there was no answer. */
export async function fetchLink(id: string): Promise<string | null | undefined> {
  const path = `/groups/${id}/link`;
  const answer = await call('GET', path);
  if (!answer.ok) return undefined;
  const link = linkIn(id, answer);
  const mine = keptInvite(id);
  if (link || mine === undefined) {
    dropInvite(id);
    return link;
  }
  // Made here before the server kept links: handed over, so that the one sent goes on working.
  const kept = await call('POST', path, { body: {}, headers: { 'X-Invite': mine } });
  if (!kept.ok && kept.why !== 'invite-wrong') return undefined;
  dropInvite(id);
  return linkIn(id, kept);
}

/** A new link in place of the last, once asked; undefined when none was made. */
export async function newLink(id: string): Promise<string | undefined> {
  const { group } = strings();
  if (!(await ask({ text: group.newLinkAsk, yes: group.newLink }))) return undefined;
  const answer = await call('POST', `/groups/${id}/invite`, { body: {} });
  const link = linkIn(id, answer);
  toast(link ? group.newLinkMade : refusalText(answer.ok ? 'failed' : answer.why));
  return link ?? undefined;
}

export async function copyLink(link: string) {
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
export async function shareLink(link: string, title: string) {
  if (!('share' in navigator)) return copyLink(link);
  try {
    await navigator.share({ text: strings().group.inviteText(title), url: link });
  } catch (e) {
    // Closed without choosing whom to send it to.
    if (!(e instanceof DOMException && e.name === 'AbortError')) await copyLink(link);
  }
}
