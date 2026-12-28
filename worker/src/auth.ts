import { displayName, SIGN_IN_BACK as BACK, SIGN_IN_SECRET } from '../../shared/account';
import type { Env } from './env';
import { hasPepper, keyed } from './pepper';
import { address, limited } from './rate';
import { base64url, fromBase64url } from './seal';
import { giveCode, randomToken } from './session';
import { first } from './sql';

// Sign-in with Google (the template's SERVER.md, "Sign-in"): the authorization-code flow with PKCE, run
// by the Worker, so the site loads nothing of Google's. The Worker keeps no name and no
// email: a user is the HMAC of Google's id for them under the Worker's secret key. The site
// gets a one-time code in the address, never the session (session.ts).

const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
export const SIGN_IN_MS = 10 * 60 * 1000;

async function challenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

function redirect(to: string): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: to, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
}

/** The site's address for a hash path, with a query of its own. */
function toSite(env: Env, path: string, params: Record<string, string> = {}): string {
  const query = new URLSearchParams(params).toString();
  return `${env.SITE_URL}#${path}${query ? `${path.includes('?') ? '&' : '?'}${query}` : ''}`;
}

const callbackUrl = (request: Request): string =>
  `${new URL(request.url).origin}/auth/google/callback`;

/**
 * What Google must repeat inside the ID token, so a token of another sign-in is refused. Made
 * from the state under the Worker's key, so there is nothing more to keep.
 */
const nonceOf = (env: Env, state: string): Promise<string> => keyed(env, `nonce:${state}`);

/**
 * GET /auth/google?back=<path>&device=<hash>: off to Google, to come back to `back` on the
 * site, in the browser that holds the secret `device` is the hash of (session.ts).
 */
export async function startSignIn(request: Request, env: Env): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const asked = params.get('back') ?? '/';
  const device = params.get('device') ?? '';
  const back = BACK.test(asked) ? asked : '/';
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !hasPepper(env))
    return redirect(toSite(env, '/signed-in', { error: 'unavailable', back }));
  if (!SIGN_IN_SECRET.test(device))
    return redirect(toSite(env, '/signed-in', { error: 'expired', back }));
  await limited(env, 'SIGN_IN_LIMITER', address(request), 'start');
  const state = randomToken();
  const verifier = randomToken();
  await env.DB.prepare(
    'INSERT INTO sign_ins (state_hash, verifier, back, created_at, device) VALUES (?1, ?2, ?3, ?4, ?5)',
  )
    .bind(await keyed(env, state), verifier, back, Date.now(), device)
    .run();
  const query = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: callbackUrl(request),
    response_type: 'code',
    scope: 'openid profile',
    state,
    nonce: await nonceOf(env, state),
    code_challenge: await challenge(verifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  return redirect(`${GOOGLE_AUTH}?${query}`);
}

/** The claims of Google's ID token that matter here, checked. */
function readIdToken(token: unknown, clientId: string, nonce: string, now: number) {
  const payload = typeof token === 'string' ? token.split('.')[1] : undefined;
  if (!payload) return undefined;
  let claims: unknown;
  try {
    claims = JSON.parse(new TextDecoder().decode(fromBase64url(payload)));
  } catch {
    return undefined;
  }
  if (typeof claims !== 'object' || claims === null) return undefined;
  const get = (key: string): unknown => (key in claims ? Reflect.get(claims, key) : undefined);
  const sub = get('sub');
  const exp = get('exp');
  if (typeof sub !== 'string' || !sub || sub.length > 255) return undefined;
  if (!GOOGLE_ISSUERS.includes(String(get('iss'))) || get('aud') !== clientId) return undefined;
  if (get('nonce') !== nonce) return undefined;
  if (typeof exp !== 'number' || exp * 1000 < now) return undefined;
  return { sub, name: displayName(get('given_name') ?? get('name')) };
}

/**
 * GET /auth/google/callback: Google's answer. The code is exchanged for an ID token straight
 * from Google over TLS, which OpenID Connect lets a server trust without checking its
 * signature; its issuer, audience, nonce and expiry are checked all the same.
 */
export async function finishSignIn(request: Request, env: Env): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const state = params.get('state') ?? '';
  const now = Date.now();
  const started =
    state && hasPepper(env)
      ? await first(
          env.DB.prepare(
            'DELETE FROM sign_ins WHERE state_hash = ?1 AND created_at >= ?2 RETURNING verifier, back, device',
          ).bind(await keyed(env, state), now - SIGN_IN_MS),
        )
      : undefined;
  if (!started) return redirect(toSite(env, '/signed-in', { error: 'expired' }));
  const back = String(started.back);
  const code = params.get('code');
  if (!code || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET)
    return redirect(toSite(env, '/signed-in', { error: 'cancelled', back }));
  const answer = await fetch(GOOGLE_TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: callbackUrl(request),
      grant_type: 'authorization_code',
      code_verifier: String(started.verifier),
    }),
  });
  const body: unknown = answer.ok ? await answer.json().catch(() => null) : null;
  const idToken =
    typeof body === 'object' && body !== null && 'id_token' in body ? body.id_token : undefined;
  const who = readIdToken(idToken, env.GOOGLE_CLIENT_ID, await nonceOf(env, state), now);
  if (!who) return redirect(toSite(env, '/signed-in', { error: 'failed', back }));
  const user = await keyed(env, `google:${who.sub}`);
  return redirect(
    toSite(
      env,
      `/signed-in/${await giveCode(env, user, who.name, back, String(started.device), now)}`,
    ),
  );
}
