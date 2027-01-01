import { readFileSync } from 'node:fs';
import { PER_MINUTE } from '../../shared/limits';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SIGN_IN_CODE } from '../../shared/account';
import { PASSPORTS } from '../../shared/passport';
import { hmac, sha256 } from '../../shared/hash';
import { CODE_MS } from '../src/session';
import { account, admin, call, env } from './client';
import { googleIdToken } from './local';

const count = (table: string): number =>
  Number(env.DB.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n);

/** Google's token address, answering with an ID token of these claims. */
function google(claims: Record<string, unknown> = {}, status = 200) {
  const send = vi.fn<typeof fetch>(
    async () =>
      new Response(JSON.stringify({ id_token: googleIdToken(env.GOOGLE_CLIENT_ID, claims) }), {
        status,
      }),
  );
  vi.stubGlobal('fetch', send);
  return send;
}
afterEach(() => vi.unstubAllGlobals());

const siteParams = (answer: Response) => {
  const to = answer.headers.get('Location') ?? '';
  expect(to.startsWith(`${env.SITE_URL}#/signed-in`)).toBe(true);
  return new URLSearchParams(to.split('?')[1] ?? '');
};

/** What the browser that signs in keeps, and the hash it starts with. */
const SECRET = 'a1'.repeat(32);
const start = async (back = '/') =>
  call('GET', `/auth/google?${new URLSearchParams({ back, device: await sha256(SECRET) })}`);

/** A whole sign-in, as the browser makes it: to Google and back. Returns the site's params. */
async function signIn(claims: Record<string, unknown> = {}, back = '/settings') {
  const started = await start(back);
  expect(started.status).toBe(302);
  const to = new URL(started.headers.get('Location') ?? '');
  const send = google({ nonce: to.searchParams.get('nonce'), ...claims });
  const state = to.searchParams.get('state') ?? '';
  const answer = await call('GET', `/auth/google/callback?code=abc&state=${state}`);
  expect(answer.status).toBe(302);
  return { params: siteParams(answer), code: codeOf(answer), to, send };
}

/** The one-time code in the address a sign-in lands on, if it gave one. */
const codeOf = (answer: Response): string =>
  /#\/signed-in\/([^?]+)$/.exec(answer.headers.get('Location') ?? '')?.[1] ?? '';

const trade = (code: unknown, secret: unknown = SECRET) =>
  call('POST', '/auth/session', { body: { code, secret } });

/** A whole sign-in and the session it opens. */
async function session(claims: Record<string, unknown> = {}, back?: string) {
  const { code } = await signIn(claims, back);
  const answer = await trade(code);
  expect(answer.status).toBe(200);
  return (await answer.json()) as { token: string; name: string; back: string };
}

