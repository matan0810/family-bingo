import { describe, expect, it } from 'vitest';
import { accountCode } from '../../shared/account';
import { readMe } from './read';

describe('readMe', () => {
  const code = accountCode('0123456789abcdef');

  it('reads the code, and whether the account is an admin', () => {
    for (const admin of [true, false]) expect(readMe({ code, admin })).toEqual({ code, admin });
  });

  it('is nothing for anything else', () => {
    for (const bad of [null, {}, { code }, { code, admin: 'true' }, { code: 'x', admin: true }])
      expect(readMe(bad)).toBeUndefined();
  });
});
