/** My friends, as the server told them last: for the home screen's button, and for what a card fills. */
import type { FriendsView } from '../../../shared/friends/view';
import { createValue } from '../../hooks/value';
import type { Answer } from '../api';
import { callFor } from '../api';
import { saveFirstLook } from '../firstLook';
import { readFriends } from '../read';

const known = createValue<FriendsView | null>(null);
export const { get: getFriends, useValue: useFriends } = known;

/** Goes up as a change is sent, and as it is answered: a list that was asked for before may be older. */
let moments = 0;
/** The changes sent, by their number, and the last whose answer was kept. */
let sent = 0;
let told = 0;

function keep(view: FriendsView) {
  known.set(view);
  // The card is the same on every device, and so is the emoji I start games with.
  if (view.card) saveFirstLook(view.card.emoji);
}

export async function fetchFriends(): Promise<Answer<FriendsView>> {
  const before = moments;
  const answer = await callFor(readFriends, 'GET', '/friends');
  if (answer.ok && moments === before) keep(answer.body);
  return answer;
}

/** Changes something, and keeps how things stand after it. */
export async function change(
  method: 'POST' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<Answer<FriendsView>> {
  const mine = ++sent;
  moments++;
  const answer = await callFor(
    readFriends,
    method,
    `/friends${path}`,
    body === undefined ? {} : { body },
  );
  moments++;
  // One sent later, and answered already, tells more.
  if (answer.ok && mine > told) {
    told = mine;
    keep(answer.body);
  }
  return answer;
}
export const forgetFriends = () => known.set(null);
