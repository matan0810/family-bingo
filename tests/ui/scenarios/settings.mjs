// UI checks: settings, dialogs, emoji, logo
import { PLAYERS as P, ROLE } from '../../fixtures.mjs';
import { EMOJIS, VERSION } from '../../source.mjs';
import {
  ME,
  check,
  closeSheet,
  done,
  isOpen,
  ready,
  scenario,
  settled,
  sheet,
} from '../harness.mjs';
import { open, row } from '../server.mjs';

const tabs = (p) =>
  p.locator('#setTabs [data-tab]:visible').evaluateAll((b) => b.map((x) => x.dataset.tab));

console.log('— settings, dialogs, emoji, logo');
await scenario(async () => {
  const p = await open('entry');
  await p.click('#who');
  check('settings open from the header', await isOpen(p, 'setDlg'));
  check(
    'the version is shown in the settings',
    (await p.locator('#version').textContent()) === `v${VERSION}`,
    await p.locator('#version').textContent(),
  );
  await p.mouse.click(5, 5);
  check('tapping outside closes a dialog', !(await isOpen(p, 'setDlg')));
  await p.click('#who');
  await p.click('#setDlg .dlg-head .x');
  check('✕ closes the dialog', !(await isOpen(p, 'setDlg')));
  await p.click('.hello .av');
  check(
    'emoji picker: every emoji is an option',
    (await p.locator('#emojis button').count()) === EMOJIS.length,
  );
  check(
    'emojis of other players are disabled',
    (await p.locator('#emojis button:disabled').count()) === P.length - 1,
  );
  const free = EMOJIS[P.length]; // nobody has it: players get emojis by their place in the list
  await p.click(`[data-e="${free}"]`);
  await settled(p);
  const { emoji } = row('SELECT emoji FROM members WHERE id = ?', p.game.who[ME].id);
  check('the emoji is kept', emoji === free, emoji);
  await p.click('[data-act="howto"]');
  check(
    'how-to opens as a dialog with steps',
    (await isOpen(p, 'howDlg')) && (await p.locator('#steps li').count()) > 0,
  );
  await p.click('#howDlg .dlg-head .x');
  await p.click('#logo');
  await settled(p);
  check('logo opens the welcome screen', await p.isVisible('.welcome'));
  await p.goBack();
  await settled(p);
  check('back button returns to the game', await p.isVisible('#add'));
  await p.click('#logo');
  await p.click('[data-act="start"]');
  await settled(p);
  check("'יאללה' returns too", await p.isVisible('#add'));
  await done(p);
});
// one settings sheet: a tab per role, and nothing about running the game on the page itself
await scenario(async () => {
  const p = await open('entry');
  check(
    'no admin panel on the page',
    !(await p.locator('#app [data-act=rate], #app .stepper').count()),
  );
  await sheet(p);
  check(
    'an admin: my tab, running the game, the group',
    JSON.stringify(await tabs(p)) === JSON.stringify(['me', 'admin', 'game']),
  );
  await sheet(p, 'admin');
  check(
    'the admin tab shows only its own pane',
    (await p.isVisible('#adm .stepper')) &&
      !(await p.isVisible('#setMenu')) &&
      !(await p.isVisible('#grp')),
  );
  await closeSheet(p);
  await p.reload();
  await ready(p);
  await p.click('#who');
  await settled(p);
  check('the last tab is remembered on this device', await p.isVisible('#adm .stepper'));
  await done(p);
});
await scenario(async () => {
  const p = await open('entry', { me: ROLE.player });
  await sheet(p);
  check(
    'a player: my tab and the group',
    JSON.stringify(await tabs(p)) === JSON.stringify(['me', 'game']) &&
      !(await p.isVisible('#adm')),
  );
  await done(p);
});
