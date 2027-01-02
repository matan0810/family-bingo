// The first screen shows before the site's code is here, and a tap on it is not lost (src/early/).
import { PLAYERS } from '../../fixtures.mjs';
import { axe, check, done, isOpen, noOverflow, scenario, settled } from '../harness.mjs';
import { group, inviteTo, person, visit } from '../server.mjs';

const CODE = /\/assets\/first-[^/]*\.js/;
/** A page whose code stays on its way, until `go()`. */
async function early(options) {
  let go;
  const held = new Promise((come) => (go = come));
  const p = await visit({
    ...options,
    early: (page) =>
      page.route(CODE, async (route) => {
        await held;
        await route.continue();
      }),
  });
  return {
    p,
    come: async () => {
      go();
      await p.waitForSelector('#app');
      await settled(p);
    },
  };
}
const markup = (p) => p.evaluate(() => document.querySelector('.welcome').outerHTML);

console.log('— before the code is here');
for (const [locale, dir] of [
  ['he-IL', 'rtl'],
  ['en-US', 'ltr'],
])
  for (const colorScheme of ['light', 'dark'])
    await scenario(async () => {
      const { p, come } = await early({ ctx: { locale, colorScheme } });
      const name = `${locale}, ${colorScheme}`;
      await p.waitForSelector('.early .google');
      check(`${name}: the first screen is there`, (await p.getAttribute('html', 'dir')) === dir);
      check(
        '…in its theme',
        (await p.locator('html[data-dark]').count()) === Number(colorScheme === 'dark'),
      );
      const wrong = await axe(p);
      check('…accessible', !wrong.length, wrong);
      for (const width of [320, 390, 1280]) {
        await p.setViewportSize({ width, height: 800 });
        check(`…and not wider than ${width}px`, await noOverflow(p));
      }
      const before = await markup(p);
      await come();
      check('…and the code draws the very same', (await markup(p)) === before, await markup(p));
      check('…once', (await p.locator('.welcome').count()) === 1);
      await done(p);
    });
await scenario(async () => {
  const { p, come } = await early();
  const cells = p.locator('.welcome .mini button');
  const pressed = (k) => cells.nth(k).getAttribute('aria-pressed');
  const beckons = () => document.querySelector('.early .beckon');
  await p.waitForFunction(
    () =>
      document.querySelector('.early .beckon')?.getAnimations()[0]?.effect.getComputedTiming()
        .progress,
  );
  await cells.nth(0).click();
  check('once a cell was tapped, none beckons', await p.evaluate(`!(${beckons})()`));
  await cells.nth(4).click();
  await cells.nth(5).click();
  await cells.nth(5).click();
  check('a cell tapped early is marked at once', (await pressed(4)) === 'true');
  await p.locator('.google').focus();
  await come();
  check(
    '…and stays as it was left',
    (await pressed(0)) === 'false' &&
      (await pressed(4)) === 'true' &&
      (await pressed(5)) === 'false',
  );
  check(
    '…and so does the focus',
    await p.evaluate(() => document.activeElement.matches('.google')),
  );
  await cells.nth(3).click();
  await cells.nth(5).click();
  await p.waitForSelector('.cheers');
  check('…and the card goes on from there', true);
  await done(p);
});
await scenario(async () => {
  const { p, come } = await early();
  await p.click('.google');
  await p.click('[data-act="howto"]');
  check(
    'a button tapped early says it was, the last one alone',
    (await p.locator('.early [aria-busy]').count()) === 1,
  );
  await come();
  check('…and does its work when the code comes', await isOpen(p, 'howDlg'));
  await done(p);
});
await scenario(async () => {
  const { p, come } = await early();
  let asked = 0;
  await p.route(/\/auth\/google\?/, (route) => {
    asked += 1;
    // A blank page, not a failure: the browser's error page would ask again.
    return route.fulfill({ contentType: 'text/html', body: '' });
  });
  await p.click('.google');
  await Promise.all([p.waitForRequest(/\/auth\/google\?/), come().catch(() => undefined)]);
  check('so does the sign-in, once', asked === 1, asked);
  await done(p);
});
await scenario(async () => {
  let down = true;
  const p = await visit({
    early: (page) => page.route(CODE, (route) => (down ? route.abort() : route.continue())),
  });
  await p.waitForSelector('.early .google');
  down = false;
  await p.click('[data-act="howto"]');
  await p.waitForSelector('#app[data-stage="signin"]');
  check('when the code did not come, a tap asks for it again', true);
  await done(p);
});
await scenario(async () => {
  const g = await group(PLAYERS.slice(0, 2));
  const others = [
    ['whoever is signed in', { who: await person(PLAYERS[0]) }],
    ['whoever opens an invite', { path: inviteTo(g) }],
  ];
  for (const [who, options] of others) {
    const { p, come } = await early(options);
    await p.waitForSelector('.splash', { state: 'attached' });
    check(`${who} sees the mark, and never a sign-in`, !(await p.locator('.early').count()));
    await come();
    check('…until the code is here', !(await p.locator('.splash').count()));
    await done(p);
  }
});
