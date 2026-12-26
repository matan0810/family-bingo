// UI checks: the site's admin: finding one person by name, and deleting them for good
import { ITEMS, PLAYERS as P, ROLE } from '../../fixtures.mjs';
import { check, done, scenario, settled } from '../harness.mjs';
import { game, makeAdmin, person, row, visit } from '../server.mjs';

const find = async (p, title, name) => {
  await p.fill('#adminTitle', title);
  await p.fill('#adminName', name);
  await p.click('#accountDlg [type="submit"]');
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
