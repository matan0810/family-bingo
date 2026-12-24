import { displayName } from '../../shared/account';
import { isRecord } from '../../shared/check';
import { readSaved, readStored, writeStored } from '../hooks/storage';
import { createValue } from '../hooks/value';
import { SAVED } from '../saved';

/** The account signed in on this device: its session's token, and the first name Google gave. */
export interface Account {
  token: string;
  name: string;
}
const TOKEN = /^[\w-]{20,100}$/;

export function parseAccount(value: unknown): Account | undefined {
  if (!isRecord(value) || typeof value.token !== 'string' || !TOKEN.test(value.token))
    return undefined;
  return { token: value.token, name: displayName(value.name) };
}

const read = () => readStored<Account | null>(readSaved(SAVED.account), null, parseAccount);
const account = createValue<Account | null>(null);
export const { get: readAccount, useValue: useAccount } = account;

export function saveAccount(next: Account | null) {
  writeStored(SAVED.account, next ?? undefined);
  account.set(next);
}

/** Follows the account from now on, whichever tab changes it. */
export function followAccount(tell: (now: Account | null) => void) {
  account.set(read());
  account.subscribe(() => tell(account.get()));
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key === SAVED.account) account.set(read());
  });
  tell(account.get());
}
