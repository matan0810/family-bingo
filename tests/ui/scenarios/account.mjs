// UI checks: the account: my passport, the default emoji, how to play
import { HISTORY, LONG_HISTORY, PLAYERS as P, ROLE, SIZE, marksFor } from '../../fixtures.mjs';
import { EMOJIS } from '../../source.mjs';
import { ME, check, closeSheet, done, isOpen, scenario, settled, sheet } from '../harness.mjs';
import { as, checkStage, game, group, inviteTo, open, person, row, visit } from '../server.mjs';

const sums = (p) => p.locator('#passport dd').allTextContents();

console.log('— the account');
await scenario(async () => {
  const p = await open('play', { path: 'passport', past: true });
  const mine = HISTORY.map((past) => past.results.find((r) => r.p === ME)).filter(Boolean);
  const marks = marksFor(SIZE)[ME].length + mine.reduce((n, r) => n + r.n, 0);
  const wins = mine.filter((r) => r.place === 1).length;
  check(
    'my passport: trips, marks and wins',
    JSON.stringify(await sums(p)) === JSON.stringify([mine.length, marks, wins].map(String)),
    await sums(p),
  );
  const places = await p
    .locator('.stamps li')
    .evaluateAll((all) => all.map((li) => Number(li.dataset.place)));
  check(
    'a stamp for each trip that ended, with my place',
    JSON.stringify(places) === JSON.stringify(mine.map((r) => r.place)),
    places,
  );
  const symbols = async () =>
    (await p.locator('.stamps li:first-child i > span').allTextContents()).join(' ');
  check('…and the symbols of the trip', (await symbols()) === HISTORY[0].symbols, await symbols());
  const year = String(new Date(HISTORY[0].at * 1000).getFullYear());
  const ring = await p.locator('.stamps li:first-child text').allTextContents();
  check('…and its day round it', ring.join('').includes(year), ring.join(''));
  await p.click('#passportDlg .dlg-head .x');
  await p.click('#account');
  check('the settings are apart from it', !(await p.locator('#accountDlg #passport').count()));
  await p.click('[data-go="account/how"]');
  check('how to play opens from here', await isOpen(p, 'howDlg'));
  await p.click('#howDlg .dlg-head .x');
  await settled(p);
  check('…and closes back to here', await isOpen(p, 'accountDlg'));
  await done(p);
});
await scenario(async () => {
  const count = (x) => marksFor(SIZE)[x].length;
  const winner = P.find((x) => P.every((y) => count(x) >= count(y)));
  const g = await game({ status: 'play' });
  await as(g.owner, 'POST', `/groups/${g.id}/phase`, { from: 'play', to: 'ended' });
  const p = await visit({ who: g.who[winner], group: g, path: 'passport' });
  const stamp = () => p.getAttribute('.stamps li', 'data-place');
  check('a trip not uncovered yet does not tell', (await stamp()) === '', await stamp());
  check('…nor in the wins', (await sums(p))[2] === '0', await sums(p));
  await p.click('#passportDlg .x');
  await p.click('.game button');
  await p.click('[data-act="skip"]');
  await p.click('#home');
  await p.click('#myPassport');
  check('…and once uncovered it does', (await stamp()) === '1', await stamp());
  check('a win has a stamp of its own', (await p.locator('.stamps .won').count()) === 1);
  await done(p);
});
await scenario(async () => {
  const p = await open('ended', { path: 'passport', past: LONG_HISTORY });
  const stamps = p.locator('.stamps li');
  const inks = () => stamps.evaluateAll((all) => all.map((li) => getComputedStyle(li).color));
  const first = await inks();
  check('of many trips, the last ones show', first.length < LONG_HISTORY.length, first.length);
  await p.click('[data-set="all-stamps"]');
  const all = await inks();
  check('…and a button opens them all', all.length === LONG_HISTORY.length, all.length);
  check('…each in the ink it had', first.join() === all.slice(0, first.length).join());
  // The inner ring is 65 of the stamp's 100, and the next one 89; measured with no tilt.
  const out = await stamps.evaluateAll((list) =>
    list.flatMap((li) => {
      li.style.rotate = 'none';
      const box = li.getBoundingClientRect();
      const half = box.width / 2;
      return [...li.querySelectorAll('b, i, :scope > span')].flatMap((x) => {
        const range = document.createRange();
        range.selectNodeContents(x);
        const far = [...range.getClientRects()].flatMap((r) =>
          [r.left, r.right].flatMap((left) =>
            [r.top, r.bottom].map((top) =>
              Math.hypot(left - box.left - half, top - box.top - half),
            ),
          ),
        );
        const share = Math.max(...far) / half;
        return share > 0.68 ? [`${x.textContent} ${share.toFixed(2)}`] : [];
      });
    }),
  );
  check('…and what is written stays inside the ring', !out.length, out);
  const small = await stamps
    .locator('b, li > span')
    .evaluateAll((list) => Math.min(...list.map((x) => parseFloat(getComputedStyle(x).fontSize))));
  check('…and is large enough to read', small >= 10.5, small);
  await done(p);
});
await scenario(async () => {
  const chosen = EMOJIS.at(-1);
  const g = await group([ROLE.owner, ROLE.admin], 'emoji');
  const joining = async (name) => {
    const p = await visit({ who: await person(name, 'joining'), path: 'account' });
    await p.click('[data-go="account/emoji"]');
    await p.click(`[data-e="${chosen}"]`);
    await p.click('#accountDlg [type="submit"]');
    await settled(p);
    check(
      'a default emoji is kept by its save button, and shows in the account',
      (await p.textContent('[data-go="account/emoji"] em')) === chosen,
    );
    await p.goto(p.url().replace('account', inviteTo(g)));
    await p.click('button[type="submit"]');
    await checkStage(`${name} joins`, p, 'entry');
    await settled(p);
    const { emoji } = row(
      'SELECT emoji FROM members WHERE group_id = ? AND name = ?',
      ...[g.id, name],
    );
    return { p, emoji };
  };
  const first = await joining('Nia');
  check('the default emoji is taken on joining', first.emoji === chosen, first.emoji);
  await done(first.p);
  const second = await joining('Omer');
  check('…unless someone has it', second.emoji === null, second.emoji);
  check('…and nothing is said', !(await second.p.textContent('#toast')).includes('תפוס'));
  await done(second.p);
});

