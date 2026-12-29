/** The link of a group's invite, for its admins: the server keeps it, sealed. */
import { isRecord } from '../../shared/check';
import { strings } from '../i18n/current';
import { ask } from '../ui/ask';
import { isCancelled } from '../ui/cancelled';
import { toast } from '../ui/toast';
import { callFor } from './api';
import { parseInvite } from './invites';
import { accepted } from './refused';

const linkTo = (id: string, secret: string) =>
  `${window.location.origin}${import.meta.env.BASE_URL}#/join/${id}/${secret}`;

const linkIn = (id: string) => (body: unknown) => {
  const invite = parseInvite({ id, secret: isRecord(body) ? body.invite : undefined });
  return invite && linkTo(id, invite.secret);
};

/** The link in use. */
export const fetchLink = (id: string) => callFor(linkIn(id), 'GET', `/groups/${id}/link`);

/** A new link in place of the last, once asked; undefined when none was made. */
export async function newLink(id: string): Promise<string | undefined> {
  const { group } = strings();
  if (!(await ask({ text: group.newLinkAsk, yes: group.newLink }))) return undefined;
  const answer = await callFor(linkIn(id), 'POST', `/groups/${id}/invite`, { body: {} });
  if (!accepted(answer)) return undefined;
  toast(group.newLinkMade);
  return answer.body;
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
    if (!isCancelled(e)) await copyLink(link);
  }
}
