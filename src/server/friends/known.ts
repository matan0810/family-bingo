/** My friends, as the server told them last: for the home screen's button, and for what a card fills. */
import type { FriendsView } from '../../../shared/friends/view';
import { createValue } from '../../hooks/value';
import type { Answer } from '../api';
import { callFor } from '../api';
import { saveFirstLook } from '../firstLook';
import { readFriends } from '../read';

const known = createValue<FriendsView | null>(null);
export const { get: getFriends, useValue: useFriends } = known;

/** Keeps what the server just told, if it did. */
export function remember(answer: Answer<FriendsView>): Answer<FriendsView> {
  if (!answer.ok) return answer;
  known.set(answer.body);
  // The card is the same on every device, and so is the emoji I start games with.
  if (answer.body.card) saveFirstLook(answer.body.card.emoji);
  return answer;
}
export const fetchFriends = async () => remember(await callFor(readFriends, 'GET', '/friends'));
export const forgetFriends = () => known.set(null);
