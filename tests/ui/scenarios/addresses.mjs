// The addresses and the back button, the theme, the language, and what an earlier version saved.
import { ROLE } from '../../fixtures.mjs';
import { check, choice, devices, isOpen, open, scenario, settled, sheet } from '../harness.mjs';

console.log('— addresses, theme, language, upgrade');
await scenario(async () => {
  const p = await open('m=entry', { ctx: devices['Pixel 7'] });
  await sheet(p, 'game');
  await p.goBack();
  await settled(p);
  check(
    'back closes the settings, whichever tab is open',
    !(await isOpen(p, 'setDlg')) && (await p.isVisible('#add')),
  );
  await sheet(p, 'game');
  await p.fill('#cfgTitle', 'x');
  p.refuse = true;
  await p.goBack();
  await settled(p);
  check(
    '…but asks first about unsaved changes',
    (await isOpen(p, 'setDlg')) && (await p.inputValue('#cfgTitle')) === 'x',
  );
  await p.keyboard.press('Escape');
  await settled(p);
  check('Escape asks too, and closes', !(await isOpen(p, 'setDlg')));
  await sheet(p, 'game');
  check('…and what was not saved is gone', (await p.inputValue('#cfgTitle')) === '');
  await p.click('[data-tab="me"]');
  await p.click('[data-set="howto"]');
  await settled(p);
  await p.goBack();
  await settled(p);
  check(
    'how to play, opened from the settings, closes back to the game',
    !(await isOpen(p, 'howDlg')) && !(await isOpen(p, 'setDlg')),
  );
  check('no page errors', !p.errors.length, p.errors);
  await p.context().close();
});
await scenario(async () => {
  const p = await open('m=play', { ctx: { colorScheme: 'light' } });
  const dark = () => p.evaluate(() => document.documentElement.hasAttribute('data-dark'));
  await sheet(p, 'me');
  await p.click(choice('theme', 2));
  check('the chosen theme wins over the device', await dark());
  await p.click('#setMenu [lang="en"]');
  check(
    'the language changes at once, direction too',
    (await p.getAttribute('html', 'dir')) === 'ltr' &&
      (await p.textContent('#setTabs')).includes('Settings'),
    await p.textContent('#setTabs'),
  );
  await p.reload();
  await settled(p);
  check('both are kept', (await dark()) && (await p.getAttribute('html', 'lang')) === 'en');
  await p.context().close();
});
await scenario(async () => {
  const p = await open('m=entry', {
    me: null,
    welcome: true,
    saved: { 'bingo-me': ROLE.founder, 'bingo-welcome': '1', 'bingo-tab': 'admin' },
  });
  check('a phone that played before 0.3.0 goes straight to its game', await p.isVisible('#add'));
  await sheet(p);
  const names = await p.evaluate(() =>
    Object.keys(localStorage).filter((k) => k.startsWith('bingo-')),
  );
  check('…and the old names are gone', !names.length, names);
  await p.context().close();
});
