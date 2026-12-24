import { isRecord } from '../../shared/check';
import { REFUSALS, type Refusal } from '../../shared/refusals';
import { readAccount, saveAccount } from './session';

/** What the server answered, or why it did not. */
export type Answer =
  | { ok: true; body: unknown }
  /** `out`: this device is signed out. `none`: no answer at all. */
  | { ok: false; why: Refusal | 'out' | 'busy' | 'failed' | 'none' };

interface Options {
  body?: unknown;
  headers?: Record<string, string>;
}

const isRefusal = (code: unknown): code is Refusal => typeof code === 'string' && code in REFUSALS;

/** Calls the server, as the account signed in here if there is one. */
export async function call(
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  { body, headers }: Options = {},
): Promise<Answer> {
  const token = readAccount()?.token;
  let answer: Response;
  try {
    answer = await fetch(`${__API_ORIGIN__}${path}`, {
      method,
      headers: {
        ...(token !== undefined && { Authorization: `Bearer ${token}` }),
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return { ok: false, why: 'none' };
  }
  const said: unknown = await answer.json().catch(() => null);
  if (answer.ok) return { ok: true, body: said };
  if (answer.status === 401) {
    // The session ended elsewhere. Not if another has begun here meanwhile.
    if (token !== undefined && readAccount()?.token === token) saveAccount(null);
    return { ok: false, why: 'out' };
  }
  if (answer.status === 429) return { ok: false, why: 'busy' };
  const code = isRecord(said) ? said.code : undefined;
  return { ok: false, why: isRefusal(code) ? code : 'failed' };
}
