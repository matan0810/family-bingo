// UI checks: settings, dialogs, emoji, the way home
import { PLAYERS as P, ROLE } from '../../fixtures.mjs';
import { EMOJIS, VERSION } from '../../source.mjs';
import { ME, check, done, isOpen, pagesOf, scenario, settled, sheet } from '../harness.mjs';
import { as, checkStage, open, row, statusOf } from '../server.mjs';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('— settings, dialogs, emoji, the way home');
await scenario(async () => {
  const p = await open('entry');
  await p.click('#gear');
  check('settings open from the header', await isOpen(p, 'setDlg'));
  await p.mouse.click(5, 5);
  check('tapping outside closes a dialog', !(await isOpen(p, 'setDlg')));
  await p.click('#gear');
  await p.click('#setDlg .dlg-head .x');
  check('✕ closes the dialog', !(await isOpen(p, 'setDlg')));
  await p.click('#me');
  check(
    'my own screen: every emoji is an option',
    (await p.locator('#emojis button').count()) === EMOJIS.length,
  );
  check(
    'emojis of other players are disabled',
    (await p.locator('#emojis button:disabled').count()) === P.length - 1,
  );
  const free = EMOJIS[P.length]; // nobody has it: players get emojis by their place in the list
  await p.click(`[data-e="${free}"]`);
  await settled(p);
  const now = () => row('SELECT emoji FROM members WHERE id = ?', p.game.who[ME].id).emoji;
  check('an emoji is not taken before saving', now() !== free, now());
  await p.click('#meDlg [type="submit"]');
  await settled(p);
  const { emoji } = row('SELECT emoji FROM members WHERE id = ?', p.game.who[ME].id);
  check('the emoji is kept', emoji === free, emoji);
  check('…and shows at once', (await p.textContent('.myface')) === free);
  check('my own screen has nothing of the game’s', !(await p.locator('#meDlg [data-go]').count()));
  await p.click('#meDlg .dlg-head .x');
  await settled(p);
  await p.click('#home');
  await checkStage('the way home leads to my games', p, 'home');
  await p.click('.game button');
  await checkStage('…and into the game', p, 'entry');
  await p.goBack();
  await checkStage('the back button leads home too', p, 'home');
  await p.click('#account');
  check(
    'the account has the look and the language',
    (await isOpen(p, 'accountDlg')) &&
      (await p.isVisible('[data-pick="theme"]')) &&
      (await p.isVisible('[data-pick="language"]')),
  );
  const lines = p.locator('#accountDlg .ln');
  check(
    '…how to play first, and signing out last',
    (await lines.first().getAttribute('data-go')) === 'account/how' &&
      (await lines.last().getAttribute('data-set')) === 'logout',
  );
  await p.click('[data-go="about"]');
  check('about tells the version', (await p.textContent('#version')) === `v${VERSION}`);
  await p.click('#aboutDlg a[href*="/privacy.html"]');
  await p.waitForSelector('.written');
  await p.click('#privacyDlg .x');
  await settled(p);
  check('…and the privacy page closes back to it', await isOpen(p, 'aboutDlg'));
  await p.click('#aboutDlg .x');
  await settled(p);
  check('…and it, back to the settings', await isOpen(p, 'accountDlg'));
  await done(p);
});
// one menu: a line for each thing, and only what the role may set
await scenario(async () => {
  for (const [who, status, pages, runs] of [
    [ROLE.owner, 'entry', ['people', 'name', 'stamp', 'pool', 'log', 'download', 'danger'], true],
    [
      ROLE.owner,
      'rate',
      ['people', 'name', 'stamp', 'pool', 'reveal', 'log', 'download', 'danger'],
      true,
    ],
    [
      ROLE.owner,
      'play',
      ['people', 'name', 'stamp', 'new-card', 'reveal', 'log', 'download', 'danger'],
      true,
    ],
    [
      ROLE.owner,
      'ended',
      ['people', 'name', 'stamp', 'reveal', 'log', 'download', 'danger'],
      false,
    ],
    [ROLE.admin, 'play', ['people', 'name', 'stamp', 'reveal', 'log', 'download', 'danger'], true],
    [ROLE.admin, 'ended', ['people', 'name', 'stamp', 'reveal', 'log', 'download'], false],
    [ROLE.player, 'play', ['people', 'download'], false],
  ]) {
    const p = await open(status, { me: who, admin: true });
    const got = await pagesOf(p);
    const last = pages.at(-1) === 'danger' ? ['how', 'danger'] : ['how'];
    const lines = [...pages.filter((page) => page !== 'danger'), ...last];
    check(`${who}, ${status}: the lines of the menu`, same(got, lines), got);
    const steps = await p.locator('.next button').count();
    check(`${who}, ${status}: ${runs ? 'one next step' : 'no next step'}`, steps === Number(runs));
    const [scrolls, room] = await p
      .locator('#setDlg .dlg')
      .evaluate((x) => [x.scrollHeight, x.clientHeight]);
    check(`${who}, ${status}: the menu fits without scrolling`, scrolls <= room, [scrolls, room]);
    await done(p);
  }
});
await scenario(async () => {
  const p = await open('play', { me: ROLE.player });
  await sheet(p);
  await p.click('[data-go="settings/how"]');
  check(
    'how to play opens from the menu, with its steps',
    (await isOpen(p, 'howDlg')) && (await p.locator('#steps li').count()) > 0,
  );
  await done(p);
});
await scenario(async () => {
  const p = await open('play', { me: ROLE.player, path: 'settings/danger' });
  check('a page that is not theirs is the menu', await p.isVisible('#menu'));
  await done(p);
});
// the site's own question
await scenario(async () => {
  const p = await open('play', { admin: true });
  p.leave = true;
  await p.click('[data-act="end"]');
  await p.waitForSelector('.asked[data-left]');
  const focused = () => p.evaluate(() => document.activeElement?.dataset.ask);
  check('a question opens with the safe answer at hand', (await focused()) === 'no');
  await p.keyboard.press('Escape');
  await settled(p);
  check(
    '…and Escape is a no, which leaves what was under it',
    !(await isOpen(p, 'askDlg')) &&
      (await isOpen(p, 'setDlg')) &&
      statusOf(p.game).status === 'play',
  );
  await sheet(p, 'danger');
  await p.click('[data-act="reset"]');
  await p.waitForSelector('.asked[data-left]');
  const yes = p.locator('[data-ask="yes"]');
  check('what deletes waits for its word', await yes.isDisabled());
  await p.fill('.asked input', 'מחי');
  check('…the whole word', await yes.isDisabled());
  await p.fill('.asked input', ' מחיקה ');
  check('…and then may go', await yes.isEnabled());
  await as(p.game.owner, 'POST', `/groups/${p.game.id}/phase`, { from: 'play', to: 'ended' });
  await p.waitForSelector('#app[data-stage="ended"]');
  let sent = 0;
  p.on('request', (r) => (sent += Number(r.url().endsWith('/phase'))));
  await yes.click();
  await settled(p);
  check(
    'a question about a phase that is over does nothing',
    statusOf(p.game).status === 'ended' && !sent,
  );
  await done(p);
});
