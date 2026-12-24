import { expect, it } from 'vitest';
import { parseAccount } from './session';
import { backOf } from './signIn';

it('reads a saved account only with a token of the right shape', () => {
  const token = 'a'.repeat(43);
  expect(parseAccount({ token, name: ' Ada ' })).toEqual({ token, name: 'Ada' });
  expect(parseAccount({ token })).toEqual({ token, name: '' });
  for (const bad of [null, 'text', {}, { token: 'short' }, { token: `${token}\n` }])
    expect(parseAccount(bad)).toBeUndefined();
});

it('comes back from Google to the invite or to the game, and nowhere else', () => {
  expect(backOf('/join')).toBe('join');
  for (const other of ['/', '/elsewhere', '//evil.test', null]) expect(backOf(other)).toBe('');
});
