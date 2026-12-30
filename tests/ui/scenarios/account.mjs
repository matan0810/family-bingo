// UI checks: the account: my passport, the default emoji, how to play
import { HISTORY, LONG_HISTORY, PLAYERS as P, ROLE, SIZE, marksFor } from '../../fixtures.mjs';
import { EMOJIS } from '../../source.mjs';
import { ME, check, closeSheet, done, isOpen, scenario, settled, sheet } from '../harness.mjs';
import { as, checkStage, game, group, inviteTo, open, person, row, visit } from '../server.mjs';

const DESKTOP = { viewport: { width: 1280, height: 800 } };
const SEEN = '.book[data-moving="false"] [data-seen="true"]';
const sums = async (p) => {
  await p.waitForSelector(`${SEEN} #passport`);
  return p.locator('#passport dl.sums dd').allTextContents();
};
const at = (p) => p.getAttribute('#passportDlg .book', 'data-at');
/** The stamps on the page in sight, once their typefaces came and they are drawn. */
const stampsOf = async (p) => {
  await p.waitForSelector(SEEN);
  await p.waitForSelector('.stamps .stamp[data-ready="true"]');
  await p.waitForFunction(() => !document.querySelector('.stamps .stamp:not([data-ready="true"])'));
  return p.locator(`${SEEN} .stamps li`).evaluateAll((all) =>
    all.map((li) => ({
      place: Number(li.dataset.place),
      won: li.dataset.won === 'true',
      said: li.querySelector('.said').textContent,
      text: li.querySelector('svg').textContent,
      shape: li.querySelector('.stamp').dataset.shape,
      ink: li.querySelector('.stamp').dataset.ink,
    })),
  );
};
const kept = (p) =>
  row(
    'SELECT passport FROM users WHERE id = (SELECT user FROM members WHERE id = ?)',
    p.game.who[ME].id,
  ).passport;
const chosen = (p, name) =>
  p.getAttribute(`[data-picks="${name}"] [aria-pressed="true"]`, 'data-value');

