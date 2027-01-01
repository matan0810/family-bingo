import { expect, it, vi } from 'vitest';
import type { FriendsView } from '../../../shared/friends/view';
import type { Answer } from '../api';

/** The answers on their way, in the order they were asked for. */
const waiting = vi.hoisted((): ((answer: Answer<FriendsView>) => void)[] => []);
vi.mock('../api', () => ({ callFor: () => new Promise((resolve) => waiting.push(resolve)) }));
vi.mock('../read', () => ({ readFriends: () => undefined }));
vi.mock('../firstLook', () => ({ saveFirstLook: () => undefined }));
const { change, fetchFriends, forgetFriends, getFriends } = await import('./known');

const list = (name: string): Answer<FriendsView> => ({
  ok: true,
  body: { card: { name, emoji: '' }, asking: [], friends: [], met: [], blocked: [] },
});
/** Asks for these, answers them in this order, and says what is known after each. */
async function after(asked: (() => Promise<unknown>)[], order: number[]) {
  forgetFriends();
  waiting.length = 0;
  const all = asked.map((ask) => ask());
  const known: (string | undefined)[] = [];
  for (const k of order) {
    waiting[k]?.(list(String(k)));
    await all[k];
    known.push(getFriends()?.card?.name);
  }
  return known;
}
const read = () => fetchFriends();
const write = () => change('POST', '/card');

it('keeps what was read', async () => {
  expect(await after([read], [0])).toEqual(['0']);
});

it('never lets a list undo a change that was sent, or answered, after it was asked for', async () => {
  expect(await after([read, write], [1, 0])).toEqual(['1', '1']);
  expect(await after([read, write], [0, 1])).toEqual([undefined, '1']);
  expect(await after([write, read], [0, 1])).toEqual(['0', '0']);
});

it('of two changes, keeps the later', async () => {
  expect(await after([write, write], [0, 1])).toEqual(['0', '1']);
  expect(await after([write, write], [1, 0])).toEqual(['1', '1']);
});

it('keeps what was known when nothing came', async () => {
  await after([read], [0]);
  waiting.length = 0;
  const failed = read();
  waiting[0]?.({ ok: false, why: 'none' });
  await failed;
  expect(getFriends()?.card?.name).toBe('0');
});
