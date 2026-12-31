import { DataError, type Read } from '../../shared/check';
import { LIMITS } from '../../shared/limits';
import { REFUSALS, type Refusal } from '../../shared/refusals';
import type { Env } from './env';

/** An error that is the caller's to see: its status and its (safe) message. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly headers: Record<string, string> = {},
    readonly code?: Refusal,
  ) {
    super(message);
  }
}

/** A refusal the site has words for. */
export const refuse = (code: Refusal) => new HttpError(REFUSALS[code], code, {}, code);

/** Sent with every answer: no sniffing, no caching, no referrer. */
const BASE_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
};

/** The origin that asks, when it is one that may (the site's own). */
export function allowedOrigin(request: Request, env: Env): string | undefined {
  const origin = request.headers.get('Origin');
  return env.ALLOWED_ORIGINS.split(',')
    .map((one) => one.trim())
    .find((one) => one === origin);
}

/** CORS headers for an allowed origin; none at all for any other. */
export function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = allowedOrigin(request, env);
  if (origin === undefined) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Invite',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...BASE_HEADERS, 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });
}

/** Reads a JSON body, refusing any other type, anything larger than `maxBytes` and anything that is not JSON. */
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  if (!/^application\/json\b/.test(request.headers.get('Content-Type') ?? ''))
    throw new HttpError(415, 'Request body must be JSON');
  const declared = Number(request.headers.get('Content-Length') ?? 0);
  if (declared > maxBytes) throw new HttpError(413, 'Request body is too large');
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes)
    throw new HttpError(413, 'Request body is too large');
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Request body is not valid JSON');
  }
}

/** A body read by one of `shared/requests.ts`: anything it does not know is refused. */
export async function readBody<T>(request: Request, read: Read<T>): Promise<T> {
  const body = await readJson(request, LIMITS.bodyBytes);
  try {
    return read(body, '');
  } catch (error) {
    if (error instanceof DataError) throw refuse('bad-request');
    throw error;
  }
}

/** Done, with nothing to say. */
export const done = () => new Response(null, { status: 204, headers: BASE_HEADERS });

/** An error's class, and nothing it says, which may hold data. */
export const kindOf = (error: unknown): string =>
  error instanceof Error && /^\w{1,40}$/.test(error.name) ? error.name : 'unknown';

/**
 * Runs a handler and turns what it throws into an answer. An `HttpError` says what it chose
 * to say; anything else is a plain 500 that names nothing: no message, no stack, no data.
 */
export async function guard(
  run: () => Promise<Response>,
  /** Told the kind of a failure that is the server's own. */
  failed: (kind: string) => Promise<void>,
): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    const kind = kindOf(error);
    if (!(error instanceof HttpError) || error.status === 500) await failed(kind);
    if (error instanceof HttpError)
      return json(
        { error: error.message, ...(error.code && { code: error.code }) },
        error.status,
        error.headers,
      );
    // Only the kind of error is logged, never its message, which may hold a secret.
    console.error('unhandled', kind);
    return json({ error: 'Something went wrong' }, 500);
  }
}
