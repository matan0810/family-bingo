// Signing in with Google, opening a group, and joining one by its invite: the whole way, on the
// real Worker.
import { NEW_PLAYER, PLAYERS, PRIVACY, TITLE, UNKNOWN } from '../../fixtures.mjs';
import { check, done, isOpen, scenario, settled } from '../harness.mjs';
import { as, checkStage, db, group, inviteTo, SITE, visit } from '../server.mjs';

const [OWNER, FRIEND, WAITS] = PLAYERS;
const signIn = async (p, name) => {
  // Only on the way to Google: on the site's own requests the server's CORS would refuse it.
  await p.route(/\/auth\/google\?/, (route) =>
    route.continue({ headers: { ...route.request().headers(), 'x-person': name } }),
  );
  const stage = await p.getAttribute('#app', 'data-stage');
  check(
    `${stage}: the privacy page is linked beside the button`,
    await p.isVisible('section:has(.google) a[href*="/privacy.html"]'),
  );
  await p.click('.google');
};

console.log('— signing in, groups, the invite');
await scenario(async () => {
  const p = await visit();
  const shown = () => p.textContent('.written');
  const [title, , part, kept] = PRIVACY.words.he;
  await p.route('**/privacy.html', (route) => route.abort());
  await p.click('a[href*="/privacy.html"]');
  await p.waitForSelector('#privacyDlg [data-act="again"]');
  check('unread, it is a link', await p.isVisible('#privacyDlg a[href*="/privacy.html"]'));
  await p.unroute('**/privacy.html');
  await p.click('#privacyDlg [data-act="again"]');
  await p.waitForSelector('#privacyDlg .written');
  check(
    'the privacy page opens over the screen, in this language alone',
    (await shown()).includes(kept) && !(await shown()).includes(PRIVACY.words.en[3]),
  );
  check('…without its title twice', !(await shown()).includes(title));
  const top = () => p.evaluate(() => document.querySelector('#privacyDlg .dlg').scrollTop);
  await p.click(`.written a:has-text("${part}")`);
  check('…a link within it goes to its part', (await top()) > 0, await top());
  check('…and stays here', p.url().endsWith('#/privacy'), p.url());
  await p.goBack();
  await settled(p);
  check('…and the back button closes it', !(await isOpen(p, 'privacyDlg')));
  await done(p);
});
await scenario(async () => {
  const p = await visit();
  await checkStage('a new visitor is asked to sign in', p, 'signin');
  const phone = p.viewportSize();
  const over = [];
  for (const [width, height] of [
    [320, 568],
    [375, 553],
    [430, 740],
    [844, 390],
    [1024, 600],
  ]) {
    await p.setViewportSize({ width, height });
    await settled(p);
    if (await p.evaluate(() => document.documentElement.scrollHeight > window.innerHeight))
      over.push(`${width}x${height}`);
  }
  check('the first screen fits every window, with nothing to scroll', !over.length, over);
  await p.setViewportSize(phone);
  const cell = (k) => p.locator('.live button').nth(k);
  const middle = () => p.evaluate(() => document.querySelectorAll('.live button')[4].offsetTop);
  const beckoning = await middle();
  await cell(1).click();
  check('the cell that beckons is in its place', (await middle()) === beckoning);
  check('a tap marks a cell of the card', (await cell(1).getAttribute('aria-pressed')) === 'true');
  await cell(1).click();
  check('…and another takes it off', (await cell(1).getAttribute('aria-pressed')) === 'false');
  await cell(4).click();
  check('two in a line are no bingo yet', (await p.innerText('.live .yay')) === '');
  const width = () => p.evaluate(() => document.querySelector('.live .mini').offsetWidth);
  const before = await width();
  await cell(8).click();
  await p.waitForSelector('.live .cheers .yay');
  check('three in a line are a bingo', true);
  check('…and the card keeps its shape', (await width()) === before);
  check(
    '…with nothing past the sides',
    await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  );
  await p.waitForSelector('.live .mini:not(.cheers)');
  check(
    '…and then another card comes, with nothing marked',
    (await p.locator('.live [aria-pressed="true"]').count()) === 0,
  );
  await signIn(p, 'cancels');
  await checkStage('a sign-in that was cancelled says so', p, 'signed');
  await p.waitForSelector('[role="alert"]');
  await signIn(p, OWNER);
  await checkStage('…and works the next time: no groups yet', p, 'home');
  check('nothing of the sign-in stays in the address', !p.url().includes('signed-in'), p.url());
  await p.click('[data-act="new-group"]');
  await settled(p);
  check('my name from Google is offered', (await p.inputValue('#groupName')) === OWNER);
  await p.fill('#groupTitle', TITLE);
  await p.click('form button[type="submit"]');
  await checkStage('a new group opens on its game', p, 'entry');
  await p.waitForSelector('#grp [data-link]');
  check('…with its invite in sight', await isOpen(p, 'setDlg'));
  const link = await p.getAttribute('#grp [data-link]', 'data-link');
  check('the invite is an address of the site', link.startsWith(`${SITE}#/join/`), link);
  await p.fill('#grpNew', WAITS);
  await p.click('[data-grp="add"]');
  await p.waitForSelector('#grpPeople li >> nth=1');

  const q = await visit({ path: link.slice(link.indexOf('#/') + 2) });
  await checkStage('the invite opens for someone not signed in', q, 'join');
  check('…with the name of the group', (await q.textContent('h1')) === TITLE);
  check('…and leaves the address at once', q.url().endsWith('#/join'), q.url());
  await signIn(q, FRIEND);
  await q.waitForSelector(`[data-name="${WAITS}"]`);
  check(
    'after signing in, only the free names can be chosen',
    (await q.locator('[data-name]').count()) === 1,
  );
  await q.click('[data-act="new-name"]');
  await q.fill('#myName', OWNER);
  await q.click('.newname button');
  await q.waitForSelector('#toast.show');
  await checkStage('a name someone has is refused', q, 'join');
  await q.fill('#myName', FRIEND);
  await q.click('.newname button');
  await checkStage('a new name goes in', q, 'entry');
  check('…as that player', (await q.getAttribute('#me', 'aria-label')).includes(FRIEND));

  await p.waitForSelector(`#grpPeople li:has-text("${FRIEND}")`);
  check('the owner sees them come in, with nothing to refresh', true);

  const r = await visit({ path: link.slice(link.indexOf('#/') + 2) });
  await signIn(r, UNKNOWN);
  await r.waitForSelector(`[data-name="${WAITS}"]`);
  r.refuse = true;
  await r.click(`[data-name="${WAITS}"]`);
  await checkStage('taking a name asks first', r, 'join');
  await r.click(`[data-name="${WAITS}"]`);
  await checkStage('a name that waited is taken', r, 'entry');
  check('…by its own name', (await r.getAttribute('#me', 'aria-label')).includes(WAITS));
  for (const page of [p, q, r]) await done(page);
});
await scenario(async () => {
  // Two who are in no other group.
  const g = await group(PLAYERS.slice(3, 5));
  const friend = g.people[1];
  const p = await visit({ who: friend });
  await checkStage('the site opens on my games', p, 'home');
  await p.click(`[data-group="${g.title}"] button`);
  await checkStage('…and one tap goes into one', p, 'entry');
  await p.goto(`${SITE}#/${inviteTo(g)}`);
  await checkStage('an invite to a group I am in goes in', p, 'entry');
  await p.goto(`${SITE}#/join/${g.id}/wrong`);
  await checkStage('a broken invite says so', p, 'join');
  await p.click('[data-act="home"]');
  await checkStage('…and leads home', p, 'home');
  await p.click('#account');
  await p.click('[data-set="logout"]');
  await checkStage('signing out asks for a sign-in again', p, 'signin');
  const kept = await p.evaluate(() =>
    ['account', 'group', 'view', 'groups', 'uncovered', 'emoji', 'passport'].filter((k) =>
      localStorage.getItem(`family-bingo:${k}`),
    ),
  );
  check('…and leaves nothing on the device', !kept.length, kept);
  check(
    '…nor a session at the server',
    (await as(friend, 'GET', '/me').catch(() => null)) === null,
  );
  await done(p);
});
await scenario(async () => {
  const g = await group([OWNER, FRIEND, NEW_PLAYER], 'other');
  const [, friend, leaver] = g.people;
  const p = await visit({ who: friend, group: g });
  db.prepare('DELETE FROM sessions').run();
  await p.reload();
  await checkStage('a session that ended asks for a sign-in', p, 'signin');
  const q = await visit({ who: leaver, group: g });
  await checkStage('and so on every phone', q, 'signin');
  check('nobody left the group for it', (await countIn(g)) === 3);
  await done(p);
  await done(q);
});
async function countIn(g) {
  return db
    .prepare('SELECT COUNT(*) AS n FROM members WHERE group_id = ? AND user IS NOT NULL')
    .get(g.id).n;
}
