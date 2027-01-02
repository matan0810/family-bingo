// The site on the owner's server, for the browser test: the real Worker (worker/src) in this
// process with its database in memory, a stand-in for Google that signs in whoever the page's
// `x-person` names, and a live connection that says "changed" as the real one does (its own test,
// on Cloudflare's engine, is tests/worker/run.mjs).
import { createServer } from 'node:http';
import { runnerImport } from 'vite';
import {
  HISTORY,
  ITEMS,
  PLAYERS,
  PLAY_AT,
  RATINGS,
  ROLE,
  SIZE,
  SUGGESTION,
  TITLE,
  cardFor,
  eventsFor,
} from '../fixtures.mjs';
import { ME, check, newPage, ready, save, serve, servers, settled, sheet } from './harness.mjs';

/** The address dist-api/ was built with (run.mjs), changed to the real one as it is served. */
export const BUILT_WITH = 'localhost:65001';

const load = async (path) => (await runnerImport(path, { logLevel: 'error' })).module;
const [{ handle }, { localEnv, googleIdToken }, { hmac }] = await Promise.all(
  ['./worker/src/app.ts', './worker/test/local.ts', './shared/hash.ts'].map(load),
);

const env = localEnv();
export const db = env.DB.raw;
/** The pages' ends of their live connections. */
const lines = new Set();
const tell = () => {
  for (const line of lines) line.send('changed');
};
env.ROOMS = {
  idFromName: (name) => name,
  get: () => ({
    fetch: async () => {
      tell();
      return new Response();
    },
  }),
};

const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url) !== 'https://oauth2.googleapis.com/token') return realFetch(url, init);
  const claims = JSON.parse(new URLSearchParams(String(init.body)).get('code'));
  return Response.json({ id_token: googleIdToken(env.GOOGLE_CLIENT_ID, claims) });
};
// One line per request is for Cloudflare's log, not for the test's.
const log = console.log;
console.log = (...args) => (/^(GET|POST|DELETE|OPTIONS)$/.test(args[0]) ? undefined : log(...args));

/** Google's own page is skipped: whoever `x-person` names agrees at once. */
function pastGoogle(location, person = 'person') {
  const asked = new URL(location).searchParams;
  const back = new URL(asked.get('redirect_uri'));
  back.searchParams.set('state', asked.get('state'));
  if (person === 'cancels') back.searchParams.set('error', 'access_denied');
  else
    back.searchParams.set(
      'code',
      JSON.stringify({ sub: person, given_name: person, nonce: asked.get('nonce') }),
    );
  return String(back);
}
const api = createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const answer = await handle(
    new Request(`http://${request.headers.host}${request.url}`, {
      method: request.method,
      headers: Object.entries(request.headers).map(([k, v]) => [k, String(v)]),
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    }),
    env,
  );
  const headers = Object.fromEntries(answer.headers);
  if (headers.location?.startsWith('https://accounts.google.com/'))
    headers.location = pastGoogle(headers.location, request.headers['x-person']);
  response.writeHead(answer.status, headers);
  response.end(Buffer.from(await answer.arrayBuffer()));
});
await new Promise((done) => api.listen(0, 'localhost', done));
servers.push(api);
const API = `localhost:${api.address().port}`;
export const SITE = await serve('dist-api', (text) => text.replaceAll(BUILT_WITH, API));
env.SITE_URL = SITE;
env.ALLOWED_ORIGINS = new URL(SITE).origin;

