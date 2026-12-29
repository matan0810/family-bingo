import { describe, expect, it } from 'vitest';
import { accountCode } from '../../shared/account';
import { PASSPORTS } from '../../shared/passport';
import { readMe } from './read';

describe('readMe', () => {
  const code = accountCode('0123456789abcdef');

  it('reads the code, whether the account is an admin, and the look of its passport', () => {
    const passport = PASSPORTS.random();
    for (const admin of [true, false])
      expect(readMe({ code, admin, passport })).toEqual({ code, admin, passport });
  });

  it('is nothing for anything else', () => {
    for (const bad of [null, {}, { code }, { code, admin: 'true' }, { code: 'x', admin: true }])
      expect(readMe(bad)).toBeUndefined();
  });
});
