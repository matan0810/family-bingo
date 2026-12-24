// Every screen: phone and desktop, both languages, both themes: accessible, and never wider than the screen.
// With SHOTS=<folder> it also saves a picture of each.
import { ROLE, SIZE, nudgeFor } from '../fixtures.mjs';
import { GROUP_SCREENS } from './groupScreens.mjs';
import { axe, check, noOverflow, scenario, settled } from './harness.mjs';
import { as, open } from './server.mjs';

const fold =
  (...ids) =>
  async (p) => {
    for (const id of ids) await p.click(`#${id} summary`);
  };
const { player } = ROLE;
/** The game's own: a name, the phase, and as open() takes them. */
const GAME = [
  ['welcome', 'entry', { path: 'welcome' }],
  ['entry', 'entry', { past: true }],
  ['rate', 'rate', { suggested: true }],
  ['rate-player', 'rate', { me: player }],
  ['play', 'play'],
  ['play-5', 'play', { size: 5 }],
  [
    'ended',
    'ended',
    { past: true },
    async (p) => {
      for (const x of await p.locator('.mine summary').all()) await x.click();
    },
  ],
  ['how', 'entry', { path: 'how' }],
  ['cell', 'play', {}, (p) => p.click('.cell >> nth=0')],
  [
    'nudge',
    'play',
    {},
    async (p) => {
      const { id, key, who } = p.game;
      const cell = key(nudgeFor(SIZE));
      await as(who[ROLE.other], 'POST', `/groups/${id}/predictions/${cell}/mark`, { on: true });
      await p.waitForSelector('#nudge');
    },
  ],
  ['wording', 'entry', {}, (p) => p.click('[data-edit] >> nth=0')],
  ['emoji', 'entry', {}, (p) => p.click('.hello .av')],
  ['settings-me', 'entry', { path: 'settings/me' }],
  ['settings-admin-entry', 'entry', { path: 'settings/admin' }],
  ['settings-admin-rate', 'rate', { path: 'settings/admin' }, fold('pool', 'tune')],
  ['settings-admin-play', 'play', { path: 'settings/admin' }, fold('cards', 'danger')],
  ['settings-admin-ended', 'ended', { path: 'settings/admin' }],
];
const SCREENS = [
  ...GAME.map(([name, status, options, then]) => [
    name,
    async (ctx) => {
      const p = await open(status, { ...options, ctx });
      await then?.(p);
      return p;
    },
  ]),
  ...GROUP_SCREENS,
];
const DEVICES = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  desktop: { viewport: { width: 1280, height: 800 } },
};

/** `show` opens the screen, in the browser context it is given. */
async function look([name, show], device, colorScheme, locale) {
  const where = `${name}, ${device}, ${colorScheme}, ${locale}`;
  const p = await show({ ...DEVICES[device], colorScheme, locale, reducedMotion: 'reduce' });
  await settled(p);
  const found = [...(await axe(p)), ...p.errors];
  if (!(await noOverflow(p))) found.push('wider than the screen');
  check(where, !found.length, found);
  if (process.env.SHOTS)
    await p.screenshot({
      path: `${process.env.SHOTS}/${where.replaceAll(', ', '_')}.png`,
      fullPage: !(await p.locator('dialog[open]').count()),
    });
  await p.context().close();
}

/** On one device: a process of its own (screens-phone.mjs, screens-desktop.mjs). */
export async function everyScreen(device) {
  console.log(`— every screen, ${device}`);
  const all = SCREENS.flatMap((s) =>
    ['light', 'dark'].flatMap((c) => ['he-IL', 'en-US'].map((l) => [s, device, c, l])),
  );
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let next = all.shift(); next; next = all.shift()) {
        const now = next;
        await scenario(() => look(...now));
      }
    }),
  );
}
