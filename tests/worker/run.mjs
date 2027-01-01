// The Worker on Cloudflare's own engine (workerd), with a local D1 and a local Durable Object:
// a whole game by a family, each with an open live connection. The unit tests check the rules
// on Node's SQLite; this checks what only the real engine can: the migrations and the queries as
// D1 runs them, and the sockets. Nothing here reaches Cloudflare.
//
//   npm run worker:test

import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { PER_MINUTE } from '../../shared/limits.ts';
import { NEWS, PLAYERS, TITLE } from '../fixtures.mjs';

const CONFIG = 'worker/wrangler.jsonc';
const PEPPER = 'local-pepper-0123456789abcdef0123456789';
const ORIGIN = 'https://matan0810.github.io';
const FAMILY = PLAYERS.slice(0, 4);
const SIZE = 2;

const dir = await mkdtemp(join(tmpdir(), 'worker-'));
const wrangler = (...args) =>
  spawn('node_modules/.bin/wrangler', [...args, '--config', CONFIG, '--persist-to', dir], {
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
const output = (child) => {
  let text = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (part) => (text += part));
  return () => text;
};
async function finish(...args) {
  const child = wrangler(...args);
  const said = output(child);
  const code = await new Promise((done) => child.on('close', done));
  if (code !== 0) throw new Error(`wrangler ${args.join(' ')}\n${said()}`);
}
const freePort = () =>
  new Promise((done) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });

let passed = 0;
function check(name, ok, why = '') {
  if (!ok) throw new Error(`${name} ${why}`);
  passed++;
  console.log(`  ok  ${name}`);
}

const tokenOf = (name) => `token-of-${name}`.padEnd(24, '-');
const keyed = (text) => createHmac('sha256', PEPPER).update(text).digest('hex');

/** The accounts, signed in, as finished sign-ins leave them. */
async function seed() {
  const now = Date.now();
  const rows = FAMILY.map((name) => ({
    user: keyed(`google:${name}`),
    hash: keyed(tokenOf(name)),
  }));
  const file = join(dir, 'seed.sql');
  await writeFile(
    file,
    rows
      .map(
        ({
          user,
          hash,
        }) => `INSERT INTO users (id, created_at, last_seen_at) VALUES ('${user}', ${now}, ${now});
INSERT INTO sessions VALUES ('${hash}', '${user}', ${now}, ${now + 3_600_000});`,
      )
      .join('\n'),
  );
  await finish('d1', 'execute', 'DB', '--local', '--file', file);
}

