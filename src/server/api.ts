import { isRecord } from '../../shared/check';
import { REFUSALS, type Refusal } from '../../shared/refusals';
import { readAccount, saveAccount } from './session';

/** What the server answered, or why it did not. */
export type Answer<T = unknown> = { ok: true; body: T } | { ok: false; why: Why };
/** `out`: this device is signed out. `none`: no answer at all. */
export type Why = Refusal | 'out' | 'busy' | 'failed' | 'none';

type Method = 'GET' | 'POST' | 'DELETE';

interface Options {
  body?: unknown;
  headers?: Record<string, string>;
  /** Without saying who asks; the visitor may leave meanwhile, and it goes on. */
  nameless?: boolean;
}

const isRefusal = (code: unknown): code is Refusal => typeof code === 'string' && code in REFUSALS;

/** Calls the server, as the account signed in here if there is one. */
export async function call(
  method: Method,
  path: string,
  { body, headers, nameless = false }: Options = {},
): Promise<Answer> {
  const token = nameless ? undefined : readAccount()?.token;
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
      keepalive: nameless,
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

/**
 * The same, for an answer that `read` makes something of: one it cannot read is no answer. Nor is one
 * that comes after whoever asked left this device: nothing of theirs is kept or shown for the next.
 */
export async function callFor<T>(
  read: (body: unknown) => T | undefined,
  method: Method,
  path: string,
  options?: Options,
): Promise<Answer<T>> {
  const asker = readAccount()?.token;
  const answer = await call(method, path, options);
  if (!answer.ok) return answer;
  if (!options?.nameless && readAccount()?.token !== asker) return { ok: false, why: 'out' };
  const body = read(answer.body);
  return body === undefined ? { ok: false, why: 'failed' } : { ok: true, body };
}
