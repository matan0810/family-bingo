// The site on the owner's server, for the browser test: the real Worker (worker/src) in this
// process with its database in memory, a stand-in for Google that signs in whoever the page's
// `x-person` names, and a live connection that says "changed" as the real one does (its own test,
// on Cloudflare's engine, is tests/worker/run.mjs).
import { createServer } from 'node:http';
import { runnerImport } from 'vite';
import { TITLE } from '../fixtures.mjs';
import { check, newPage, ready, save, serve, servers } from './harness.mjs';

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
env.ROOMS = {
  idFromName: (name) => name,
  get: () => ({
    fetch: async () => {
      for (const line of lines) line.send('changed');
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

/** An account signed in already, as a finished sign-in leaves it. */
export async function person(name) {
  const user = await hmac(env.ACCOUNT_PEPPER, `google:${name}`);
  const token = `token-of-${name}`.padEnd(30, '-');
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
export async function group(names, title = TITLE) {
  const people = await Promise.all(names.map(person));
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

/** The site on a phone of its own: of someone signed in, in a group or not; or of nobody. */
export async function visit({ who = null, group: g = null, path = '', saved = {}, ctx = {} } = {}) {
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
  await page.goto(`${SITE}${path && `#/${path}`}`);
  await ready(page);
  return page;
}
export const inviteTo = (g) => `join/${g.id}/${g.invite}`;
export const stage = (p) => p.getAttribute('#app', 'data-stage');
export const checkStage = async (name, p, wanted) => {
  await p.waitForSelector(`#app[data-stage="${wanted}"]`).catch(() => undefined);
  check(name, (await stage(p)) === wanted, await stage(p));
};
