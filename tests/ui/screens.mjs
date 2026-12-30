// Every screen: phone and desktop, both languages, both themes: accessible, and never wider than the screen.
// With SHOTS=<folder> it also saves a picture of each.
import { LONG_HISTORY, ROLE, SIZE, nudgeFor } from '../fixtures.mjs';
import { GROUP_SCREENS } from './groupScreens.mjs';
import { axe, check, noOverflow, scenario, settled, sheet } from './harness.mjs';
import { as, open } from './server.mjs';

const fold =
  (...ids) =>
  async (p) => {
    for (const id of ids) await p.click(`#${id} summary`);
  };
const { player } = ROLE;
/** The game's own: a name, the phase, and as open() takes them. */
const GAME = [
  ['entry', 'entry', { past: true }],
  ['rate', 'rate', { suggested: true }],
  ['rate-list', 'rate', {}, fold('rateAll')],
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
  ...['places', 'race', 'cards'].map((ceremony) => [
    `uncover-${ceremony}`,
    'ended',
    { ceremony, covered: true },
    async (p) => {
      if (ceremony === 'places') await p.click('[data-act="uncover"]');
      if (ceremony === 'cards') await p.click('[data-turn] >> nth=0');
    },
  ]),
  ['ended-card', 'ended', {}, (p) => p.click('#everyone button >> nth=0')],
  ['passport', 'ended', { path: 'passport', past: true }],
  [
    'passport-many',
    'ended',
    { path: 'passport/stamps', past: LONG_HISTORY },
    (p) => p.click('[data-act="before"]'),
  ],
  ['passport-page', 'ended', { path: 'passport', past: true }, (p) => p.click('[data-act="open"]')],
  ['passport-design', 'play', { path: 'passport/design' }, (p) => p.waitForSelector('.picks')],
  [
    'stamping',
    'ended',
    { covered: true, past: true },
    async (p) => {
      await p.click('[data-act="skip"]');
      await p.waitForSelector('#stamping[open] [data-act="to-passport"]');
    },
  ],
  ['home-one', 'ended', { path: '' }],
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
  [
    'write',
    'entry',
    {},
    async (p) => {
      await p.click('[data-write] >> nth=0');
      await p.click('[data-act="more"]');
    },
  ],
  ['wording', 'entry', {}, (p) => p.click('[data-edit] >> nth=0')],
  ['me', 'entry', { path: 'me' }],
  ['me-player', 'play', { me: player, path: 'me' }],
  ['settings-how', 'play', { path: 'settings/how' }],
  ...[
    ['ask', '[data-act="end"]'],
    ['ask-word', '[data-act="reset"]', 'danger'],
  ].map(([name, button, page]) => [
    name,
    'play',
    {},
    async (p) => {
      p.leave = true;
      await sheet(p, page);
      await p.click(button);
      await p.waitForSelector('.asked[data-left]');
    },
  ]),
  ['settings-player', 'play', { me: player, path: 'settings' }],
  ...['entry', 'rate', 'play', 'ended'].map((status) => [
    `settings-${status}`,
    status,
    { path: 'settings' },
  ]),
  ...[
    ['name', 'entry'],
    ['stamp', 'entry'],
    ['pool', 'entry'],
    ['cards', 'rate', fold('tune')],
    ['new-card', 'play'],
    ['reveal', 'ended'],
    ['download', 'ended'],
    ['report', 'play'],
    ['danger', 'play'],
  ].map(([page, status, then]) => [`settings-${page}`, status, { path: `settings/${page}` }, then]),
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
  if (process.env.SHOTS)
    await p.screenshot({
      path: `${process.env.SHOTS}/${where.replaceAll(', ', '_')}.png`,
      fullPage: !(await p.locator('dialog[open]').count()),
    });
  // The smallest phones too; the look is the same in each theme.
  if (device === 'phone' && colorScheme === 'light')
    for (const width of [360, 320]) {
      await p.setViewportSize({ width, height: 640 });
      await settled(p);
      if (!(await noOverflow(p))) found.push(`wider than ${width}`);
    }
  check(where, !found.length, found);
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