console.log('— installing');
await scenario(async () => {
  const p = await visit({ who: await person('Pia', 'install'), path: 'account' });
  const button = p.locator('[data-set="install"]');
  check('nothing to install before the browser offers it', !(await button.count()));
  await p.evaluate(() => {
    const offer = new Event('beforeinstallprompt', { cancelable: true });
    offer.prompt = async () => void (window.prompted = navigator.userActivation.isActive);
    window.dispatchEvent(offer);
  });
  await button.click();
  check(
    'its button opens the browser’s own offer at once',
    await p.evaluate(() => window.prompted),
  );
  await done(p);
  const q = await visit({
    who: await person('Pia', 'install-iphone'),
    path: 'account',
    ctx: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Safari/604.1' },
  });
  await q.click('[data-set="install"]');
  await settled(q);
  check('an iPhone, which has none, says how', q.dialogs.at(-1)?.includes('ספארי'), q.dialogs);
  await done(q);
});

console.log('— the trip’s symbols');
await scenario(async () => {
  const p = await visit({ who: await person('Pia', 'symbols'), path: 'new' });
  await p.fill('#groupTitle', 'symbols');
  await p.click('#symbols summary');
  await p.click('[data-symbol="⛺"]');
  await p.click('[data-kind="flags"]');
  await p.fill('#flagSearch', 'יוון');
  const flags = p.locator('.symbols .emojis button');
  check('a flag is found by its country', (await flags.count()) === 1, await flags.count());
  await p.press('#flagSearch', 'Enter');
  await flags.first().click();
  await p.click('[data-kind="scenes"]');
  await p.click('[data-symbol="🚗"]');
  check(
    'three at most: no more to choose, only the chosen to take off',
    (await p.locator('[data-symbol]:enabled').count()) === 2,
  );
  await p.click('button[type="submit"]');
  await checkStage('the game opens with them', p, 'entry');
  const kept = () => row("SELECT symbols FROM groups WHERE name = 'symbols'").symbols;
  check('…kept in order', kept() === '⛺ 🇬🇷 🚗', kept());
  await sheet(p, 'name');
  await p.click('[data-symbol="🚗"]');
  await p.click('[data-symbol="⛺"]');
  await p.click('#page-name [type="submit"]');
  await p.waitForSelector('#menu');
  check('its admin changes them, by one save', kept() === '🇬🇷', kept());
  await closeSheet(p);
  await p.click('#home');
  await p.waitForSelector('.pin[data-n="1"]');
  check('and they stand on the road', (await p.textContent('.pin')) === '🇬🇷');
  await done(p);
});

console.log('— flags on Windows, which has none');
await scenario(async () => {
  const flagFont = /TwemojiCountryFlags.*\.woff2$/;
  for (const [system, wanted] of [
    ['Windows NT 10.0; Win64; x64', true],
    ['Linux; Android 16', false],
  ]) {
    const p = await visit({
      who: await person('Pia', wanted ? 'flags-windows' : 'flags-phone'),
      path: 'new',
      ctx: { userAgent: `Mozilla/5.0 (${system}) Chrome/153.0.0.0` },
    });
    const fetched = [];
    p.on('requestfinished', (r) => flagFont.test(r.url()) && fetched.push(r.url()));
    await p.click('#symbols summary');
    check(`${system}: no flag yet, no font`, !fetched.length, fetched);
    await p.click('[data-kind="flags"]');
    await settled(p);
    await p.evaluate(() => document.fonts.ready);
    check(`${system}: ${wanted ? 'our font' : 'its own flags'}`, !!fetched.length === wanted);
    if (wanted && process.env.SHOTS)
      await p.screenshot({ path: `${process.env.SHOTS}/windows.png` });
    await done(p);
  }
});
