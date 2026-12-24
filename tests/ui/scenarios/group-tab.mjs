// The group's tab: what each role sees and may do, on the real Worker.
import { NEW_PLAYER, PLAYERS, TITLE, TITLE2 } from '../../fixtures.mjs';
import { check, done, scenario, settled, sheet } from '../harness.mjs';
import { checkStage, db, group, inviteTo, viewOf, visit } from '../server.mjs';

const FAMILY = PLAYERS.slice(0, 4);
const tabs = (p) => p.locator('[data-tab]').count();

console.log('— the group: people, roles, the log, the danger zone');
await scenario(async () => {
  const g = await group(FAMILY);
  const { owner, admin } = g;
  const player = g.people[2];
  const member = async (one) => (await viewOf(g, owner)).members.find((m) => m.id === one.id);

  const q = await visit({ who: player, group: g });
  await sheet(q, 'game');
  check('a player sees who is in', (await q.locator('#grpPeople li').count()) === FAMILY.length);
  check(
    '…and nothing to change',
    (await tabs(q)) === 2 && !(await q.locator('#grp button, #grp input, #grp details').count()),
  );
  const a = await visit({ who: admin, group: g });
  await sheet(a, 'game');
  check(
    'an admin sees the log too',
    (await a.locator('#grpLog').count()) === 1 &&
      (await a.locator('#grp [data-do="free"]').count()) === FAMILY.length - 2 &&
      !(await a.locator('#grpDanger, .inv').count()),
  );

  const p = await visit({ who: owner, group: g });
  await sheet(p, 'game');
  await p.fill('#grpTitle', TITLE2);
  await p.click('#grp form >> nth=0 >> button');
  await q.waitForFunction((title) => document.title === title, TITLE2);
  check('a new name for the group shows for all', true);

  const act = async (one, what) => {
    await p.click(`[data-member="${one.name}"] summary`);
    await p.click(`[data-member="${one.name}"] [data-do="${what}"]`);
    await settled(p);
  };
  await act(player, 'role');
  check('the owner makes an admin', (await member(player)).role === 'admin');
  await q.waitForSelector('[data-tab="admin"]');
  check('…who has the tab for it at once', (await tabs(q)) === 3);

  await p.click('#grpLog summary');
  await p.waitForSelector('.log li');
  check('the log says it', (await p.textContent('.log li >> nth=0')).includes(player.name));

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

  check('a link this phone did not make is not known', !(await p.locator('[data-link]').count()));
  await p.click('[data-grp="new-link"]');
  await p.waitForSelector('[data-link]');
  const old = await visit({ path: inviteTo(g) });
  await checkStage('a new link ends the last one', old, 'join');
  check('…which says so', await old.isVisible('[role="alert"]'));

  await act(admin, 'offer');
  await a.waitForSelector('[data-grp="accept"]');
  check('nothing passes before it is accepted', (await member(owner)).role === 'owner');
  await a.click('[data-grp="accept"]');
  await a.waitForSelector('.inv');
  check('the group is handed over', (await member(admin)).role === 'owner');
  await p.waitForSelector('.inv', { state: 'detached' });
  check('…and the last owner has an admin’s tab', true);

  await a.click('#grpDanger summary');
  a.promptAnswer = 'x';
  await a.click('[data-grp="delete"]');
  await a.waitForSelector('#toast.show');
  await settled(a);
  check('deleting takes the right name', db.prepare('SELECT 1 FROM groups').get() !== undefined);
  const [file] = await Promise.all([a.waitForEvent('download'), a.click('[data-grp="export"]')]);
  check('a backup is downloaded', file.suggestedFilename().endsWith('.json'));

  await sheet(q, 'me');
  await q.click('[data-set="quit"]');
  await checkStage('leaving the group leads to my groups', q, 'groups');
  a.promptAnswer = TITLE2;
  await a.click('[data-grp="delete"]');
  await checkStage('the group is deleted', a, 'groups');
  await checkStage('…for whoever was in it', p, 'groups');
  check('and nothing of it stays', db.prepare('SELECT 1 FROM members').get() === undefined);
  for (const page of [p, q, a, old]) await done(page);
});
await scenario(async () => {
  const g = await group(FAMILY.slice(0, 2), TITLE);
  const [owner, friend] = g.people;
  const p = await visit({ who: owner, group: g });
  await sheet(p, 'me');
  check('an owner cannot just leave', !(await p.locator('[data-set="quit"]').count()));
  p.promptAnswer = 'מחיקה';
  await p.click('#accountDanger summary');
  await p.click('[data-set="delete-account"]');
  await p.waitForSelector('#toast.show');
  await checkStage('…nor delete the account under the others', p, 'entry');
  const q = await visit({ who: friend, group: g });
  await sheet(q, 'me');
  q.promptAnswer = 'מחיקה';
  await q.click('#accountDanger summary');
  await q.click('[data-set="delete-account"]');
  await checkStage('an account is deleted by its person', q, 'signin');
  check('…with its place in the group', (await viewOf(g, owner)).members.length === 1);
  await done(p);
  await done(q);
});
