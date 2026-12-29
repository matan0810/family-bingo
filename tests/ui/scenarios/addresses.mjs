// The addresses and the back button, the theme, the language, and what an earlier version saved.
import { check, devices, done, isOpen, scenario, settled, sheet } from '../harness.mjs';
import { open } from '../server.mjs';

console.log('— addresses, theme, language, upgrade');
await scenario(async () => {
  const p = await open('entry', { ctx: devices['Pixel 7'] });
  await sheet(p, 'people');
  await p.goBack();
  await settled(p);
  check('back leads from a page to the menu', await p.isVisible('#menu'));
  await p.goBack();
  await settled(p);
  check(
    '…and from the menu to the game',
    !(await isOpen(p, 'setDlg')) && (await p.isVisible('#list')),
  );
  await sheet(p, 'people');
  await p.keyboard.press('Escape');
  await settled(p);
  check('Escape closes them whole', !(await isOpen(p, 'setDlg')) && p.url().endsWith('#/game'));
  await p.click('#gear');
  await p.click('[data-go="settings/how"]');
  await settled(p);
  check('how to play opens over the settings', await isOpen(p, 'howDlg'));
  await p.click('#howDlg .x');
  await settled(p);
  check('…and closes back to it', !(await isOpen(p, 'howDlg')) && (await isOpen(p, 'setDlg')));
  await p.click('#setDlg .x');
  await settled(p);
  check('…which closes to the game', p.url().endsWith('#/game'), p.url());
  await done(p);
});
await scenario(async () => {
  const p = await open('play', { path: 'account', ctx: { colorScheme: 'light' } });
  const dark = () => p.evaluate(() => document.documentElement.hasAttribute('data-dark'));
  await p.click('[data-pick="theme"] [data-value="dark"]');
  check('the chosen theme wins over the device', await dark());
  await p.click('[data-pick="language"] [data-value="en"]');
  // Its words may still be on their way.
  await p.waitForSelector('html[dir="ltr"]');
  check(
    'the language changes with no reload, direction too',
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
