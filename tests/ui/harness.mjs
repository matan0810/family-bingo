// Browser test harness: serves the builds, starts Chromium, and gives the scenarios their helpers.
// run.mjs runs the scenarios in scenarios/; server.mjs opens the site on a game.
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { chromium, devices } from 'playwright';
import { NEW_ITEMS, PRIVACY, ROLE } from '../fixtures.mjs';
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
  '.svg': 'image/svg+xml',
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
    // The owner's sites share it: beside this one, not in it.
    if (pathname === '/privacy.html')
      return res.writeHead(200, { 'content-type': 'text/html' }).end(PRIVACY.html);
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
/** The build that ships; server.mjs serves the one that speaks to the test's own server. */
export const SHIPPED = await serve('dist');

export const browser = await chromium.launch({
  ...(CHROMIUM && { executablePath: CHROMIUM }),
  // Nothing outside this machine is reached, not even by a connection the browser opens early.
  args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'],
});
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
export const ME = ROLE.owner; // the one the test plays as

/** Everything the stand-in server had to say has come, and the page has painted it. */
export async function settled(page) {
  await page.waitForFunction(
    () => !window.BUSY && !document.querySelector('.asked:not([data-left])'),
  );
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
}
/** The game's first screen stands. */
export async function ready(page) {
  await page.waitForSelector('#app:not([data-stage="load"])');
  // The windows' code comes after the first screen (src/load/LateDialog.tsx).
  await page.waitForFunction(() =>
    [
      ['gear', 'setDlg'],
      ['account', 'accountDlg'],
      ['myPassport', 'passportDlg'],
    ].every(([button, id]) => !document.getElementById(button) || document.getElementById(id)),
  );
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
  // The browser's own questions are not used: one that comes is an error.
  page.on('dialog', (d) => {
    page.errors.push(`a dialog of the browser: ${d.message()}`);
    return d.dismiss();
  });
  // The site's questions (AskDialog) are answered with yes, or with no once page.refuse is true; a
  // word is typed from page.promptAnswer. With page.leave they stay, for the test to look at.
  await context.exposeFunction('__asked', (text) => {
    page.dialogs.push(text);
    const answer = { typed: page.promptAnswer ?? '', yes: !page.refuse, leave: !!page.leave };
    page.refuse = false;
    return answer;
  });
  await context.addInitScript(() => {
    const seen = new WeakSet();
    new MutationObserver(async () => {
      const form = document.querySelector('.asked');
      if (!form || seen.has(form)) return;
      seen.add(form);
      const { typed, yes, leave } = await window.__asked(form.closest('dialog').innerText);
      if (leave) return form.setAttribute('data-left', '');
      const word = form.querySelector('input:not([readonly])');
      if (word) {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(word, typed);
        word.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise((next) => setTimeout(next));
      }
      const go = form.querySelector('[data-ask="yes"]');
      (yes && go && !go.disabled ? go : form.querySelector('[data-ask="no"]')).click();
    }).observe(document, { childList: true, subtree: true });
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

export const done = async (p) => {
  check('no page errors', !p.errors.length, p.errors);
  await p.context().close();
};

/** Of a dialog whose code is still on its way, once it is here. */
export async function isOpen(p, id) {
  await p.waitForSelector(`#${id}`, { state: 'attached' });
  return p.evaluate((id) => document.getElementById(id).open, id);
}
/** The settings (⚙️), on their menu or on one of its pages. */
export async function sheet(p, page) {
  if (!(await isOpen(p, 'setDlg'))) await p.click('#gear');
  if (await p.isVisible('#setDlg .back')) await p.click('#setDlg .back');
  if (page) await p.click(`[data-go="settings/${page}"]`);
  await settled(p);
}
/** The lines of the settings' menu, which is open. */
export const pagesOf = (p) =>
  p
    .locator('#menu .lines [data-go]')
    .evaluateAll((all) => all.map((x) => x.dataset.go.split('/')[1]));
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
/** Marking by a long press on the cell, with no question before it. */
export const hold = async (p, selector) => {
  await p.locator(selector).scrollIntoViewIfNeeded();
  const box = await p.locator(selector).boundingBox();
  const on = (await p.getAttribute(selector, 'aria-pressed')) === 'true';
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.waitForSelector(`${selector}[aria-pressed="${!on}"]`);
  await p.mouse.up();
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

// ---- the fixtures ----
/** How the app names the people of a prediction: the subject, then who else is involved. */
export const whoName = (i) => {
  const [subject, ...others] = i.about;
  if (!subject) return 'כללי';
  if (!others.length) return subject;
  return `${subject} (עם ${new Intl.ListFormat('he', { type: 'conjunction' }).format(others)})`;
};
export const general = NEW_ITEMS.find((i) => !i.about.length);
export const group = NEW_ITEMS.find((i) => i.about.length > 1 && !i.about.includes(ME));
export const typed = 'typed prediction';
