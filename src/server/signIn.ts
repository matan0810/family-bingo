/** Signing in with Google, the site's half (the template's SERVER.md, part 2, "Sign-in"). */
import { SIGN_IN_CODE } from '../../shared/account';
import { isRecord } from '../../shared/check';
import { sha256 } from '../../shared/hash';
import { readSaved, writeSaved } from '../hooks/storage';
import { SAVED } from '../saved';
import { call } from './api';
import { parseAccount, saveAccount } from './session';

/** Where to come back to: the invite being answered, or the game. */
export type Back = '' | 'join';
export const backOf = (back: unknown): Back => (back === '/join' ? 'join' : '');

/**
 * Off to Google. The address carries the hash of a secret kept in this browser, which
 * finishSignIn() must show: a link with someone else's code opens nothing here.
 */
export async function startSignIn(back: Back) {
  const secret = [...crypto.getRandomValues(new Uint8Array(32))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  writeSaved(SAVED.signIn, secret);
  const query = new URLSearchParams({ back: `/${back}`, device: await sha256(secret) });
  window.location.assign(`${__API_ORIGIN__}/auth/google?${query}`);
}

async function trade(code: string): Promise<Back | null> {
  const secret = readSaved(SAVED.signIn);
  if (secret === null || !SIGN_IN_CODE.test(code)) return null;
  const answer = await call('POST', '/auth/session', { body: { code, secret } });
  const account = answer.ok ? parseAccount(answer.body) : undefined;
  if (!answer.ok || !account) return null;
  writeSaved(SAVED.signIn, null);
  saveAccount(account);
  return backOf(isRecord(answer.body) ? answer.body.back : undefined);
}

let trading: { code: string; back: Promise<Back | null> } | null = null;
/**
 * Trades the code Google's sign-in came back with for the session, and says where to go back to;
 * null when it did not work. Once for a code, however often the screen is drawn.
 */
export function finishSignIn(code: string) {
  if (trading?.code !== code) trading = { code, back: trade(code) };
  return trading.back;
}