/** An account signed in already, as a finished sign-in leaves it; `of` tells namesakes apart. */
export async function person(name, of = '') {
  const user = await hmac(env.ACCOUNT_PEPPER, `google:${name}${of}`);
  const token = `token-of-${name}${of}`.padEnd(30, '-');
  const now = Date.now();
  db.prepare('INSERT OR IGNORE INTO users (id, created_at, last_seen_at) VALUES (?, ?, ?)').run(
    user,
    now,
    now,
  );
  db.prepare(
    'INSERT OR IGNORE INTO sessions (token_hash, user, created_at, expires_at) VALUES (?, ?, ?, ?)',
  ).run(await hmac(env.ACCOUNT_PEPPER, token), user, now, now + 3_600_000);
  return { name, token };
}
/** Makes this account the site's one admin, as the deploy does from ADMIN_USERS. */
export async function makeAdmin(who) {
  env.ADMIN_USERS = (await as(who, 'GET', '/me')).code;
}
/** A request as someone's phone would send it. */
export async function as({ token }, method, path, body, headers = {}) {
  const answer = await handle(
    new Request(`http://${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '10.0.0.9',
        ...headers,
      },
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    }),
    env,
  );
  const said = answer.status === 204 ? null : await answer.json();
  if (!answer.ok) throw new Error(`${method} ${path}: ${JSON.stringify(said)}`);
  return said;
}

/** A group of these people, the first its owner and the second an admin. */
export async function group(names, title = TITLE, of = '') {
  const people = await Promise.all(names.map((name) => person(name, of)));
  const [owner, admin] = people;
  const made = await as(owner, 'POST', '/groups', { title, name: owner.name });
  const { id } = made.group;
  owner.id = made.group.me;
  for (const one of people.slice(1)) {
    const joined = await as(
      one,
      'POST',
      `/groups/${id}/members`,
      { name: one.name, claim: false },
      { 'X-Invite': made.invite },
    );
    one.id = joined.me;
  }
  if (admin) await as(owner, 'POST', `/groups/${id}/members/${admin.id}/role`, { role: 'admin' });
  return { id, title, invite: made.invite, people, owner, admin };
}
/** Everyone writes about each of the others, and in general. */
export async function predict(g, general = 2) {
  for (const by of g.people) {
    const about = [
      ...g.people.filter((p) => p !== by).map((p) => [p.id]),
      ...Array(general).fill([]),
    ];
    for (const [k, whom] of about.entries())
      await as(by, 'POST', `/groups/${g.id}/predictions`, {
        about: whom,
        text: `prediction ${k} by ${by.name}`,
      });
  }
}
export const move = (g, from, to, size = 2) =>
  as(g.owner, 'POST', `/groups/${g.id}/phase`, {
    from,
    to,
    ...(to === 'play' && { deal: { size, win: 'full', tune: { shared: 1, stars: 1, mix: 1 } } }),
  });
export const viewOf = (g, who) => as(who, 'GET', `/groups/${g.id}`);

/** Runs one statement on the database, and reads one row. */
export const run = (sql, ...values) => db.prepare(sql).run(...values);
export const row = (sql, ...values) => db.prepare(sql).get(...values);
/** After the database was changed here: the group's devices read it again. */
export function changed(g) {
  run('UPDATE groups SET version = version + 1 WHERE id = ?', g.id);
  tell();
}

let games = 0;
/**
 * The game of tests/fixtures.mjs, in any phase, written straight to the database. `who` finds a
 * person by name, `key` a prediction's id here by its id there. `waiting` is a name whose person
 * has yet to join; `suggested` adds the suggestion, `past` the history (true, or a list like it).
 */
export async function game({
  status = 'entry',
  size = SIZE,
  win = 'full',
  ceremony = 'places',
  waiting,
  ...more
} = {}) {
  run('DELETE FROM counters');
  const others = PLAYERS.filter((p) => p !== ROLE.owner && p !== ROLE.admin);
  // Its people are its own: an account may open only so many groups.
  const of = games++;
  const g = await group([ROLE.owner, ROLE.admin, ...others], TITLE, of);
  const who = Object.fromEntries(g.people.map((p) => [p.name, p]));
  const key = (id) => `${id}_${of}`.padEnd(22, '-');
  const playing = status === 'play' || status === 'ended';
  db.exec('BEGIN');
  for (const [k, p] of PLAYERS.entries())
    run('UPDATE members SET joined_at = ? WHERE id = ?', k, who[p].id);
  if (waiting) run('UPDATE members SET user = NULL WHERE id = ?', who[waiting].id);
  for (const { id, about, author, text, at } of ITEMS) {
    run(
      'INSERT INTO predictions (id, group_id, author, text, created_at) VALUES (?, ?, ?, ?, ?)',
      ...[key(id), g.id, who[author].id, text, at],
    );
    for (const [place, p] of about.entries())
      run('INSERT INTO about VALUES (?, ?, ?)', key(id), place, who[p].id);
  }
  if (status !== 'entry')
    for (const { item, player, stars } of RATINGS)
      run('INSERT INTO ratings VALUES (?, ?, ?)', key(item), who[player].id, stars);
  if (more.suggested)
    run(
      'INSERT INTO suggestions (id, prediction, member, text, created_at) VALUES (?, ?, ?, ?, 0)',
      ...[key('s1'), key(SUGGESTION.item), who[SUGGESTION.from].id, SUGGESTION.text],
    );
  if (playing) {
    const at = new Map(eventsFor(size).map((e) => [`${e.item} ${e.player}`, e.at.seconds * 1000]));
    for (const p of PLAYERS)
      for (const [place, id] of cardFor(p, size).entries())
        run(
          'INSERT INTO cards VALUES (?, ?, ?, ?)',
          ...[who[p].id, place, key(id), at.get(`${id} ${p}`) ?? null],
        );
  }
  if (more.past)
    for (const [k, past] of (more.past === true ? HISTORY : more.past).entries())
      run(
        'INSERT INTO past_games VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ...[key(`h${k}`), g.id, past.at * 1000, past.title, past.size],
        ...[past.results, past.prophets].map((all) =>
          JSON.stringify(all.map((r) => ({ ...r, p: who[r.p].id }))),
        ),
        past.symbols,
        past.stamp,
      );
  run(
    'UPDATE groups SET status = ?, size = ?, win = ?, ceremony = ?, started_at = ? WHERE id = ?',
    ...[status, playing ? size : null, win, ceremony, playing ? PLAY_AT * 1000 : null, g.id],
  );
  db.exec('COMMIT');
  return { ...g, who, key };
}
/** What a phone keeps once a game's results were uncovered on it. */
const uncovered = (g) => ({
  'family-bingo:uncovered': JSON.stringify({ [g.id]: PLAY_AT * 1000 }),
});
/**
 * Opens that game on a phone; it is `p.game` there. `me` = whose phone, `admin` = in its
 * settings, `covered` = its results were not uncovered there yet; the rest is as in game() and visit().
 */
export async function open(
  status = 'entry',
  { me = ME, admin = false, covered = false, path, saved, ctx, ...rest } = {},
) {
  const g = await game({ status, ...rest });
  const p = await visit({
    who: g.who[me],
    group: g,
    path,
    saved: { ...(!covered && uncovered(g)), ...saved },
    ctx,
  });
  p.game = g;
  if (admin) await sheet(p);
  await settled(p);
  return p;
}
/** What someone's card holds, by the fixtures' ids, and which of it is marked. */
export const cardOf = (g, name) =>
  db
    .prepare('SELECT prediction, marked_at FROM cards WHERE member = ? ORDER BY place')
    .all(g.who[name].id)
    .map((c) => ({ id: c.prediction.split('_')[0], at: c.marked_at }));
export const statusOf = (g) => row('SELECT status, size, win FROM groups WHERE id = ?', g.id);

/** The site on a phone of its own: of someone signed in, at home or in a group's game; or of nobody. */
export async function visit({
  who = null,
  group: g = null,
  path = g ? 'game' : '',
  saved = {},
  ctx = {},
  early = null,
} = {}) {
  const page = await newPage(ctx);
  await page.context().routeWebSocket(/\/live$/, (line) => {
    lines.add(line);
    line.onClose(() => lines.delete(line));
    line.onMessage((said) => said === 'ping' && line.send('pong'));
  });
  // For settled(): a request counts until its answer was read.
  await page.addInitScript(() => {
    window.BUSY = 0;
    const real = window.fetch;
    window.fetch = async (...args) => {
      window.BUSY++;
      try {
        const answer = await real(...args);
        const body = await answer.arrayBuffer();
        const { status, headers } = answer;
        return new Response(status === 204 ? null : body, { status, headers });
      } finally {
        setTimeout(() => window.BUSY--, 0);
      }
    };
  });
  await save(page, {
    ...(who && { 'family-bingo:account': JSON.stringify({ token: who.token, name: who.name }) }),
    ...(g && { 'family-bingo:group': g.id }),
    ...saved,
  });
  const address = `${SITE}${path && `#/${path}`}`;
  // `early` holds the site's code back: the page is looked at without it.
  if (early) {
    await early(page);
    await page.goto(address, { waitUntil: 'commit' });
    return page;
  }
  await page.goto(address);
  await ready(page);
  return page;
}
export const inviteTo = (g) => `join/${g.id}/${g.invite}`;
export const stage = (p) => p.getAttribute('#app', 'data-stage');
export const checkStage = async (name, p, wanted) => {
  await p.waitForSelector(`#app[data-stage="${wanted}"]`).catch(() => undefined);
  check(name, (await stage(p)) === wanted, await stage(p));
};