let base = '';
async function call(name, method, path, body, headers = {}) {
  const answer = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenOf(name)}`,
      Origin: ORIGIN,
      ...headers,
    },
    body: body && JSON.stringify(body),
  });
  const text = await answer.text();
  return { status: answer.status, body: text && JSON.parse(text) };
}
async function ask(...args) {
  const { status, body } = await call(...args);
  if (status >= 300) throw new Error(`${args.slice(0, 3).join(' ')}: ${status} ${body.error}`);
  return body;
}

/** An open connection, which counts what it hears. */
async function follow(name, group) {
  const { ticket } = await ask(name, 'POST', `/groups/${group}/live`, {});
  const socket = new WebSocket(`${base.replace('http', 'ws')}/groups/${group}/live`, {
    protocols: ['family-bingo', ticket],
    headers: { Origin: ORIGIN },
  });
  const heard = [];
  socket.addEventListener('message', ({ data }) => heard.push(data));
  const closed = new Promise((done) => socket.addEventListener('close', ({ code }) => done(code)));
  await new Promise((done, fail) => {
    socket.addEventListener('open', done);
    socket.addEventListener('error', () => fail(new Error(`${name} could not connect`)));
  });
  return { socket, heard, closed, protocol: socket.protocol };
}
async function until(what, test) {
  const end = Date.now() + 10_000;
  while (!test()) {
    if (Date.now() > end) throw new Error(`Never came: ${what}`);
    await sleep(20);
  }
}

async function game() {
  const [owner, admin, third, leaver] = FAMILY;
  check('it answers, with its database', (await call(owner, 'GET', '/health')).body.ok === true);
  const { invite, group } = await ask(owner, 'POST', '/groups', { title: TITLE, name: owner });
  const g = `/groups/${group.id}`;
  const ids = { [owner]: group.me };
  for (const name of FAMILY.slice(1))
    ids[name] = (
      await ask(name, 'POST', `${g}/members`, { name, claim: false }, { 'X-Invite': invite })
    ).me;
  await ask(owner, 'POST', `${g}/members/${ids[admin]}/role`, { role: 'admin' });
  check(
    'a name is given once',
    (await call(owner, 'GET', g)).body.members.length === FAMILY.length,
  );

  const lines = {};
  for (const name of FAMILY) lines[name] = await follow(name, group.id);
  check(
    'everyone is connected',
    FAMILY.every((n) => lines[n].protocol === 'family-bingo'),
  );
  const refused = await follow(owner, `${group.id.slice(0, -1)}x`).then(
    () => false,
    () => true,
  );
  check('a group that is not theirs refuses', refused);

  await ask(owner, 'POST', `${g}/predictions`, { about: [ids[admin]], text: 'heard by all' });
  await until('the change', () => FAMILY.every((n) => lines[n].heard.length === 1));
  check(
    'a change is told to all, without what it was',
    FAMILY.every((n) => lines[n].heard[0] === 'changed'),
  );
  lines[third].socket.send('ping');
  await until('the answer', () => lines[third].heard.includes('pong'));
  check('a device can ask whether the line stands', true);

  for (const name of FAMILY)
    for (let k = 0; k < 6; k++) {
      const others = FAMILY.filter((other) => other !== name);
      const about = k < 3 ? [ids[others[k]]] : [];
      await ask(name, 'POST', `${g}/predictions`, { about, text: `${name} ${k}` });
    }
  await ask(owner, 'POST', `${g}/phase`, { from: 'entry', to: 'rate' });
  const { rating, predictions } = await ask(admin, 'GET', g);
  const [first] = predictions.filter((p) => p.author !== ids[admin]);
  await ask(admin, 'POST', `${g}/predictions/${first.id}/stars`, { stars: 3 });
  await ask(admin, 'POST', `${g}/predictions/${first.id}/suggestion`, { text: 'better' });
  check('the raters rate', rating.progress.length === 2);

  const deal = { size: SIZE, win: 'full', tune: { shared: 1, stars: 1, mix: 1 } };
  await ask(owner, 'POST', `${g}/phase`, { from: 'rate', to: 'play', deal });
  const late = await call(admin, 'POST', `${g}/predictions/${first.id}/stars`, { stars: 1 });
  check('a phase that has passed is refused', late.body.code === 'wrong-phase');
  for (const id of (await ask(owner, 'GET', g)).play.card)
    await ask(owner, 'POST', `${g}/predictions/${id}/mark`, { on: true });
  const { play } = await ask(third, 'GET', g);
  check(
    'a full card is seen by all',
    play.scores.some((s) => s.member === ids[owner] && s.fullAt),
  );

  // Of all these at once, exactly one goes through: the engine itself refuses the others.
  const ends = await Promise.all(
    FAMILY.slice(0, 2).flatMap((name) =>
      Array.from({ length: 3 }, () =>
        call(name, 'POST', `${g}/phase`, { from: 'play', to: 'ended' }),
      ),
    ),
  );
  check('a game ends once', ends.filter((e) => e.status === 200).length === 1);
  const over = await ask(third, 'GET', g);
  check('its result is kept once', over.history.length === 1 && !!over.reveal);

  const next = await ask(owner, 'POST', '/groups', {
    title: TITLE,
    name: owner,
    invite: [ids[admin], ids[third]],
  });
  // Two requests at the same moment, on the real database: one friendship.
  for (const [name, emoji] of [
    [admin, '🦊'],
    [third, '🐼'],
  ])
    await ask(name, 'POST', '/friends/card', { name, emoji });
  const both = [
    [admin, ids[third]],
    [third, ids[admin]],
  ];
  await Promise.all(
    both.map(([name, person]) => ask(name, 'POST', '/friends/requests', { person })),
  );
  check(
    'two who ask each other at once are friends, once',
    (await ask(admin, 'GET', '/friends')).friends.map((p) => p.name).join() === third &&
      (await ask(third, 'GET', '/friends')).friends.map((p) => p.name).join() === admin,
  );
  const [mine] = await ask(third, 'GET', '/invitations');
  check('whoever I played with is invited to another', mine.group === next.group.id);
  check(
    '…and comes in by the name that waits',
    (await ask(third, 'POST', `/invitations/${mine.id}`, {})).me === mine.id,
  );

  check('one leaves', (await call(leaver, 'DELETE', `${g}/members/me`)).status === 204);
  check('and hears no more', (await lines[leaver].closed) === 4001);
  const gone = await call(owner, 'DELETE', g, { confirm: TITLE });
  check('the group is deleted', gone.status === 204);
  check('for everyone', (await call(admin, 'GET', g)).status === 404);
  for (const name of FAMILY) lines[name].socket.close();
}

/** What only D1 can tell the site's admin: the database's size. */
async function site() {
  const [admin, other] = FAMILY;
  const { message, health } = await ask(admin, 'POST', '/admin/message', { he: NEWS.he, days: 1 });
  check('the admin tells everyone', message.he === NEWS.he, message);
  check('…who read it', (await ask(other, 'GET', '/site')).message.he === NEWS.he);
  check('…and reads the size of the database', health.bytes > 0, health.bytes);
  check('…and that nothing failed', health.failures.length === 0, JSON.stringify(health.failures));
  check('nobody else is the admin', (await call(other, 'GET', '/admin')).status === 403);
}

/** Cloudflare's own rate limiter, as wrangler.jsonc sets it. */
async function flood() {
  const [name] = FAMILY;
  const statuses = await Promise.all(
    Array.from({ length: PER_MINUTE.INVITE_LIMITER + 20 }, () =>
      call(name, 'GET', '/groups/x/invite').then(({ status }) => status),
    ),
  );
  check(
    'a flood of invites is refused',
    statuses.includes(403) && statuses.includes(429),
    statuses,
  );
}

let server;
let failed = false;
let said = () => '';
try {
  await finish('d1', 'migrations', 'apply', 'DB', '--local');
  await seed();
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  const code = keyed(`google:${FAMILY[0]}`).slice(0, 12).match(/.{4}/g).join('-');
  const vars = ['--var', `ACCOUNT_PEPPER:${PEPPER}`, '--var', `ADMIN_USERS:${code}`];
  server = wrangler('dev', '--local', '--port', `${port}`, ...vars);
  said = output(server);
  const end = Date.now() + 60_000;
  while (
    !(await fetch(`${base}/health`)
      .then((r) => r.ok)
      .catch(() => false))
  ) {
    if (Date.now() > end) throw new Error('The Worker did not start');
    await sleep(200);
  }
  await game();
  await site();
  await flood();
  console.log(`${passed} passed`);
} catch (error) {
  failed = true;
  console.error(`FAIL ${error.message}\n${said().slice(-3000)}`);
} finally {
  // wrangler runs the engine as a child: the whole group goes.
  if (server?.pid) process.kill(-server.pid, 'SIGTERM');
  await sleep(300);
  await rm(dir, { recursive: true, force: true, maxRetries: 5 });
}
process.exit(failed ? 1 : 0);
