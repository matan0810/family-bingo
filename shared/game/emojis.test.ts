import { expect, it } from 'vitest';
import { PLAYERS } from '../../tests/fixtures.mjs';
import { EMOJIS } from './config';
import { emojiFor } from './emojis';

it('gives emojis by place in the list, skipping the taken ones', () => {
  expect(PLAYERS.map((p) => emojiFor(p, PLAYERS, {}))).toEqual(
    EMOJIS.slice(0, PLAYERS.length).map(([e]) => e),
  );
  const [first, second] = PLAYERS;
  const [taken = '', next] = EMOJIS.map(([e]) => e);
  // The second player chose the first one's emoji: the first moves on to the next free one.
  const looks = { [second]: taken };
  expect(emojiFor(first, PLAYERS, looks)).toBe(next);
  expect(emojiFor(second, PLAYERS, looks)).toBe(taken);
  const all = PLAYERS.map((p) => emojiFor(p, PLAYERS, looks));
  expect(new Set(all).size).toBe(PLAYERS.length);
});
