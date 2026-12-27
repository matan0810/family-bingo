/** The link of a group's invite, for its admins: the server keeps it, sealed. */
import { isRecord } from '../../shared/check';
import { strings } from '../i18n/current';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { call, type Answer } from './api';
import { refusalText } from './group';
import { parseInvite } from './invites';

const linkTo = (id: string, secret: string) =>
  `${window.location.origin}${import.meta.env.BASE_URL}#/join/${id}/${secret}`;

const linkIn = (id: string, answer: Answer) => {
  const secret = answer.ok && isRecord(answer.body) ? answer.body.invite : undefined;
  const invite = parseInvite({ id, secret });
  return invite && linkTo(id, invite.secret);
};

/** The link in use; undefined when there was no answer. */
export const fetchLink = async (id: string) => linkIn(id, await call('GET', `/groups/${id}/link`));

/** A new link in place of the last, once asked; undefined when none was made. */
export async function newLink(id: string): Promise<string | undefined> {
  const { group } = strings();
  if (!(await ask({ text: group.newLinkAsk, yes: group.newLink }))) return undefined;
  const answer = await call('POST', `/groups/${id}/invite`, { body: {} });
  const link = linkIn(id, answer);
  toast(link ? group.newLinkMade : refusalText(answer.ok ? 'failed' : answer.why));
  return link;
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
