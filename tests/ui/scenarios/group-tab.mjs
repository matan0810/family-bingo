// The game's settings: what each role sees and may do, on the real Worker.
import { NEW_PLAYER, PLAYERS, TITLE, TITLE2 } from '../../fixtures.mjs';
import { check, done, pagesOf, scenario, settled, sheet } from '../harness.mjs';
import { checkStage, db, group, inviteTo, run, SITE, viewOf, visit } from '../server.mjs';

const FAMILY = PLAYERS.slice(0, 4);

console.log('— the group: people, roles, the log, the danger zone');
await scenario(async () => {
  const g = await group(FAMILY);
  const { owner, admin } = g;
  const player = g.people[2];
  const member = async (one) => (await viewOf(g, owner)).members.find((m) => m.id === one.id);

  const q = await visit({ who: player, group: g });
  await sheet(q, 'people');
  check('a player sees who is in', (await q.locator('#grpPeople li').count()) === FAMILY.length);
  check('…and nothing to change', !(await q.locator('#grp :is(button, input, details)').count()));
  const a = await visit({ who: admin, group: g });
  await sheet(a);
  const pages = await pagesOf(a);
  check(
    'an admin has the log and the game’s name, and nothing that deletes',
    pages.includes('log') && pages.includes('name') && !pages.includes('danger'),
    pages,
  );
  await sheet(a, 'people');
  check(
    '…and may free a name',
    (await a.locator('#grp [data-do="free"]').count()) === FAMILY.length - 2,
  );
  const linkOn = async (page) => {
    await page.waitForSelector('[data-link]');
    return (await page.getAttribute('[data-link]', 'data-link')).split('#/')[1];
  };
  check('…and has the invite, on a phone that did not make it', (await linkOn(a)) === inviteTo(g));
  check('…but no new one in its place', !(await a.locator('[data-grp="new-link"]').count()));

  const p = await visit({ who: owner, group: g });
  await sheet(p, 'name');
  const save = p.locator('#page-name [type="submit"]');
  check('the save button is always in sight, and waits for a change', await save.isDisabled());
  await p.fill('#grpTitle', TITLE2);
  await save.click();
  await p.waitForSelector('#menu');
  check('…and says it was saved', (await p.textContent('#toast')).includes('נשמר'));
  await q.waitForFunction((title) => document.title === title, TITLE2);
  check('a new name for the group shows for all', true);

  await sheet(p, 'people');
  const act = async (one, what) => {
    await p.click(`[data-member="${one.name}"] summary`);
    await p.click(`[data-member="${one.name}"] [data-do="${what}"]`);
    await settled(p);
  };
  await act(player, 'role');
  check('the owner makes an admin', (await member(player)).role === 'admin');
  await sheet(q);
  await q.waitForSelector('.next');
  check('…who has the next step at once', (await pagesOf(q)).includes('log'));

  await sheet(p, 'log');
  await p.waitForSelector('.log li');
  check('the log says it', (await p.textContent('.log li >> nth=0')).includes(player.name));
  await sheet(p, 'people');

  const [, , , other] = g.people;
  await act(other, 'free');
  check('a name is freed for its person to join again', (await member(other)).waiting === true);
  await a.click(`[data-member="${player.name}"] summary`).catch(() => undefined);
  check(
    '…by an admin only when it is not an admin’s',
    !(await a.locator(`[data-member="${player.name}"] [data-do="free"]`).count()),
  );

  await p.fill('#grpNew', NEW_PLAYER);
  await p.click('[data-grp="add"]');
  await p.waitForSelector(`[data-member="${NEW_PLAYER}"]`);
  check('a name is added for someone to come', true);
  p.refuse = true;
  await act({ name: NEW_PLAYER }, 'remove');
  check('taking someone out asks', await p.locator(`[data-member="${NEW_PLAYER}"]`).count());
  await p.click(`[data-member="${NEW_PLAYER}"] [data-do="remove"]`);
  await p.waitForSelector(`[data-back="${NEW_PLAYER}"]`);
  await p.click(`[data-back="${NEW_PLAYER}"]`);
  await p.waitForSelector(`[data-member="${NEW_PLAYER}"]`);
  check('…and they can be brought back', true);

  const last = await linkOn(p);
  await p.click('[data-grp="new-link"]');
  await p.waitForFunction(
    (was) => !document.querySelector('[data-link]')?.dataset.link.endsWith(was),
    last,
  );
  await a.waitForFunction(
    (now) => document.querySelector('[data-link]')?.dataset.link.endsWith(now),
    await linkOn(p),
  );
  check('a new link shows at once to the other admins too', true);
  const old = await visit({ path: inviteTo(g) });
  await checkStage('a new link ends the last one', old, 'join');
  check('…which says so', await old.isVisible('[role="alert"]'));

  await sheet(p, 'danger');
  p.promptAnswer = 'x';
  await p.click('[data-grp="delete"]');
  await settled(p);
  check('deleting takes the right name', db.prepare('SELECT 1 FROM groups').get() !== undefined);

  await q.click('#setDlg .x');
  await q.click('#me');
  await q.click('[data-set="quit"]');
  await checkStage('leaving the group leads home', q, 'home');
  p.promptAnswer = TITLE2;
  await p.click('[data-grp="delete"]');
  await checkStage('the group is deleted', p, 'home');
  await checkStage('…for whoever was in it', a, 'home');
  check('and nothing of it stays', db.prepare('SELECT 1 FROM members').get() === undefined);
  for (const page of [p, q, a, old]) await done(page);
});
await scenario(async () => {
  // A link from before the server kept it, on the phone that made it.
  const g = await group(FAMILY.slice(0, 2), TITLE);
  const forget = () => run('UPDATE groups SET invite_sealed = NULL WHERE id = ?', g.id);
  forget();
  const a = await visit({ who: g.admin, group: g, path: 'settings/people' });
  await a.waitForFunction(() => /הבעלים/.test(document.querySelector('.inv')?.textContent ?? ''));
  check('a link nobody knows any more says who can make another', true);
  const p = await visit({
    who: g.owner,
    group: g,
    path: 'settings/people',
    saved: { 'family-bingo:invites': JSON.stringify({ [g.id]: g.invite }) },
  });
  await p.waitForSelector('[data-link]');
  const shown = await p.getAttribute('[data-link]', 'data-link');
  check('an old link is handed over, and is the same', shown.endsWith(inviteTo(g)), shown);
  const kept = () => p.evaluate(() => localStorage.getItem('family-bingo:invites'));
  check('…and leaves the device', !(await kept())?.includes(g.id), await kept());
  await a.reload();
  await a.waitForSelector('[data-link]');
  check('…for the other admins too', true);
  await done(a);
  await done(p);
});
await scenario(async () => {
  const g = await group(FAMILY.slice(0, 2), TITLE);
  const [owner, friend] = g.people;
  const p = await visit({ who: owner, group: g });
  await p.click('#me');
  check('an owner cannot just leave', !(await p.locator('[data-set="quit"]').count()));
  await p.click('#meDlg .x');
  p.promptAnswer = 'מחיקה';
  await p.goto(`${SITE}#/account`);
  await p.click('[data-set="delete-account"]');
  await p.waitForSelector('#toast.show');
  await checkStage('…nor delete the account under the others', p, 'home');
  const q = await visit({ who: friend, path: 'account' });
  q.promptAnswer = 'מחיקה';
  await q.click('[data-set="delete-account"]');
  await checkStage('an account is deleted by its person', q, 'signin');
  check('…with its place in the group', (await viewOf(g, owner)).members.length === 1);
  await done(p);
  await done(q);
});