console.log('— my passport');
await scenario(async () => {
  const p = await open('play', { path: 'passport', past: true });
  const mine = HISTORY.map((past) => past.results.find((r) => r.p === ME)).filter(Boolean);
  const marks = marksFor(SIZE)[ME].length + mine.reduce((n, r) => n + r.n, 0);
  const wins = mine.filter((r) => r.place === 1).length;
  check(
    'it is closed at first',
    (await at(p)) === '0' && !(await p.locator(`${SEEN} #passport`).count()),
  );
  await p.click('#passportDlg .book');
  await p.waitForSelector(`${SEEN} #passport`);
  check('a tap on the cover opens it', (await at(p)) === '1', await at(p));
  check(
    'my page: trips, marks and wins',
    JSON.stringify(await sums(p)) === JSON.stringify([mine.length, marks, wins].map(String)),
    await sums(p),
  );
  check('…and my name', (await p.textContent('#passport')).includes(ME));
  await p.click('[data-act="after"]');
  const [stamp, ...more] = await stampsOf(p);
  check(
    'a stamp for each trip that ended, with my place',
    !more.length && stamp.place === mine[0].place,
    [stamp, more.length],
  );
  const [shape, ink] = HISTORY[0].stamp.split(' ');
  check('…as that game’s was designed', stamp.shape === shape && stamp.ink === ink, stamp);
  const symbols = HISTORY[0].symbols.split(' ');
  check(
    '…with its symbols',
    symbols.every((x) => stamp.text.includes(x)),
    stamp.text,
  );
  const year = String(new Date(HISTORY[0].at * 1000).getFullYear());
  check('…and its day', stamp.text.includes(year), stamp.text);
  check('…all of it told in words too', stamp.said.includes(HISTORY[0].title), stamp.said);
  check('there is no page after the last', await p.isDisabled('[data-act="after"]'));
  await p.keyboard.press('ArrowRight');
  await p.waitForSelector(`${SEEN} #passport`);
  check('the arrow keys turn it back', (await at(p)) === '1', await at(p));
  await p.click('#passportDlg .dlg-head .x');
  await p.click('#account');
  check('the settings are apart from it', !(await p.locator('#accountDlg #passport').count()));
  await p.click('#accountDlg a[href*="/privacy.html"]');
  await p.waitForSelector('.written');
  await p.click('#privacyDlg .x');
  await settled(p);
  check('the privacy page closes back to here', await isOpen(p, 'accountDlg'));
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
  const p = await visit({ who: g.who[winner], group: g, path: 'passport/stamps' });
  const [before] = await stampsOf(p);
  check('a trip not uncovered yet does not tell', !before.place && !before.won, before);
  await p.click('[data-act="before"]');
  check('…nor in the wins', (await sums(p))[2] === '0', await sums(p));
  await p.click('#passportDlg .x');
  await p.click('.game button');
  await p.click('[data-act="skip"]');
  await p.click('#home');
  await p.click('#myPassport');
  await p.click('[data-act="open"]');
  await p.click('[data-act="after"]');
  const [after] = await stampsOf(p);
  check(
    '…and once uncovered it does, with a win told as one',
    after.place === 1 && after.won,
    after,
  );
  await done(p);
});
await scenario(async () => {
  const p = await open('ended', { path: 'passport/stamps', past: LONG_HISTORY });
  const last = await stampsOf(p);
  await p.click('[data-act="before"]');
  const first = await stampsOf(p);
  check('many trips fill a page before the next', first.length > last.length, first.length);
  check('…all are there', first.length + last.length === LONG_HISTORY.length, last.length);
  check('…the first trip first', first[0].said.includes(LONG_HISTORY.at(-1).title), first[0].said);
  const wide = await open('ended', { path: 'passport/stamps', past: LONG_HISTORY, ctx: DESKTOP });
  const [again] = await stampsOf(wide);
  check('a stamp is never moved to another place', again.said === last[0].said, again.said);
  await wide.click('[data-act="before"]');
  await wide.waitForSelector(`${SEEN} #passport`);
  check(
    'on a desktop two pages are side by side',
    (await stampsOf(wide)).length === first.length && (await wide.locator(SEEN).count()) === 2,
  );
  await done(p);
  await done(wide);
});
await scenario(async () => {
  const p = await open('ended', { path: 'passport', past: LONG_HISTORY });
  const box = await p.locator('.book').boundingBox();
  const y = box.y + box.height / 2;
  const x = (part) => box.x + box.width * part;
  const still = () => p.waitForSelector('.book[data-moving="false"]');
  const drag = async (from, to, down = 0) => {
    await p.mouse.move(x(from), y);
    await p.mouse.down();
    await p.mouse.move(x((from + to) / 2), y + down / 2, { steps: 4 });
    await p.mouse.move(x(to), y + down, { steps: 4 });
  };
  await p.click('[data-act="open"]');
  await p.click('[data-act="after"]');
  await still();
  check('taps while a page turns are not lost', (await at(p)) === '2', await at(p));
  await p.mouse.click(x(0.9), y);
  await still();
  check('a tap by the binding turns back', (await at(p)) === '1', await at(p));
  await p.mouse.click(x(0.3), y);
  await still();
  check('a tap on the page turns it', (await at(p)) === '2', await at(p));
  await drag(0.9, 0.3, 60);
  const turned = await p.evaluate(
    () => getComputedStyle(document.querySelector('[data-leaf="1"]')).transform,
  );
  check('a page follows the finger, even aslant', turned.startsWith('matrix3d'), turned);
  await p.mouse.up();
  await still();
  check('…and let go, it turns', (await at(p)) === '1', await at(p));
  await drag(0.2, 0.32);
  // Held a while: not a flick.
  await p.waitForFunction(
    (since) => performance.now() > since + 400,
    await p.evaluate(() => performance.now()),
  );
  await p.mouse.up();
  await still();
  check('…but let go early, it falls back', (await at(p)) === '1', await at(p));
  await done(p);
});
await scenario(async () => {
  const p = await open('play', { path: 'passport' });
  check('nothing is kept until I choose', kept(p) === '', kept(p));
  await p.click('[data-go="passport/design"]');
  check('there is nothing to save yet', await p.isDisabled('[data-act="keep"]'));
  for (const name of ['cover', 'foil', 'emblem', 'scene'])
    await p.click(`[data-picks="${name}"] [aria-pressed="false"] >> nth=0`);
  const all = [];
  for (const name of ['cover', 'foil', 'emblem', 'scene']) all.push(await chosen(p, name));
  await p.click('[data-act="surprise"]');
  check('a surprise is not kept by itself', kept(p) === '', kept(p));
  for (const [k, name] of ['cover', 'foil', 'emblem', 'scene'].entries())
    await p.click(`[data-picks="${name}"] [data-value="${all[k]}"]`);
  await p.click('[data-act="keep"]');
  await p.waitForSelector('[data-act="open"]');
  check('what I chose is kept in my account', kept(p) === all.join(' '), kept(p));
  const cover = () => p.getAttribute('#passportDlg .cover', 'data-cover');
  check('…and my passport wears it', (await cover()) === all[0], await cover());
  await done(p);
});

console.log('— the account');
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
