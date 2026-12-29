// UI checks: slow or no reception: what is done here while an answer is still on its way
import { NEWS, PLAYERS, ROLE, TITLE, TITLE2, UNKNOWN } from '../../fixtures.mjs';
import { ME, check, done, isOpen, scenario, settled, sheet, typed } from '../harness.mjs';
import {
  as,
  cardOf,
  checkStage,
  game,
  group,
  inviteTo,
  makeAdmin,
  open,
  person,
  row,
  run,
  visit,
} from '../server.mjs';

/** Holds back the requests to such an address, until what it returns is called. */
async function hold(p, address) {
  let go;
  const held = new Promise((done) => (go = done));
  await p.route(address, async (route) => {
    await held;
    await route.continue();
  });
  return go;
}
const sent = (p, address) =>
  p.waitForRequest((r) => r.method() === 'POST' && address.test(r.url()));
const other = PLAYERS.find((p) => p !== ME && p !== ROLE.admin);
/** Another game of whoever owns this one. */
const second = (g) => as(g.owner, 'POST', '/groups', { title: TITLE2, name: g.owner.name });
const card = (title) => `[data-group="${title}"] button`;
const back = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

console.log('— slow reception');
await scenario(async () => {
  const g = await game({ status: 'play' });
  await second(g);
  const p = await visit({ who: g.owner, group: g });
  const go = await hold(p, /\/mark$/);
  const { id } = cardOf(g, ME).find((c) => c.at === null);
  await p.click(`[data-cell="${g.key(id)}"]`);
  await Promise.all([sent(p, /\/mark$/), p.click('#cellMark')]);
  await p.click('#home');
  await p.click(card(TITLE2));
  await checkStage('another game opens while a mark in the last one is on its way', p, 'entry');
  go();
  await settled(p);
  check('…and the mark arrives', cardOf(g, ME).find((c) => c.id === id).at !== null);
  await done(p);
});
await scenario(async () => {
  const p = await open('entry');
  const go = await hold(p, /\/predictions$/);
  await p.click(`[data-write="${ROLE.admin}"]`);
  await p.fill('#text', typed);
  await Promise.all([sent(p, /\/predictions$/), p.click('#add [type="submit"]')]);
  await p.click('#writeDlg .x');
  await p.click(`[data-write="${other}"]`);
  await p.fill('#text', UNKNOWN);
  go();
  await settled(p);
  check('a prediction that was saved late leaves the next one open', await isOpen(p, 'writeDlg'));
  check('…with its words', (await p.inputValue('#text')) === UNKNOWN);
  await p.click('#writeDlg .x');
  await p.click(`[data-write="${ROLE.admin}"]`);
  check('…and is written no more', (await p.inputValue('#text')) === '');
  await p.click('#writeDlg .x');

  const late = await hold(p, /\/text$/);
  await p.locator('[data-edit]').first().click();
  await p.fill('#editText', typed);
  await Promise.all([sent(p, /\/text$/), p.click('#editSave')]);
  await p.click('#editDlg .x');
  await p.click(`[data-write="${other}"]`);
  late();
  await settled(p);
  check('so does another wording', await isOpen(p, 'writeDlg'));
  await done(p);
});
await scenario(async () => {
  const p = await open('entry', { admin: true });
  const go = await hold(p, /\/title$/);
  await sheet(p, 'name');
  await p.fill('#grpTitle', TITLE2);
  await Promise.all([sent(p, /\/title$/), p.click('#setDlg [type="submit"]')]);
  await p.click('#setDlg .x');
  go();
  await p.waitForSelector('#toast.show');
  await settled(p);
  check(
    'a name saved after its page was closed does not open the settings',
    !(await isOpen(p, 'setDlg')),
    p.url(),
  );
  check('…and is saved', row('SELECT name FROM groups WHERE id = ?', p.game.id).name === TITLE2);
  await done(p);
});
await scenario(async () => {
  const p = await open('entry', { me: ROLE.player });
  const g = p.game;
  const kept = () => p.evaluate(() => localStorage.getItem('family-bingo:view'));
  check('a game is kept on the device', Boolean(await kept()));
  await as(g.owner, 'DELETE', `/groups/${g.id}/members/${g.who[ROLE.player].id}`);
  await checkStage('whoever was removed is led home', p, 'home');
  check('…and nothing of the game stays on their device', (await kept()) === null);
  await done(p);
});
await scenario(async () => {
  const g = await game();
  await second(g);
  const p = await visit({ who: g.owner });
  const length = () => p.evaluate(() => history.length);
  const before = await length();
  // The second tap comes while the car is on its way.
  await p
    .locator('.game button')
    .last()
    .evaluate((b) => {
      b.click();
      b.click();
    });
  await p.waitForSelector('#app[data-stage="entry"]');
  await settled(p);
  await p.goBack();
  await checkStage('two quick taps go in once: one step back is home', p, 'home');
  check('…with one step in the history', (await length()) === before + 1, await length());

  run('UPDATE groups SET name = ? WHERE id = ?', UNKNOWN, g.id);
  await back(p);
  await p.waitForSelector(card(UNKNOWN));
  check('coming back to my games, they are read again', true);
  await done(p);
});
await scenario(async () => {
  const p = await open('entry', { admin: true });
  const go = await hold(p, /\/names$/);
  await sheet(p, 'people');
  await p.fill('#grpNew', UNKNOWN);
  // Tapped again, as nothing seems to happen.
  await Promise.all([sent(p, /\/names$/), p.press('#grpNew', 'Enter')]);
  await p.press('#grpNew', 'Enter');
  go();
  await settled(p);
  check(
    'a name added with two quick taps is added once',
    (await p.locator('#grpPeople').innerText()).includes(UNKNOWN) &&
      (await p.inputValue('#grpNew')) === '',
  );
  check(
    '…and is not told of as taken',
    !(await p.locator('#toast.show').count()),
    await p.textContent('#toast'),
  );
  await done(p);
});
await scenario(async () => {
  const admin = await person('site-admin');
  await makeAdmin(admin);
  await as(admin, 'POST', '/admin/message', { he: NEWS.he, days: 1 });
  const p = await visit({ who: admin, path: 'account/admin' });
  await p.route(/\/(me|site)$/, (route) => route.abort());
  await p.reload();
  const refused = '#accountDlg [role="alert"]';
  await p.waitForSelector(refused);
  check(
    'the admin’s page, opened with no reception, says so',
    (await p.innerText(refused)).includes('📵'),
  );
  check('…and the site’s message is not here', !(await p.locator('#news').count()));
  await p.unroute(/\/(me|site)$/);
  await p.click('#accountDlg [data-act="again"]');
  await p.waitForSelector('#findPerson');
  check('…and another try opens it', true);
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  await p.waitForSelector('#news', { state: 'attached' });
  check('back in reception, the message comes', true);
  await done(p);
});
await scenario(async () => {
  const g = await group(PLAYERS.slice(0, 2));
  const p = await visit({ path: inviteTo(g) });
  await p.route(/\/auth\/google\?/, (route) =>
    route.continue({ headers: { ...route.request().headers(), 'x-person': UNKNOWN } }),
  );
  await checkStage('an invite', p, 'join');
  await p.route(/\/auth\/session$/, (route) => route.abort());
  await p.click('.google');
  await checkStage('a sign-in that ended with no reception says so', p, 'signed');
  await p.waitForSelector('[role="alert"]');
  check(
    '…by its name',
    (await p.textContent('[role="alert"]')).includes('📵'),
    await p.textContent('[role="alert"]'),
  );
  await p.unroute(/\/auth\/session$/);
  await p.click('.google');
  await checkStage('…and the next try is back at the invite', p, 'join');
  check('…to the same game', (await p.textContent('h1')) === TITLE);
  await done(p);
});
