// UI checks: the site's admin: finding one person by name and deleting them for good, the site in
// numbers, a message to everyone, and the server's health
import { ITEMS, NEWS, PLAYERS as P, ROLE } from '../../fixtures.mjs';
import { check, done, newPage, scenario, settled } from '../harness.mjs';
import { SITE, game, makeAdmin, person, row, visit } from '../server.mjs';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const find = async (p, title, name) => {
  if (!(await p.isVisible('#adminTitle'))) await p.click('#findPerson summary');
  await p.fill('#adminTitle', title);
  await p.fill('#adminName', name);
  await p.click('#findPerson [type="submit"]');
  await settled(p);
};
const found = (p) => p.locator('#found li').count();

console.log('— the site’s admin');
await scenario(async () => {
  const admin = await person('site-admin');
  await makeAdmin(admin);
  const whom = P.find((x) => x !== ROLE.owner && x !== ROLE.admin);
  const g = await game({ status: 'play', past: true });
  const { id } = g.who[whom];

  const other = await visit({ who: g.owner, path: 'account' });
  await settled(other);
  check(
    'nobody else sees the line, a game’s owner too',
    (await other.locator('[data-go="account/admin"]').count()) === 0,
  );
  await other.goto(`${other.url()}/admin`);
  await other.waitForSelector('#accountCode');
  check(
    '…and the page’s address gives them their code, and no search',
    /^([0-9a-f]{4}-){2}[0-9a-f]{4}$/.test(await other.inputValue('#accountCode')) &&
      (await other.locator('#adminName').count()) === 0,
  );
  await done(other);

  const p = await visit({ who: admin, path: 'account' });
  await p.click('[data-go="account/admin"]');
  await find(p, g.title, whom.slice(0, -1));
  check('part of a name finds nobody', (await found(p)) === 0);
  await find(p, g.title, whom);
  check('both names in full find the one person', (await found(p)) === 1, await found(p));
  const shown = await p.textContent('#accountDlg');
  check(
    '…and nothing anyone wrote is on the page',
    ITEMS.every(({ text }) => !shown.includes(text)),
  );
  p.promptAnswer = P.find((x) => x !== whom);
  await p.click(`[data-delete="${id}"]`);
  await settled(p);
  check(
    'another name typed deletes nobody',
    Boolean(row('SELECT 1 FROM members WHERE id = ?', id)),
  );
  p.promptAnswer = whom;
  await p.click(`[data-delete="${id}"]`);
  await settled(p);
  check('the name typed deletes them', !row('SELECT 1 FROM members WHERE id = ?', id));
  const left = ITEMS.filter(({ author, about }) => author !== whom && !about.includes(whom)).length;
  const { n } = row('SELECT COUNT(*) AS n FROM predictions WHERE group_id = ?', g.id);
  check('…with what was written by them and about them', n === left, [n, left]);
  check('…and they are off the page', (await found(p)) === 0);
  await p.click('#siteLog summary');
  const log = await p.innerText('#siteLog');
  check(
    'the log says that someone was deleted, and not whom',
    (await p.locator('#siteLog li').count()) > 0 && !log.includes(whom) && !log.includes(g.title),
    log,
  );
  await done(p);

  const mine = await visit({ who: g.owner, group: g });
  await settled(mine);
  check(
    'the game goes on for the others',
    (await mine.getAttribute('#app', 'data-stage')) === 'play' &&
      !(await mine.textContent('#app')).includes(whom),
  );
  await done(mine);
});

