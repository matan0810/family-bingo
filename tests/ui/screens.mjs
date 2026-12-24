// Every screen: phone and desktop, both languages, both themes: accessible, and never wider than the screen.
// With SHOTS=<folder> it also saves a picture of each.
import { ROLE } from '../fixtures.mjs';
import { axe, check, noOverflow, open, scenario, settled } from './harness.mjs';

const fold =
  (...ids) =>
  async (p) => {
    for (const id of ids) await p.click(`#${id} summary`);
  };
const SCREENS = [
  ['code', 'member=0', { me: null, welcome: true }],
  ['welcome', '', { path: 'welcome' }],
  ['pick', '', { me: null }],
  ['failed', 'noauth=1', { me: null }],
  ['entry', 'm=entry'],
  ['rate', 'm=rate&sugg=1'],
  ['rate-player', 'm=rate', { me: ROLE.player }],
  ['play', 'm=play'],
  ['play-5', 'm=play&size=5'],
  [
    'ended',
    'm=ended',
    {},
    async (p) => {
      for (const x of await p.locator('.mine summary').all()) await x.click();
    },
  ],
  ['how', 'm=entry', { path: 'how' }],
  ['cell', 'm=play', {}, (p) => p.click('.cell >> nth=0')],
  ['nudge', 'm=play&nudge=1', {}, (p) => p.evaluate(() => window.nudgeNow())],
  ['wording', 'm=entry', {}, (p) => p.click('[data-edit] >> nth=0')],
  ['emoji', 'm=entry', {}, (p) => p.click('.hello .av')],
  ['settings-me', 'm=entry', { path: 'settings/me' }],
  ['settings-admin-entry', 'm=entry', { path: 'settings/admin' }],
  ['settings-admin-rate', 'm=rate', { path: 'settings/admin' }, fold('pool', 'tune')],
  ['settings-admin-play', 'm=play', { path: 'settings/admin' }, fold('cards', 'free', 'danger')],
  [
    'settings-game',
    'm=entry&cfg=full',
    { path: 'settings/game' },
    async (p) => {
      await p.click('#cfgCodeBox summary');
      await p.click('#cfgBox .danger summary');
    },
  ],
];
const MOCKED_SCREENS = SCREENS.map(([name, query, options, then]) => [
  name,
  async (ctx) => {
    const p = await open(query, { ...options, ctx });
    await then?.(p);
    return p;
  },
]);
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
export async function everyScreen(device, screens = MOCKED_SCREENS) {
  console.log(`— every screen, ${device}`);
  const all = screens.flatMap((s) =>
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
