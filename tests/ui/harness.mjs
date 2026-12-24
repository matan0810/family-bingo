// Browser test harness: serves the two builds, starts Chromium, and gives the scenarios their helpers (open a
// page with a fixture, read what it wrote, check). run.mjs runs the scenarios in scenarios/.
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { chromium, devices } from 'playwright';
import { ME_UID, NEW_ITEMS, ROLE, aboutOf } from '../fixtures.mjs';
import { HOMEPAGE } from '../source.mjs';

const CHROMIUM = ['/opt/pw-browsers/chromium', process.env.CHROMIUM_PATH].find(
  (p) => p && existsSync(p),
);
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

/** The site as GitHub Pages serves it, at its own path. */
const BASE = `${new URL(HOMEPAGE).pathname}/`;
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};
export const servers = [];
/** Serves a build; `change` is made to its text on the way. */
export async function serve(dir, change = (text) => text) {
  const root = new URL(`../../${dir}/`, import.meta.url).pathname;
  if (!existsSync(join(root, 'index.html'))) throw new Error(`${dir}/ is not built`);
  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    const file = join(root, normalize(pathname.slice(BASE.length) || 'index.html'));
    if (!pathname.startsWith(BASE) || !file.startsWith(root) || !existsSync(file))
      return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    const text = /\.(html|js)$/.test(file);
    return res.end(text ? change(readFileSync(file, 'utf8')) : readFileSync(file));
  });
  await new Promise((done) => server.listen(0, done));
  servers.push(server);
  return `http://localhost:${server.address().port}${BASE}`;
}
/** The site on invented data (`npm run e2e` builds it), and the build that ships. */
export const MOCKED = await serve('dist-mock');
export const SHIPPED = await serve('dist');

