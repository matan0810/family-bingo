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
import { as, cardOf, game, open, row, visit } from '../server.mjs';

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
  // A game that ends for real: its stamp is written as it ends.
  const g = await game({ status: 'play' });
  await as(g.owner, 'POST', `/groups/${g.id}/phase`, { from: 'play', to: 'ended' });
  const p = await visit({ who: g.who[ROLE.owner], group: g });
  await p.click('[data-act="skip"]');
  await p.waitForSelector('#stamping[open]');
  check(
    'then the trip is stamped in my passport',
    (await p.locator('#stamping .stamp').count()) === 1,
  );
  await p.click('[data-act="to-passport"]');
  await p.waitForSelector('#passportDlg[open] .stamps li');
  check('…which opens at that stamp', true);
  await p.click('#passportDlg .dlg-head .x');
  await p.click('.game button');
  await results(p);
  check(
    '…and the results stand, with no second stamping',
    !(await p.locator('#stamping[open]').count()),
  );
  await done(p);
  const q = await visit({ who: g.who[ROLE.admin], group: g });
  await q.click('[data-act="skip"]');
  await q.click('#stamping [data-act="to-results"]');
  await settled(q);
  check(
    'it can be closed',
    !(await q.locator('#stamping[open]').count()) && (await q.isVisible('#winner')),
  );
  await done(q);
});
await scenario(async () => {
  const p = await open('entry', { path: 'settings/stamp' });
  const stamp = () => row('SELECT stamp FROM groups WHERE id = ?', p.game.id).stamp;
  check('a stamp is left to chance until chosen', stamp() === '', stamp());
  const all = [];
  for (const name of ['shape', 'ink', 'font', 'border']) {
    await p.click(`[data-picks="${name}"] [aria-pressed="false"] >> nth=0`);
    all.push(await p.getAttribute(`[data-picks="${name}"] [aria-pressed="true"]`, 'data-value'));
  }
  await p.click('[data-act="keep"]');
  await p.waitForSelector('#menu');
  check('its admin designs it, by one save', stamp() === all.join(' '), stamp());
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
