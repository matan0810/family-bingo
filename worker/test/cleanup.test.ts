import { describe, expect, it } from 'vitest';
import { accountCode } from '../../shared/account';
import { ERROR_KEEP_DAYS } from '../../shared/errorReport';
import { utcDay } from '../../shared/time';
import { USE_KEEP_DAYS } from '../../shared/usage';
import { cleanUp, IDLE_ACCOUNT_MS } from '../src/cleanup';
import { env } from './client';

const NOW = Date.UTC(2027, 0, 1);
const DAY = 24 * 60 * 60 * 1000;
const run = (query: string, ...values: (string | number)[]) =>
  env.DB.raw.prepare(query).run(...values);
const ids = (query: string) =>
  env.DB.raw
    .prepare(query)
    .all()
    .map((r) => Object.values(r)[0]);

describe('the scheduled clean-up', () => {
  it(`deletes an error ${ERROR_KEEP_DAYS} days after it was first met`, async () => {
    const add = (message: string, first: number) =>
      run(
        `INSERT INTO errors (version, message, file, at, screen, browsers, crash, devices, first_at, last_at)
           VALUES ('1.0.0', ?, 'a.js', '1:1', 'home', 'Other · Other', 0, 1, ?, ?)`,
        message,
        first,
        NOW,
      );
    add('old', NOW - ERROR_KEEP_DAYS * DAY - 1);
    add('new', NOW - ERROR_KEEP_DAYS * DAY + 1);
    await cleanUp(env, NOW);
    expect(ids('SELECT message FROM errors')).toEqual(['new']);
  });

  it(`deletes a day's use after ${USE_KEEP_DAYS} days`, async () => {
    for (const days of [USE_KEEP_DAYS + 1, USE_KEEP_DAYS])
      run("INSERT INTO uses VALUES (?, 'visit', 1)", utcDay(NOW - days * DAY));
    await cleanUp(env, NOW);
    expect(ids('SELECT day FROM uses')).toEqual([utcDay(NOW - USE_KEEP_DAYS * DAY)]);
  });

  it('deletes rate-limit counters once their window is over', async () => {
    run('INSERT INTO counters (key, until, count) VALUES (?,?,1)', 'spent', NOW - 1);
    run('INSERT INTO counters (key, until, count) VALUES (?,?,1)', 'live', NOW + 1);
    await cleanUp(env, NOW);
    expect(ids('SELECT key FROM counters')).toEqual(['live']);
  });

  it('deletes expired sessions, sign-ins left unfinished and codes left unused', async () => {
    run('INSERT INTO users (id, created_at, last_seen_at) VALUES (?,?,?)', 'u', NOW, NOW);
    run('INSERT INTO sessions VALUES (?,?,?,?)', 'expired', 'u', 0, NOW - 1);
    run('INSERT INTO sessions VALUES (?,?,?,?)', 'valid', 'u', 0, NOW + 1);
    run(
      'INSERT INTO sign_ins (state_hash, verifier, back, device, created_at) VALUES (?,?,?,?,?)',
      'stale',
      'v',
      '/',
      'd',
      NOW - 11 * 60 * 1000,
    );
    run(
      'INSERT INTO sign_ins (state_hash, verifier, back, device, created_at) VALUES (?,?,?,?,?)',
      'fresh',
      'v',
      '/',
      'd',
      NOW - 60 * 1000,
    );
    run(
      'INSERT INTO sign_in_codes VALUES (?,?,?,?,?)',
      'unused',
      'u',
      '/',
      'd',
      NOW - 3 * 60 * 1000,
    );
    run('INSERT INTO sign_in_codes VALUES (?,?,?,?,?)', 'new', 'u', '/', 'd', NOW - 60 * 1000);
    await cleanUp(env, NOW);
    expect(ids('SELECT code_hash FROM sign_in_codes')).toEqual(['new']);
    expect(ids('SELECT token_hash FROM sessions')).toEqual(['valid']);
    expect(ids('SELECT state_hash FROM sign_ins')).toEqual(['fresh']);
  });

  it('deletes an account idle for 8 years with all it holds, and keeps an active one and an admin’s', async () => {
    expect(IDLE_ACCOUNT_MS).toBe(Date.UTC(2027, 0, 1) - Date.UTC(2019, 0, 1));
    const admin = 'ad'.repeat(32);
    for (const [id, seen] of [
      ['idle', NOW - IDLE_ACCOUNT_MS - 1],
      ['active', NOW - IDLE_ACCOUNT_MS + DAY],
      [admin, NOW - IDLE_ACCOUNT_MS - 1],
    ] as const) {
      run('INSERT INTO users (id, created_at, last_seen_at) VALUES (?,?,?)', id, 0, seen);
      run('INSERT INTO sessions VALUES (?,?,?,?)', `t-${id}`, id, 0, NOW + DAY);
      run('INSERT INTO sign_in_codes VALUES (?,?,?,?,?)', `c-${id}`, id, '/', 'd', NOW);
    }
    await cleanUp({ ...env, ADMIN_USERS: accountCode(admin) }, NOW);
    expect(ids('SELECT id FROM users ORDER BY id')).toEqual(['active', admin]);
    expect(ids('SELECT user FROM sessions ORDER BY user')).toEqual(['active', admin]);
    expect(ids('SELECT user FROM sign_in_codes ORDER BY user')).toEqual(['active', admin]);
  });
});