export const browser = await chromium.launch(CHROMIUM ? { executablePath: CHROMIUM } : {});
let pass = 0;
let fail = 0;
export const check = (name, ok, got) => {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : `  (got: ${JSON.stringify(got)})`}`);
};
/** One that throws (e.g. an element never shows up) counts as one failure; the run goes on. */
export async function scenario(fn) {
  try {
    await fn();
  } catch (e) {
    check(`scenario crashed: ${e.message.split('\n').slice(0, 4).join(' | ')}`, false);
  }
}
export async function finish() {
  await browser.close();
  for (const server of servers) server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

// ---- the page ----
export { devices };
export const ME = ROLE.founder; // the device under test

/** Everything the stand-in server had to say has come, and the page has painted it. */
export async function settled(page) {
  await page.waitForFunction(() => !window.BUSY);
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
}
/** The game's first screen stands. */
export async function ready(page) {
  await page.waitForSelector('#app:not([data-stage="load"])');
  await settled(page);
}

/** A page in a context of its own. Whatever goes wrong in it is kept in `errors`. */
export async function newPage(options = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: 'he-IL',
    // no service worker by default: offline.mjs is about it
    serviceWorkers: 'block',
    ...options,
  });
  // A broken step fails in seconds, not after half a minute.
  context.setDefaultTimeout(10_000);
  const page = await context.newPage();
  page.errors = [];
  page.dialogs = [];
  await context.exposeFunction('__blocked', (what) => page.errors.push(`blocked: ${what}`));
  await context.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (e) =>
      window.__blocked(`${e.violatedDirective} ${e.blockedURI}`),
    ),
  );
  page.on('pageerror', (e) => page.errors.push(e.message));
  // what the error screen caught (ErrorBoundary.tsx)
  page.on('console', (m) => {
    if (m.type() === 'error' && m.text().startsWith('Unexpected render error'))
      page.errors.push(m.text().split('\n')[0]);
  });
  // prompts get page.promptAnswer; page.refuse = true answers the next confirm with "cancel"
  page.on('dialog', (d) => {
    page.dialogs.push(d.message());
    if (d.type() === 'prompt') return d.accept(page.promptAnswer ?? '');
    if (!page.refuse) return d.accept();
    page.refuse = false;
    return d.dismiss();
  });
  return page;
}

/** Saves values on the device before the site's first look at them. */
export const save = (page, values) =>
  page.addInitScript((values) => {
    // Once: what the page saves stays over a reload.
    if (sessionStorage.getItem('init')) return;
    sessionStorage.setItem('init', '1');
    for (const [name, value] of Object.entries(values)) localStorage.setItem(name, value);
  }, values);

/**
 * Opens the game on a fixture (mock.js). `me` = the player saved on the device (null = none); the
 * welcome screen counts as seen unless welcome: true; admin: true = on the admin tab.
 */
export async function open(
  query = '',
  { me = ME, admin = false, welcome = false, saved = {}, path = '', ctx = {} } = {},
) {
  const page = await newPage(ctx);
  await save(page, {
    ...(!welcome && { 'family-bingo:welcomed': '1' }),
    ...(me && { 'family-bingo:me': me }),
    ...saved,
  });
  await page.goto(`${MOCKED}?${query}${path && `#/${path}`}`);
  await ready(page);
  if (admin) await sheet(page, 'admin');
  return page;
}
export const done = async (p) => {
  check('no page errors', !p.errors.length, p.errors);
  await p.context().close();
};

export const isOpen = (p, id) => p.evaluate((id) => document.getElementById(id).open, id);
/** The settings sheet (⚙️ by the name), on one of its tabs: me, admin (admins) or game (founders). */
export async function sheet(p, tab = 'me') {
  if (!(await isOpen(p, 'setDlg'))) await p.click('#who');
  if (await p.isVisible(`[data-tab="${tab}"]`)) await p.click(`[data-tab="${tab}"]`);
  await settled(p);
}
export const closeSheet = async (p) => {
  await p.click('#setDlg .dlg-head .x');
  await settled(p);
};
/** An option of a choice, by its place. */
export const choice = (name, k) => `[data-choice="${name}:${k}"]`;
export const chip = (value, name = 'about') =>
  `label.chip:has(input[name=${name}]${name === 'general' ? '' : `[value="${value}"]`})`;
/** Marking = tapping the cell (it opens) and then "זה קרה!" (or "ביטול הסימון"). */
export const mark = async (p, selector) => {
  await p.click(selector);
  await p.click('#cellMark');
  await settled(p);
};
export const noOverflow = (p) =>
  p.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 0);
/** What axe-core finds: contrast, names, roles, headings, landmarks. */
export async function axe(page) {
  // Run by the test tool, not by the page: the page's policy allows no such script.
  await page.evaluate(`${AXE};0`);
  return page.evaluate(async () => {
    const { violations } = await window.axe.run(document, { resultTypes: ['violations'] });
    return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  });
}

// ---- what the page wrote (mock.js) ----
export const writes = (p) => p.evaluate(() => window.W ?? []);
export const batchOps = (p) => p.evaluate(() => (window.B ?? []).flat());
export const lastBatch = (p) => p.evaluate(() => (window.B ?? []).at(-1));
/** Picking a name = one batch: players/{name} = {uid} and members/{uid}.name */
export const picked = async (p, name) => {
  const ops = await batchOps(p);
  const wrote = (ref, ok) => ops.some(([op, r, d]) => op === 'set' && r === ref && ok(d));
  return (
    wrote(`players/${name}`, (d) => d.uid === ME_UID) &&
    wrote(`members/${ME_UID}`, (d) => d.name === name)
  );
};
/** A mark is one batch: marks/{me} and its journal entry events/{item}_{me} */
export const markOp = (b) => b?.find(([op, r]) => op === 'set' && r.startsWith('marks/'));
export const eventOp = (b) => b?.find(([, r]) => r.startsWith('events/'));

// ---- the fixtures ----
/** How the app names the people of a prediction: the subject, then who else is involved. */
export const whoName = (i) => {
  const [subject, ...others] = aboutOf(i);
  if (!subject) return 'כללי';
  if (!others.length) return subject;
  return `${subject} (עם ${new Intl.ListFormat('he', { type: 'conjunction' }).format(others)})`;
};
export const general = NEW_ITEMS.find((i) => !aboutOf(i).length);
export const group = NEW_ITEMS.find((i) => aboutOf(i).length > 1 && !aboutOf(i).includes(ME));
export const typed = 'typed prediction';
export const without = (list, x) => list.filter((y) => y !== x);
