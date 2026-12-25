// The addresses and the back button, the theme, the language, and what an earlier version saved.
import { check, devices, done, isOpen, scenario, settled, sheet } from '../harness.mjs';
import { open } from '../server.mjs';

console.log('— addresses, theme, language, upgrade');
await scenario(async () => {
  const p = await open('entry', { ctx: devices['Pixel 7'] });
  await sheet(p, 'people');
  await p.goBack();
  await settled(p);
  check(
    'back closes the settings, whichever tab is open',
    !(await isOpen(p, 'setDlg')) && (await p.isVisible('#add')),
  );
  await sheet(p, 'people');
  await p.keyboard.press('Escape');
  await settled(p);
  check('Escape closes them too', !(await isOpen(p, 'setDlg')));
  await p.click('[data-act="howto"]');
  await settled(p);
  check('how to play opens over the game', await isOpen(p, 'howDlg'));
  await p.goBack();
  await settled(p);
  check(
    '…and closes back to the game',
    !(await isOpen(p, 'howDlg')) && !(await isOpen(p, 'setDlg')),
  );
  await done(p);
});
await scenario(async () => {
  const p = await open('play', { path: 'account', ctx: { colorScheme: 'light' } });
  const dark = () => p.evaluate(() => document.documentElement.hasAttribute('data-dark'));
  await p.selectOption('[data-pick="theme"]', 'dark');
  check('the chosen theme wins over the device', await dark());
  await p.selectOption('[data-pick="language"]', 'en');
  check(
    'the language changes at once, direction too',
    (await p.getAttribute('html', 'dir')) === 'ltr' &&
      (await p.textContent('.mine-title')).includes('My games'),
  );
  await p.reload();
  await settled(p);
  check('both are kept', (await dark()) && (await p.getAttribute('html', 'lang')) === 'en');
  await done(p);
});
await scenario(async () => {
  const p = await open('entry', {
    saved: { 'bingo-me': 'x', 'bingo-tab': 'admin', 'family-bingo:me': 'x' },
  });
  const old = await p.evaluate(() =>
    Object.keys(localStorage).filter((k) => /^bingo-|:me$/.test(k)),
  );
  check('what versions before the server saved here is gone', !old.length, old);
  await done(p);
});
