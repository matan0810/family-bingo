/** What a person does about friends. Each answer is how things stand after it. */
import type { Card } from '../../../shared/friends/view';
import { strings } from '../../i18n/current';
import { ask } from '../../ui/ask';
import { toast } from '../../ui/toast';
import { callFor } from '../api';
import { readFriends } from '../read';
import { accepted } from '../refused';
import { fetchFriends, getFriends, remember } from './known';

type Person = Readonly<{ id: string; name: string }>;

async function send(method: 'POST' | 'DELETE', path: string, body?: unknown): Promise<boolean> {
  const answer = remember(
    await callFor(readFriends, method, `/friends${path}`, body === undefined ? {} : { body }),
  );
  if (accepted(answer)) return true;
  // What is on screen is old.
  if (answer.why === 'not-found') void fetchFriends();
  return false;
}

export const saveCard = (card: Card) => send('POST', '/card', card);

export async function askFriend({ id, name }: Person): Promise<boolean> {
  if (!(await send('POST', '/requests', { person: id }))) return false;
  const t = strings().friends;
  // They may have asked me first.
  const waits = getFriends()?.met.some((one) => one.id === id);
  toast(waits ? t.sent(name) : t.now(name));
  return true;
}

export async function acceptFriend({ id, name }: Person): Promise<boolean> {
  if (!(await send('POST', `/requests/${id}`, {}))) return false;
  toast(strings().friends.now(name));
  return true;
}

export async function refuseFriend({ id }: Person) {
  if (await send('DELETE', `/requests/${id}`)) toast(strings().friends.refused);
}

export async function removeFriend({ id, name }: Person) {
  const t = strings().friends;
  if (await ask({ text: t.removeAsk(name), yes: t.remove, danger: true }))
    await send('DELETE', `/${id}`);
}

export async function block({ id, name }: Person) {
  const t = strings().friends;
  if (await ask({ text: t.blockAsk(name), yes: t.block, danger: true }))
    await send('POST', '/blocks', { person: id });
}

export const unblock = ({ id }: Person) => send('DELETE', `/blocks/${id}`);
