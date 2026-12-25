// UI checks: settings, dialogs, emoji, the way home
import { PLAYERS as P, ROLE } from '../../fixtures.mjs';
import { EMOJIS, VERSION } from '../../source.mjs';
import {
  ME,
  check,
  choice,
  closeSheet,
  done,
  isOpen,
  ready,
  scenario,
  settled,
  sheet,
} from '../harness.mjs';
import { checkStage, open, row } from '../server.mjs';

const tabs = (p) =>
  p.locator('#setTabs [data-tab]:visible').evaluateAll((b) => b.map((x) => x.dataset.tab));

console.log('— settings, dialogs, emoji, the way home');
await scenario(async () => {
  const p = await open('entry');
  await p.click('#who');
  check('settings open from the header', await isOpen(p, 'setDlg'));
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
  await p.click('#home');
  await checkStage('the way home leads to my games', p, 'home');
  await p.click('.game button');
  await checkStage('…and into the game', p, 'entry');
  await p.goBack();
  await checkStage('the back button leads home too', p, 'home');
  await p.click('#account');
  check(
    'the account has the look, the language and the version',
    (await isOpen(p, 'accountDlg')) &&
      (await p.isVisible(choice('theme', 0))) &&
      (await p.textContent('#version')) === `v${VERSION}`,
  );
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
    'an admin: running the game, and its people',
    JSON.stringify(await tabs(p)) === JSON.stringify(['game', 'people']),
  );
  await sheet(p, 'game');
  check(
    'the tab of the game shows only its own pane',
    (await p.isVisible('#adm .stepper')) && !(await p.isVisible('#grp')),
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
    'a player: the people, and no tabs',
    !(await tabs(p)).length && (await p.isVisible('#grp')) && !(await p.isVisible('#adm')),
  );
  await done(p);
});
