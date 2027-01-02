// Offline: the service worker keeps the site, and only ever touches its own copies.
import { SIZE } from '../../fixtures.mjs';
import { ME, check, done, newPage, save, scenario } from '../harness.mjs';
import { SITE, game } from '../server.mjs';

const kept = (p) =>
  p.evaluate(async () => {
    const names = await caches.keys();
    const urls = await Promise.all(
      names.map(async (name) => (await (await caches.open(name)).keys()).map((r) => r.url)),
    );
    return { names, urls: urls.flat() };
  });

console.log('— offline');
await scenario(async () => {
  const p = await newPage({ serviceWorkers: 'allow' });
  const g = await game({ status: 'play' });
  const { token, name } = g.who[ME];
  await save(p, {
    'family-bingo:account': JSON.stringify({ token, name }),
    'family-bingo:group': g.id,
  });
  // What a phone may hold: a copy of version 0.2.0, and one of another site of the owner's.
  await p.goto(`${SITE}manifest.webmanifest`);
  await p.evaluate(async () => {
    await caches.open('bingo-v9');
    await caches.open('hall-of-fame-v2');
  });
  await p.goto(SITE);
  await p.click('.game button');
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await p.waitForFunction(async () => !(await caches.has('bingo-v9')));
  await p.waitForSelector('.cell');
  const { names, urls } = await kept(p);
  check(
    "the earlier version's copy goes, another site's stays",
    names.includes('hall-of-fame-v2') && !names.includes('bingo-v9'),
    names,
  );
  const want = [/assets\/.+\.js$/, /assets\/.+\.css$/, /rubik-hebrew.+\.woff2$/, /icon-192\.png$/];
  check(
    'the page, its code, style, fonts and icons are kept',
    want.every((x) => urls.some((u) => x.test(u))),
    urls,
  );
  // The browser's own cache must not stand in for the worker.
  await p.context().setOffline(true);
  await p.goto(SITE);
  await p.reload();
  await p.waitForSelector('.refused');
  check('with no reception my games are listed', (await p.locator('.game').count()) === 1);
  await p.click('.game button');
  await p.waitForSelector('.cell');
  check(
    'with no reception the game opens with the card',
    (await p.locator('.cell').count()) === SIZE * SIZE,
  );
  check(
    '…in its own typeface',
    await p.evaluate(async () => {
      await document.fonts.ready;
      return document.fonts.check('16px Rubik', 'א');
    }),
  );
  await p.click('#gear');
  await p.waitForSelector('#menu');
  check('…and its settings', true);
  await p.goto(`${SITE}#/account`);
  await p.click('[data-pick="language"] [data-value="en"]');
  await p.waitForSelector('html[lang="en"]');
  check('…and the other language', (await p.getAttribute('html', 'dir')) === 'ltr');
  await done(p);
});
// The network drops after the first screen, before the windows' code.
await scenario(async () => {
  const g = await game({ status: 'play' });
  const p = await newPage();
  let down = true;
  const asked = [];
  await p.route(/\/assets\/windows-[^/]*\.js/, (route) => {
    asked.push(new URL(route.request().url()).search);
    return down ? route.abort() : route.continue();
  });
  const { token, name } = g.who[ME];
  await save(p, {
    'family-bingo:account': JSON.stringify({ token, name }),
    'family-bingo:group': g.id,
  });
  await p.goto(`${SITE}#/game`);
  await p.click('#gear');
  await p.waitForSelector('#toast.show');
  check('settings that did not come say so, and the game stays', await p.isVisible('.cell'));
  check(
    'every window waits for one file, asked for again each time at a fresh address',
    asked.length === new Set(asked).size,
    asked,
  );
  down = false;
  await p.click('#gear');
  await p.waitForSelector('#menu');
  check('…and open on the next try', true);
  await done(p);
});
