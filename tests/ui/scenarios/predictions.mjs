// UI checks: writing: the subject, involved people and general events; adding and deleting
import { ITEMS, NEW_ITEMS, PLAYERS as P, ROLE } from '../../fixtures.mjs';
import { ME, check, chip, done, isOpen, ready, scenario, settled, typed } from '../harness.mjs';
import { db, open, row } from '../server.mjs';

/** Who the last prediction written is about, by name. */
const lastAbout = (g) =>
  db
    .prepare(
      `SELECT m.name FROM about a JOIN members m ON m.id = a.member WHERE a.prediction =
         (SELECT id FROM predictions WHERE group_id = ? ORDER BY rowid DESC LIMIT 1) ORDER BY a.place`,
    )
    .all(g.id)
    .map((r) => r.name);
const total = (g) => row('SELECT COUNT(*) AS n FROM predictions WHERE group_id = ?', g.id).n;
const mineOn = (subject) =>
  ITEMS.filter((i) => i.author === ME && (i.about[0] ?? '') === subject).length;
/** The card of someone, or of a general event: ''. */
const card = (subject) => `.person:has([data-write="${subject}"])`;

console.log('— writing predictions');
await scenario(async () => {
  const p = await open('entry');
  const others = P.filter((x) => x !== ME);
  const write = (subject) => p.click(`[data-write="${subject}"]`);
  const save = async () => {
    await p.click('#add [type="submit"]');
    await settled(p);
  };
  const cards = await p.locator('[data-write]').evaluateAll((x) => x.map((b) => b.dataset.write));
  check(
    'a card for everyone but me, and one for a general event',
    JSON.stringify(cards) === JSON.stringify([...others, '']),
    cards,
  );
  const wrong = [];
  for (const x of [...others, ''])
    if ((await p.locator(`${card(x)} [data-edit]`).count()) !== mineOn(x)) wrong.push(x);
  check('each holds my own predictions about them, and no others', !wrong.length, wrong);

  await write(ROLE.admin);
  check('nothing to save before typing', await p.isDisabled('#add [type="submit"]'));
  check('who else it is about waits behind a button', !(await p.isVisible('#add .with')));
  await p.fill('#text', typed);
  await p.click('#writeDlg .x');
  await settled(p);
  await write(ROLE.player);
  check('what is typed about one does not show about another', !(await p.inputValue('#text')));
  await p.click('#writeDlg .x');
  await settled(p);
  await write(ROLE.admin);
  check('closing loses nothing that was typed', (await p.inputValue('#text')) === typed);

  await p.reload();
  await ready(p);
  await write(ROLE.admin);
  check('nor does a refresh', (await p.inputValue('#text')) === typed);

  await p.click('[data-act="more"]');
  const offered = await p.locator('input[name=with]').evaluateAll((x) => x.map((i) => i.value));
  check(
    'who else: neither the subject nor me',
    JSON.stringify(offered) === JSON.stringify(others.filter((x) => x !== ROLE.admin)),
    offered,
  );
  const involved = [ROLE.player, ROLE.other];
  for (const x of involved) await p.click(chip(x, 'with'));
  await save();
  check(
    'about = [subject, ...involved]',
    JSON.stringify(lastAbout(p.game)) === JSON.stringify([ROLE.admin, ...involved]),
    lastAbout(p.game),
  );
  const added = p.locator(`${card(ROLE.admin)} [data-edit]`).last();
  const words = await added.textContent();
  check(
    'it closes, and the prediction is on its card, with who else',
    !(await isOpen(p, 'writeDlg')) &&
      words.startsWith(typed) &&
      involved.every((x) => words.includes(x)),
  );
  await write(ROLE.admin);
  check('the next one starts empty', !(await p.inputValue('#text')));
  await p.click('#writeDlg .x');
  await settled(p);

  await write('');
  check('a general event is about nobody', !(await p.locator('[data-act="more"]').count()));
  await p.fill('#text', typed);
  await save();
  check('…and is kept so', !lastAbout(p.game).length && total(p.game) === ITEMS.length + 2);

  const n = total(p.game);
  await p.click(`${card('')} [data-edit] >> nth=-1`);
  await p.click('[data-del]');
  await settled(p);
  check(
    'deleting is behind the prediction: it asks, deletes and closes',
    total(p.game) === n - 1 && p.dialogs.length === 1 && !(await isOpen(p, 'editDlg')),
  );
  await done(p);
});
await scenario(async () => {
  const p = await open('entry');
  await p.click(`[data-write="${ROLE.admin}"]`);
  await p.fill('#text', typed);
  await p.route('**/predictions', (route) => route.abort());
  await p.click('#add [type="submit"]');
  await p.waitForFunction(() => {
    const toast = document.querySelector('#toast.show:popover-open');
    const box = toast?.getBoundingClientRect();
    return box && box.top >= 0 && box.bottom <= innerHeight;
  });
  check(
    'no reception: it says so over the window, which stays open with the words',
    (await isOpen(p, 'writeDlg')) && (await p.inputValue('#text')) === typed,
  );
  await done(p);
});
await scenario(async () => {
  const p = await open('entry');
  await p.click(`[data-write="${ROLE.admin}"]`);
  await p.fill('#text', typed);
  await p.click('#writeDlg .x');
  const kept = () => p.evaluate(() => JSON.stringify(sessionStorage));
  const before = await kept();
  await p.goto(`${p.url().split('#')[0]}#/account`);
  await p.click('[data-set="logout"]');
  await p.waitForFunction(() => !localStorage.getItem('family-bingo:account'));
  check(
    'signing out leaves nothing typed in the tab',
    before.includes(typed) && !(await kept()).includes(typed),
  );
  await done(p);
});
await scenario(async () => {
  const p = await open('play', { size: 5 });
  const evil = NEW_ITEMS.find((i) => i.text.includes('<'));
  check(
    'HTML in a prediction shows as text and never runs',
    (await p.textContent('#card')).includes(evil.text) &&
      !(await p.evaluate(() => window.XSS)) &&
      !(await p.locator('#card .txt *').count()),
  );
  const tags = await p.locator('.cell .tag i').allTextContents();
  check(
    'card tags: 🌍 for general, several emojis for a group',
    tags.includes('🌍') && tags.some((t) => [...t].length >= 2),
    tags,
  );
  await done(p);
});