await scenario(async () => {
  const admin = await person('site-admin');
  await makeAdmin(admin);
  await game({ status: 'play' });
  const p = await visit({ who: admin, path: 'account/admin' });
  await p.waitForSelector('[data-total]');
  const shown = Object.fromEntries(
    await p
      .locator('[data-total]')
      .evaluateAll((all) => all.map((d) => [d.dataset.total, Number(d.lastChild.textContent)])),
  );
  const sum = (sql) => row(`SELECT COUNT(*) AS n FROM ${sql}`).n;
  const real = {
    games: sum('groups'),
    playing: sum("groups WHERE status = 'play'"),
    finished: sum('past_games'),
    accounts: sum('users'),
    active: sum('users'),
  };
  check('the site in numbers', same(shown, real), [shown, real]);
  const page = await p.textContent('#accountDlg');
  check(
    '…with nobody’s name',
    P.every((name) => !page.includes(name)),
  );
  check('no failures says so', (await p.locator('#failures').count()) === 0 && page.includes('✅'));

  await p.fill('#messageHe', NEWS.he);
  await p.fill('#messageEn', NEWS.en);
  await p.click('[data-choice="days:1"]');
  await p.click('#putUp');
  await p.waitForSelector('#messageNow');
  const someone = await person('someone');
  const other = await visit({ who: someone });
  await other.waitForSelector('#news');
  check('a message shows to whoever is signed in', (await other.innerText('#news')) === NEWS.he);
  check('…in sight, at the top', await other.evaluate(() => window.scrollY === 0));
  await other.click('#account');
  await other.click('[data-set="logout"]');
  await other.waitForSelector('#news', { state: 'detached' });
  check('…and to nobody signed out', true);
  await done(other);
  const english = await visit({
    who: await person('reader'),
    saved: { 'family-bingo:language': JSON.stringify('en') },
  });
  await english.waitForSelector('#news');
  check('…in English to who reads English', (await english.innerText('#news')) === NEWS.en);
  await done(english);
  await p.click('#takeDown');
  await p.waitForSelector('#messageHe');
  check('…and is taken down', (await p.locator('#news').count()) === 0);
  const later = await visit({ who: await person('later') });
  await settled(later);
  check('…for everyone', (await later.locator('#news').count()) === 0);
  await done(later);
  await done(p);
});
// A problem told of from a game reaches the admin, with nothing of whose it is.
await scenario(async () => {
  const admin = await person('site-admin');
  await makeAdmin(admin);
  const g = await game({ status: 'play' });
  const who = g.who[ROLE.player];
  const p = await visit({ who, group: g, path: 'settings' });
  await p.click('[data-go="settings/how"]');
  await p.click('[data-go="settings/report"]');
  check(
    'the note is told with the field',
    (await p.getAttribute('#reportWords', 'aria-describedby')) === 'reportNote' &&
      (await p.isVisible('#reportNote')),
  );
  check('nothing written is not sent', await p.isDisabled('#report [type="submit"]'));
  await p.fill('#reportWords', NEWS.en);
  await p.click('#report [type="submit"]');
  await p.waitForSelector('#menu');
  const kept = row('SELECT * FROM reports');
  check(
    'a report holds the words, the phase, the version and the day, and no more',
    kept.words === NEWS.en &&
      kept.screen === 'play' &&
      same(Object.keys(kept).sort(), ['day', 'id', 'screen', 'version', 'words']),
    kept,
  );
  await done(p);

  const site = await visit({ who: admin, path: 'account/admin' });
  await site.waitForSelector('#reports li');
  const told = await site.innerText('#reports');
  check('the admin reads it', told.includes(NEWS.en) && !told.includes(ROLE.player), told);
  site.refuse = true;
  await site.click('[data-report]');
  await settled(site);
  check('…and asked first, may keep it', Boolean(row('SELECT 1 FROM reports')));
  await site.click('[data-report]');
  await site.waitForSelector('#reports', { state: 'detached' });
  check('…or delete it, once handled', !row('SELECT 1 FROM reports'));
  await done(site);
});
// What the admin stops is refused in words, and goes on once allowed again.
await scenario(async () => {
  const admin = await person('site-admin');
  await makeAdmin(admin);
  const p = await visit({ who: admin, path: 'account/admin' });
  await p.click('#stops summary');
  p.refuse = true;
  await p.click('[data-stop="games"]');
  await settled(p);
  check('stopping asks first', !row('SELECT 1 FROM stops'));
  for (const what of ['games', 'sign-in']) {
    await p.click(`[data-stop="${what}"]`);
    await p.waitForSelector(`[data-stop="${what}"]:not(.bad)`);
  }
  check('both are stopped', row('SELECT COUNT(*) AS n FROM stops').n === 2);

  const other = await visit({ who: await person('someone'), path: 'new' });
  await other.fill('#groupTitle', NEWS.en);
  await other.fill('#groupName', P[0]);
  await other.click('.opening [type="submit"]');
  await settled(other);
  check(
    'a new game is refused, in words',
    (await other.isVisible('#groupTitle')) && (await other.textContent('#toast')).includes('עצורה'),
    await other.textContent('#toast'),
  );
  await done(other);
  const out = await visit({ path: 'signed-in?error=stopped' });
  check('…and so is signing in', (await out.innerText('[role="alert"]')).includes('עצורה'));
  await done(out);

  for (const what of ['games', 'sign-in']) {
    await p.click(`[data-stop="${what}"]`);
    await p.waitForSelector(`[data-stop="${what}"].bad`);
  }
  check('…until allowed again', !row('SELECT 1 FROM stops'));
  await done(p);
});
// A device is counted once a day, with nothing of whose it is, and the admin is not.
await scenario(async () => {
  const uses = () =>
    Object.fromEntries(
      ['visit', 'account'].map((event) => [
        event,
        row('SELECT devices FROM uses WHERE event = ?', event)?.devices ?? 0,
      ]),
    );
  const before = uses();
  const p = await newPage();
  const sent = [];
  p.on('request', (r) => r.url().endsWith('/uses') && r.method() === 'POST' && sent.push(r));
  const counted = p.waitForResponse(/\/uses$/);
  await p.goto(SITE);
  await counted;
  check('a visit is counted', same(uses(), { ...before, visit: before.visit + 1 }), uses());
  check(
    '…with no account',
    sent.every((r) => !r.headers().authorization),
  );
  await p.reload();
  await settled(p);
  check('…once a day', sent.length === 1, sent.length);
  await done(p);

  const admin = await person('site-admin');
  await makeAdmin(admin);
  const now = uses();
  const site = await visit({ who: admin, path: 'account/admin' });
  await site.waitForSelector('[data-use]');
  await settled(site);
  check('the admin is not counted', same(uses(), now), uses());
  const shown = await site.locator('[data-use="visit"] dd').first().textContent();
  check('…and reads the sum', Number(shown) === now.visit, shown);
  await done(site);

  const q = await visit({ who: await person('someone') });
  await settled(q);
  check(
    'someone signed in counts as both',
    same(uses(), { visit: now.visit + 1, account: now.account + 1 }),
    uses(),
  );
  await done(q);
});
// A screen that falls says so, and the admin learns of it, with nothing of who met it.
await scenario(async () => {
  const admin = await person('site-admin');
  await makeAdmin(admin);
  const p = await visit({ who: await person('someone') });
  await p.evaluate(() => {
    // Drawing the choice of a theme now throws.
    const { map } = Array.prototype;
    Array.prototype.map = function (...args) {
      if (this.some((item) => item?.value === 'dark')) throw new TypeError('the test fell');
      return map.apply(this, args);
    };
  });
  const [sent] = await Promise.all([
    p.waitForRequest(/\/errors$/),
    p.waitForSelector('main.failed'),
    p.click('#account'),
  ]);
  check('an error is sent with no account', !sent.headers().authorization, sent.headers());
  await sent.response();
  const kept = row('SELECT * FROM errors');
  check(
    '…as what fell, and the screen',
    kept.message === 'TypeError: the test fell' && kept.screen === 'account' && kept.crash === 1,
    kept,
  );
  p.errors.length = 0;
  await done(p);
  const site = await visit({ who: admin, path: 'account/admin' });
  await site.waitForSelector('#errors li');
  await site.click('[data-error]');
  await site.waitForSelector('#errors', { state: 'detached' });
  check('the admin reads it, and it goes once handled', !row('SELECT 1 FROM errors'));
  await done(site);
});
// The network drops while the page's code is on its way.
await scenario(async () => {
  const admin = await person('site-admin');
  await makeAdmin(admin);
  const p = await visit({ who: admin, path: 'account' });
  let down = true;
  await p.route(/\/assets\/AdminPage-[^/]*\.js/, (route) =>
    down ? route.abort() : route.continue(),
  );
  await p.click('[data-go="account/admin"]');
  await p.waitForSelector('main.failed');
  down = false;
  p.errors.length = 0; // The failure is told, as it should be.
  await p.click('main.failed button');
  await p.click('#account');
  await p.click('[data-go="account/admin"]');
  await p.waitForSelector('#findPerson');
  check('a page whose code did not come opens on the next try, with no refresh', true);
  await done(p);
});
