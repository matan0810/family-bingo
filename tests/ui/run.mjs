// UI tests: the site on the real Worker, in memory (server.mjs), driven by Playwright/Chromium.
// `npm run e2e` runs every scenario, a few at a time, each in a process and a browser of its own;
// `npm run e2e -- rating play` runs some. Exits 1 if any check fails. Each file in scenarios/ is one area of the app.
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

// the longest first, so the last ones to finish are short
const ALL = [
  'screens-phone',
  'screens-desktop',
  'play',
  'rating',
  'interactions',
  'ceremony',
  'account',
  'group-game',
  'group-tab',
  'sign-in',
  'settings',
  'wording',
  'predictions',
  'summary',
  'meanwhile',
  'admin',
  'site-admin',
  'invitations',
  'friends',
  'offline',
  'slow',
  'shipped',
  'early',
  'addresses',
  'layout',
];
const AT_ONCE = 4;
const only = process.argv.slice(2);

if (process.env.UI_SCENARIO) {
  const { finish } = await import('./harness.mjs');
  await import(`./scenarios/${process.env.UI_SCENARIO}.mjs`);
  await finish();
}

const unknown = only.filter((n) => !ALL.includes(n));
if (unknown.length) throw new Error(`no such scenario: ${unknown.join(', ')}`);
// The site as it ships, but speaking to the test's own server (server.mjs).
await new Promise((done, fail) => {
  const vite = ['node_modules/vite/bin/vite.js', 'build', '--mode', 'api', '--logLevel', 'warn'];
  const env = { ...process.env, API_URL: 'http://localhost:65001' };
  spawn(process.execPath, vite, { env, stdio: 'inherit' }).on('close', (code) =>
    code ? fail(new Error('the build failed')) : done(),
  );
});

const queue = ALL.filter((n) => !only.length || only.includes(n)),
  failed = [];
let pass = 0,
  fail = 0;

const run = (name) =>
  new Promise((done) => {
    let out = '';
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url)], {
      env: { ...process.env, UI_SCENARIO: name },
    });
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) => {
      const [, p, f] = out.match(/(\d+) passed, (\d+) failed\s*$/) ?? [0, 0, 0];
      pass += +p;
      fail += +f;
      if (code || !+p) failed.push(name);
      console.log(out.replace(/\n*\d+ passed, \d+ failed\s*$/, ''));
      done();
    });
  });
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    while (queue.length) await run(queue.shift());
  }),
);
console.log(
  `\n${pass} passed, ${fail} failed${failed.length ? ` (in: ${failed.join(', ')})` : ''}`,
);
process.exit(failed.length ? 1 : 0);
