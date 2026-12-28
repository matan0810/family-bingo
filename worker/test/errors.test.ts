import { describe, expect, it } from 'vitest';
import { parseAdminOverview } from '../../shared/admin';
import { ERROR_BROWSERS_MAX, ERRORS_PER_DAY } from '../../shared/errorReport';
import { PER_MINUTE } from '../../shared/limits';
import { admin, call, env } from './client';

const error = {
  message: 'TypeError: x is not a function',
  file: 'main-A1.js',
  at: '1:20',
  screen: 'home',
  version: '1.21.0',
  browser: 'Chrome 140 · Android',
  crash: false,
};
const send = (more: object = {}, from?: string) =>
  call('POST', '/errors', { body: { ...error, ...more }, from });
const overview = async () => {
  const token = await admin();
  const answer = await call('GET', '/admin', { token });
  return { token, errors: parseAdminOverview(await answer.json())?.errors ?? [] };
};

describe('errors from devices', () => {
  it('counts the same error in one row, with every browser it was met in', async () => {
    expect((await send()).status).toBe(201);
    await send({ at: '9:9', screen: 'settings' });
    await send({ browser: 'Safari 18 · iOS', crash: true });
    await send({ browser: 'Chrome 14 · Android' });
    const { errors } = await overview();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({
      message: error.message,
      at: '1:20',
      screen: 'home',
      crash: true,
      devices: 4,
      browsers: 'Chrome 140 · Android, Safari 18 · iOS, Chrome 14 · Android',
    });
  });

  it('keeps another version, message or file apart', async () => {
    await send();
    await send({ version: '1.22.0' });
    await send({ message: 'TypeError: y is not a function' });
    await send({ file: 'Settings-B2.js' });
    expect((await overview()).errors).toHaveLength(4);
  });

  it('keeps the browsers short however many there are', async () => {
    for (let i = 0; i < 60; i++)
      await send({ browser: `Chrome ${100 + i} · Android` }, `10.0.1.${i}`);
    const { errors } = await overview();
    expect(errors[0]?.devices).toBe(60);
    expect(errors[0]?.browsers.length).toBeLessThan(ERROR_BROWSERS_MAX + 60);
  });

  it('cleans the message whatever was sent, and keeps nothing of the sender', async () => {
    await send({ message: 'Error: "my words" me@example.com' }, '203.0.113.7');
    const rows = JSON.stringify(env.DB.raw.prepare('SELECT * FROM errors').all());
    expect(rows).toContain('Error: …');
    expect(rows).not.toMatch(/my words|example|203\.0/);
  });

  it('refuses anything that is not an error', async () => {
    for (const bad of [{ file: 'x' }, { other: 1 }, { message: 'x'.repeat(3000) }])
      expect([400, 413]).toContain((await send(bad)).status);
    expect((await overview()).errors).toEqual([]);
  });

  it(`takes ${PER_MINUTE.ERROR_LIMITER} a minute from an address, ${ERRORS_PER_DAY} a day from all`, async () => {
    for (let i = 0; i < PER_MINUTE.ERROR_LIMITER; i++) expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(429);
    env.DB.raw.prepare("UPDATE counters SET count = ? WHERE key = 'errors'").run(ERRORS_PER_DAY);
    expect((await send({}, '10.0.0.9')).status).toBe(429);
  });

  it('is deleted by the admin, and comes back when met again', async () => {
    await send();
    const { token, errors } = await overview();
    const path = `/admin/errors/${errors[0]?.id}`;
    expect((await call('DELETE', path, { token })).status).toBe(204);
    expect((await call('DELETE', '/admin/errors/x', { token })).status).toBe(404);
    await send();
    expect(env.DB.raw.prepare('SELECT devices FROM errors').all()).toEqual([{ devices: 1 }]);
  });
});