describe('signing in with Google', () => {
  it('sends the person to Google with PKCE, asking only for a name', async () => {
    const { to } = await signIn();
    expect(to.origin + to.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(to.searchParams.get('scope')).toBe('openid profile');
    expect(to.searchParams.get('code_challenge_method')).toBe('S256');
    expect(to.searchParams.get('redirect_uri')).toBe('https://api.test/auth/google/callback');
  });

  it('comes back with a code alone, which opens the session, and keeps no name or email', async () => {
    const { params, code, send } = await signIn();
    expect(code).toMatch(SIGN_IN_CODE);
    expect([...params.keys()]).toEqual([]);
    const kept = JSON.stringify(env.DB.raw.prepare('SELECT * FROM sign_in_codes').all());
    expect(kept).not.toMatch(/דנה|dana|1234567890/);
    expect(kept).not.toContain(code.split('.')[0]);
    const opened = (await (await trade(code)).json()) as { token: string };
    expect(opened).toEqual({
      token: expect.stringMatching(/^[\w-]{40,}$/),
      name: 'דנה',
      back: '/settings',
    });
    const sent = String(send.mock.calls[0]?.[1]?.body);
    expect(sent).toContain('code_verifier=');
    expect(sent).toContain('client_secret=secret');
    const stored = JSON.stringify([
      env.DB.raw.prepare('SELECT * FROM users').all(),
      env.DB.raw.prepare('SELECT * FROM sessions').all(),
    ]);
    expect(stored).not.toMatch(/דנה|dana|1234567890/);
    expect(stored).not.toContain(opened.token);
  });

  it('takes a code once, within two minutes, and never one it did not give', async () => {
    const { code } = await signIn();
    expect((await trade(code)).status).toBe(200);
    expect((await trade(code)).status).toBe(401);
    const { code: late } = await signIn();
    env.DB.raw.prepare('UPDATE sign_in_codes SET created_at = ?').run(Date.now() - CODE_MS - 1);
    expect((await trade(late)).status).toBe(401);
    expect((await trade(`${'x'.repeat(43)}.${'y'.repeat(30)}`)).status).toBe(401);
    for (const bad of [undefined, 7, '', 'short', `${late}!`])
      expect((await trade(bad)).status).toBe(400);
    expect(count('sessions')).toBe(1);
  });

  it('opens a session only in the browser that began the sign-in', async () => {
    const { code } = await signIn();
    expect((await trade(code, 'b2'.repeat(32))).status).toBe(401);
    expect((await trade(code, undefined)).status).toBe(200);
    for (const bad of [null, '', 'short']) expect((await trade(code, bad)).status).toBe(400);
    const started = await call('GET', '/auth/google?back=/');
    expect(siteParams(started).get('error')).toBe('expired');
    expect(count('sign_ins')).toBe(0);
  });

  it('shows no name when the name sealed in the code was changed', async () => {
    const [mine] = (await signIn()).code.split('.');
    const [, other] = (await signIn({ given_name: 'נועם' })).code.split('.');
    expect(await (await trade(`${mine}.${other}`)).json()).toMatchObject({ name: '' });
  });

  it('refuses too many tries from one address', async () => {
    const code = `${'x'.repeat(43)}.${'y'.repeat(30)}`;
    for (let i = 0; i < PER_MINUTE.SIGN_IN_LIMITER; i++) await trade(code);
    expect((await trade(code)).status).toBe(429);
  });

  it('gives the same account to the same Google id, and another to another', async () => {
    await signIn();
    await signIn();
    await signIn({ sub: '999' });
    expect(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM users').get()).toEqual({ n: 2 });
  });

  it('refuses a state it did not give, or one used already', async () => {
    const started = await start();
    const asked = new URL(started.headers.get('Location') ?? '').searchParams;
    const state = asked.get('state');
    google({ nonce: asked.get('nonce') });
    expect(
      siteParams(await call('GET', '/auth/google/callback?code=a&state=forged')).get('error'),
    ).toBe('expired');
    expect(codeOf(await call('GET', `/auth/google/callback?code=a&state=${state}`))).toMatch(
      SIGN_IN_CODE,
    );
    expect(
      siteParams(await call('GET', `/auth/google/callback?code=a&state=${state}`)).get('error'),
    ).toBe('expired');
  });

  it.each([
    ['another audience', { aud: 'someone-else' }],
    ['another issuer', { iss: 'https://evil.example' }],
    ['an expired token', { exp: 1 }],
    ['a token of another sign-in', { nonce: 'other' }],
    ['no id', { sub: '' }],
  ])('refuses %s', async (_name, claims) => {
    const { params, code } = await signIn(claims);
    expect(params.get('error')).toBe('failed');
    expect(code).toBe('');
  });

  it('goes back to the site when the person cancels at Google', async () => {
    const started = await start('/settings');
    const state = new URL(started.headers.get('Location') ?? '').searchParams.get('state');
    const params = siteParams(
      await call('GET', `/auth/google/callback?error=access_denied&state=${state}`),
    );
    expect(params.get('error')).toBe('cancelled');
    expect(params.get('back')).toBe('/settings');
  });

  it('goes back to the site when Google does not answer, or too many begin at once', async () => {
    const begin = async () => {
      const started = await start('/join');
      return new URL(started.headers.get('Location') ?? '').searchParams.get('state') ?? '';
    };
    for (const answer of [
      () => Promise.reject(new TypeError('no network')),
      async () => new Response('down', { status: 503 }),
    ]) {
      const state = await begin();
      vi.stubGlobal('fetch', vi.fn(answer));
      const params = siteParams(await call('GET', `/auth/google/callback?code=a&state=${state}`));
      expect([params.get('error'), params.get('back')]).toEqual(['failed', '/join']);
    }
    let last = await start('/join');
    for (let k = 0; k < PER_MINUTE.SIGN_IN_LIMITER; k++) last = await start('/join');
    const params = siteParams(last);
    expect([params.get('error'), params.get('back')]).toEqual(['busy', '/join']);
  });

  it('is stopped by the admin for everyone else, and whoever is in goes on', async () => {
    const { token: mine } = await account('someone');
    const token = await admin();
    const stop = (on: boolean) =>
      call('POST', '/admin/stops', { token, body: { what: 'sign-in', stop: on } });
    expect((await stop(true)).status).toBe(200);
    const { params } = await signIn({ sub: 'someone' }, '/join');
    expect([params.get('error'), params.get('back')]).toEqual(['stopped', '/join']);
    expect(count('sign_in_codes')).toBe(0);
    expect((await call('GET', '/me', { token: mine })).status).toBe(200);
    expect((await signIn({ sub: 'owner' })).code).not.toBe('');
    await stop(false);
    expect((await signIn({ sub: 'someone' })).code).not.toBe('');
  });

  it('lands only on a path of the site', async () => {
    expect((await session({}, '//evil.example')).back).toBe('/');
  });

  it('is off, and says so, without the secret key', async () => {
    const pepper = env.ACCOUNT_PEPPER;
    env.ACCOUNT_PEPPER = 'too-short';
    try {
      expect(siteParams(await start()).get('error')).toBe('unavailable');
      expect(count('sign_ins')).toBe(0);
    } finally {
      env.ACCOUNT_PEPPER = pepper;
    }
  });

  it('is off, and says so, until the Google client is set', async () => {
    const secret = env.GOOGLE_CLIENT_SECRET;
    env.GOOGLE_CLIENT_SECRET = '';
    try {
      expect(siteParams(await start()).get('error')).toBe('unavailable');
    } finally {
      env.GOOGLE_CLIENT_SECRET = secret;
    }
  });
});

describe('an account', () => {
  it('refuses every call without a valid session', async () => {
    for (const method of ['GET', 'DELETE']) {
      expect((await call(method, '/me')).status).toBe(401);
      expect((await call(method, '/me', { token: 'x'.repeat(43) })).status).toBe(401);
    }
    const { token } = await account();
    env.DB.raw.prepare('UPDATE sessions SET expires_at = ?').run(Date.now() - 1);
    expect((await call('GET', '/me', { token })).status).toBe(401);
  });

  it('keeps how its passport looks, for every device of it and for nobody else', async () => {
    const [{ token }, onPhone, other] = [
      await session(),
      await session(),
      await session({ sub: '9' }),
    ];
    const look = async (who: string) =>
      (await (await call('GET', '/me', { token: who })).json()) as { passport: unknown };
    const [before, others] = [(await look(token)).passport, (await look(other.token)).passport];
    expect((await look(onPhone.token)).passport).toEqual(before);
    const design = PASSPORTS.of('ivory holo dice desert', '');
    const choose = (body: unknown, who?: string) =>
      call('POST', '/me/passport', { body, ...(who && { token: who }) });
    expect((await choose(design, token)).status).toBe(204);
    expect((await look(onPhone.token)).passport).toEqual(design);
    expect((await look(other.token)).passport).toEqual(others);
    expect((await choose(design)).status).toBe(401);
    for (const bad of [{}, { ...design, foil: 'tin' }, { ...design, user: 'x' }])
      expect((await choose(bad, token)).status).toBe(400);
  });

  it('signs out: the session reads nothing, and the account stays', async () => {
    const { token } = await session();
    expect((await call('DELETE', '/auth/session', { token })).status).toBe(204);
    expect((await call('GET', '/me', { token })).status).toBe(401);
    expect(count('users')).toBe(1);
  });

  it('is deleted with every session of it, and only it', async () => {
    const { token } = await session();
    const onPhone = await session();
    const other = await session({ sub: '999' });
    await signIn();
    expect((await call('DELETE', '/me', { token })).status).toBe(204);
    expect((await call('GET', '/me', { token: onPhone.token })).status).toBe(401);
    expect((await call('GET', '/me', { token: other.token })).status).toBe(200);
    expect([count('users'), count('sessions'), count('sign_in_codes')]).toEqual([1, 1, 0]);
  });

  it('leaves nothing behind: every table that refers to an account is emptied with it', () => {
    const tables = env.DB.raw
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND sql LIKE '%REFERENCES users%'",
      )
      .all()
      .map((row) => String(row.name));
    expect(tables.length).toBeGreaterThan(0);
    const code = ['me', 'friends/forget']
      .map((name) => readFileSync(`worker/src/${name}.ts`, 'utf8'))
      .join('\n');
    for (const table of tables) expect(code, table).toContain(`DELETE FROM ${table} `);
  });

  it('is marked as seen by a signed-in call, once a day', async () => {
    const { token } = await session();
    const callAt = async (last: number) => {
      env.DB.raw.prepare('UPDATE users SET last_seen_at = ?').run(last);
      await call('GET', '/me', { token });
      return Number(env.DB.raw.prepare('SELECT last_seen_at AS at FROM users').get()?.at);
    };
    const hour = 60 * 60 * 1000;
    const today = Date.now() - 23 * hour;
    expect(await callAt(today)).toBe(today);
    expect(await callAt(Date.now() - 25 * hour)).toBeGreaterThan(Date.now() - hour);
  });

  it('keeps the Google id and the token only as HMACs under the secret key', async () => {
    const { token } = await session();
    const pepper = env.ACCOUNT_PEPPER ?? '';
    const user = env.DB.raw.prepare('SELECT id FROM users').get();
    const row = env.DB.raw.prepare('SELECT token_hash AS hash FROM sessions').get();
    expect(user?.id).toBe(await hmac(pepper, 'google:1234567890'));
    expect(user?.id).not.toBe(await sha256('google:1234567890'));
    expect(row?.hash).toBe(await hmac(pepper, token));
  });
});
