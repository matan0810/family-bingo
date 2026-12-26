// UI checks: how the results are uncovered at the end
import { PLAYERS as P, ROLE } from '../../fixtures.mjs';
import {
  check,
  choice,
  closeSheet,
  done,
  isOpen,
  pagesOf,
  scenario,
  settled,
  sheet,
} from '../harness.mjs';
import { cardOf, open, row } from '../server.mjs';

const count = (g, name) => cardOf(g, name).filter((c) => c.at !== null).length;
const results = (p) => p.waitForSelector('#winner');
/** The winner is told nowhere on the page. */
const secret = async (p) => {
  const most = Math.max(...P.map((x) => count(p.game, x)));
  const text = await p.textContent('#app');
  return !(await p.locator('#winner').count()) && !text.includes(`${most}/`);
};

console.log('— uncovering the results');
await scenario(async () => {
  const p = await open('ended', { covered: true, path: '' });
  const home = await p.textContent('.game');
  check('at home the winner is not told yet', home.includes('מחכות'), home);
  await p.click('.game button');
  await p.waitForSelector('#ceremony');
  check('places: it starts covered', await secret(p));
  const cards = await p.locator('.blank').count();
  await p.click('[data-act="uncover"]');
  check(
    '…the last place first',
    (await p.locator('.everyone .in').count()) === 1 &&
      (await p.textContent('#ceremony h2')).includes(`מקום ${P.length}`),
    await p.textContent('#ceremony h2'),
  );
  for (let k = 1; k <= cards; k++) await p.click('[data-act="uncover"]');
  await results(p);
  check('…and at the end the winner', true);
  await p.reload();
  await results(p);
  check('it is uncovered once', true);
  check('the results have one button: sharing', (await p.locator('.podium button').count()) === 1);
  await sheet(p);
  await p.click('[data-set="replay"]');
  await settled(p);
  check('…or again, from the settings', (await secret(p)) && !(await isOpen(p, 'setDlg')));
  await sheet(p);
  check('…which do not offer it meanwhile', !(await p.locator('[data-set="replay"]').count()));
  await closeSheet(p);
  await p.click('[data-act="skip"]');
  await results(p);
  await p.click('#everyone button >> nth=0');
  const other = await p.getAttribute('#everyone li >> nth=0', 'data-player');
  check(
    'a small card opens in large',
    (await p.locator('#boardDlg[open] .board').count()) === 1 &&
      (await p.textContent('#boardDlg')).includes(other),
  );
  await done(p);
});
await scenario(async () => {
  const p = await open('ended', { covered: true, ceremony: 'race' });
  check('race: everyone is at the start', (await p.locator('.race li').count()) === P.length);
  check('…and the winner is not told', await secret(p));
  await p.click('[data-act="uncover"]');
  await results(p);
  check('…until the drive ends', true);
  await done(p);
});
await scenario(async () => {
  const p = await open('ended', { covered: true, ceremony: 'cards' });
  check('cards: all face down', (await p.locator('[data-turn]:enabled').count()) === P.length);
  check('…and the winner is not told', await secret(p));
  for (const name of P) await p.click(`[data-turn="${name}"]`);
  await results(p);
  check('…until all are turned', true);
  await done(p);
});
await scenario(async () => {
  const p = await open('ended', { admin: true });
  const { ceremony } = row('SELECT ceremony FROM groups WHERE id = ?', p.game.id);
  check('it is from the last to the first until chosen', ceremony === 'places', ceremony);
  await sheet(p, 'reveal');
  await p.click(choice('ceremony', 1));
  await settled(p);
  const now = row('SELECT ceremony FROM groups WHERE id = ?', p.game.id).ceremony;
  check('an admin chooses another, also after the end', now === 'race', now);
  await done(p);
  const q = await open('ended', { me: ROLE.player });
  await sheet(q);
  check('…a player does not', !(await pagesOf(q)).includes('reveal'));
  await done(q);
});
