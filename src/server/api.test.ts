import { afterEach, describe, expect, it, vi } from 'vitest';

/** The account on the device, as the page sees it now. */
const now = vi.hoisted(() => ({ account: null as { token: string; name: string } | null }));
vi.mock('./session', () => ({
  readAccount: () => now.account,
  saveAccount: (next: typeof now.account) => {
    now.account = next;
  },
}));
const { call, callFor } = await import('./api');
const asItIs = (body: unknown) => body;

const of = (token: string) => ({ token, name: token });
/** The server answers so, once this happened here. */
const answers = (status: number, meanwhile: () => void = () => undefined) =>
  vi.stubGlobal('fetch', () => {
    meanwhile();
    return Promise.resolve(Response.json({ told: true }, { status }));
  });
vi.stubGlobal('__API_ORIGIN__', 'https://api.test');
afterEach(() => {
  now.account = null;
});

describe('an answer of the server', () => {
  it('is for whoever asked, and for nobody who came or went meanwhile', async () => {
    now.account = of('one');
    answers(200);
    expect(await callFor(asItIs, 'GET', '/groups')).toEqual({ ok: true, body: { told: true } });
    for (const next of [null, of('two')]) {
      now.account = of('one');
      answers(200, () => (now.account = next));
      expect(await callFor(asItIs, 'GET', '/groups')).toEqual({ ok: false, why: 'out' });
    }
  });

  it('comes to a nameless call whoever is here', async () => {
    answers(200, () => (now.account = of('two')));
    expect((await callFor(asItIs, 'POST', '/used', { nameless: true })).ok).toBe(true);
  });

  it('that something was done is told even so: an account deleted is not “nothing was deleted”', async () => {
    now.account = of('one');
    answers(200, () => (now.account = null));
    expect((await call('DELETE', '/me')).ok).toBe(true);
  });

  it('that the session is over signs out its own account alone', async () => {
    now.account = of('one');
    answers(401);
    await call('GET', '/groups');
    expect(now.account).toBeNull();
    now.account = of('one');
    answers(401, () => (now.account = of('two')));
    await call('GET', '/groups');
    expect(now.account).toEqual(of('two'));
  });
});
