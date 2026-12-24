import { expect, it } from 'vitest';
import { newId, newSecret } from '../../shared/ids';
import { parseInvite } from './invites';

it('reads an invite only when both its parts are what the server makes', () => {
  const invite = { id: newId(), secret: newSecret() };
  expect(parseInvite(invite)).toEqual(invite);
  expect(parseInvite({ ...invite, more: 1 })).toEqual(invite);
  expect(parseInvite({ ...invite, id: '../me' })).toBeUndefined();
  expect(parseInvite({ ...invite, secret: 'short' })).toBeUndefined();
  expect(parseInvite({ id: invite.id })).toBeUndefined();
  expect(parseInvite(null)).toBeUndefined();
});
