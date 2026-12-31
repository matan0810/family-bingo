import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ERROR_BODY_MAX } from '../../shared/errorReport';
import { account, admin, call, env } from './client';

describe('the server', () => {
  it('answers on its health address only with its database', async () => {
    expect(await (await call('GET', '/health')).json()).toEqual({ ok: true });
    env.DB.raw.exec('DROP TABLE sign_ins');
    const down = await call('GET', '/health');
    expect(down.status).toBe(500);
    expect(await down.json()).toEqual({ error: 'Something went wrong' });
  });

  it('refuses an address or a method it does not know', async () => {
    expect((await call('GET', '/other')).status).toBe(404);
    expect((await call('GET', '/admin/errors/1/2')).status).toBe(404);
    expect((await call('GET', '/uses')).status).toBe(405);
  });

  it('allows the site, and no other origin', async () => {
    const mine = await call('OPTIONS', '/me', { origin: 'https://matan0810.github.io' });
    expect(mine.headers.get('Access-Control-Allow-Origin')).toBe('https://matan0810.github.io');
    expect(mine.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
    expect(mine.headers.get('Access-Control-Allow-Methods')).toContain('DELETE');
    const other = await call('OPTIONS', '/me', { origin: 'https://evil.example' });
    expect(other.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('refuses a body that is too big or is not JSON', async () => {
    const big = { body: 'x'.repeat(ERROR_BODY_MAX + 1) };
    expect((await call('POST', '/errors', big)).status).toBe(413);
    expect((await call('POST', '/errors', { body: '{' })).status).toBe(400);
    // What any page may send with no question asked first, such as a form, is not JSON.
    expect((await call('POST', '/errors', { body: '{}', type: 'text/plain' })).status).toBe(415);
  });
});

describe('the admin addresses', () => {
  it.each([
    ['GET', '/admin'],
    ['POST', '/admin/message', { he: 'x', days: 1 }],
    ['POST', '/admin/stops', { what: 'games', stop: true }],
    ['DELETE', '/admin/message'],
    ['DELETE', '/admin/errors/1'],
    ['DELETE', '/admin/reports/1'],
  ])(
    '%s %s refuses a guest and an account that is not an admin',
    async (method, path, body?: object) => {
      expect((await call(method, path, { body })).status).toBe(401);
      const { token } = await account();
      expect((await call(method, path, { token, body })).status).toBe(403);
      expect([200, 204]).toContain(
        (await call(method, path, { token: await admin(), body })).status,
      );
    },
  );

  it('tells an account its code, and whether it is an admin', async () => {
    const { token } = await account();
    const code = expect.stringMatching(/^[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}$/);
    expect(await (await call('GET', '/me', { token })).json()).toMatchObject({
      code,
      admin: false,
    });
    const mine = await (await call('GET', '/me', { token: await admin() })).json();
    expect(mine).toMatchObject({ code, admin: true });
  });
});

it('is set up for this project: wrangler.jsonc agrees with package.json', () => {
  const pkg: { name: string; homepage: string } = JSON.parse(readFileSync('package.json', 'utf8'));
  const config = readFileSync('worker/wrangler.jsonc', 'utf8');
  const value = (key: string) => new RegExp(`"${key}": "([^"]*)"`).exec(config)?.[1];
  expect(value('name')).toBe(`${pkg.name}-api`);
  expect(value('database_name')).toBe(pkg.name);
  expect(value('SITE_URL')).toBe(`${pkg.homepage.replace(/\/$/, '')}/`);
  expect(value('ALLOWED_ORIGINS')?.split(',')).toContain(new URL(pkg.homepage).origin);
});
