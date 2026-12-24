// UI checks: writing: the subject, involved people and general events; adding and deleting
import { ITEMS, NEW_ITEMS, PLAYERS as P, ROLE } from '../../fixtures.mjs';
import { ME, check, chip, devices, done, scenario, settled, typed, whoName } from '../harness.mjs';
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
const chosen = (p) => p.locator('input[name=about]:checked').count();

console.log('— writing predictions');
await scenario(async () => {
  const p = await open('entry');
  const withRow = () => p.isVisible('#add .with');
  check(
    'only my own predictions are listed',
    (await p.locator('#list li').count()) === ITEMS.filter((i) => i.author === ME).length,
  );
  check('no involved row before a subject is chosen', !(await withRow()));
  await p.click(chip(ROLE.admin));
  await p.click(chip(ROLE.admin));
  check('tapping the chosen name again clears it', (await chosen(p)) === 0);
  await p.click(chip(ROLE.player));
  await p.click(chip(ROLE.admin));
  check(
    'one subject: choosing another name moves the choice',
    JSON.stringify(
      await p.locator('input[name=about]:checked').evaluateAll((x) => x.map((i) => i.value)),
    ) === JSON.stringify([ROLE.admin]),
  );
  check(
    'involved row shows, without the subject',
    (await withRow()) && !(await p.isVisible(chip(ROLE.admin, 'with'))),
  );
  const involved = [ROLE.player, ROLE.other];
  for (const x of involved) await p.click(chip(x, 'with'));
  await p.fill('#text', typed);
  await p.click('#add button');
  await settled(p);
  check(
    'about = [subject, ...involved]',
    JSON.stringify(lastAbout(p.game)) === JSON.stringify([ROLE.admin, ...involved]),
    lastAbout(p.game),
  );
  await p.click(chip('כללי', 'general'));
  check(
    "'כללי' clears the subject and the involved",
    !(await p.locator('input[name=about]:checked,input[name=with]:checked').count()) &&
      (await p.locator('input[name=general]').isChecked()) &&
      !(await withRow()),
  );
  await p.click(chip(ROLE.player));
  check("choosing a person clears 'כללי'", !(await p.locator('input[name=general]').isChecked()));
  await p.click(chip('כללי', 'general'));
  await p.fill('#text', typed);
  await p.click('#add button');
  await settled(p);
  check('general event: about is empty', !lastAbout(p.game).length && total(p.game) > ITEMS.length);
  await p.click(chip('כללי', 'general')); // the choice stays between predictions; clear it
  await p.fill('#text', typed);
  await p.click('#add button');
  await settled(p);
  check(
    "must choose someone or 'כללי'",
    (await p.textContent('#toast')).includes('כללי') && (await p.inputValue('#text')) === typed,
  );
  const mine = await p.locator('#list li .who').allTextContents();
  const myNew = NEW_ITEMS.filter((i) => i.author === ME).map(whoName);
  check(
    "my list shows 'כללי' and 'subject (with …)'",
    myNew.includes('כללי') &&
      myNew.some((w) => w.includes('(עם ')) &&
      myNew.every((w) => mine.includes(w)),
    mine,
  );
  const n = total(p.game);
  await p.click('[data-del] >> nth=0');
  await settled(p);
  check('deleting asks, and deletes', total(p.game) === n - 1 && p.dialogs.length === 1);
  await done(p);
});
await scenario(async () => {
  const p = await open('entry');
  const counts = await p
    .locator('#counts > span')
    .evaluateAll((x) =>
      x.map((s) => [
        s.textContent
          .replace(s.querySelector('.av').textContent, '')
          .replace(s.querySelector('b').textContent, '')
          .trim(),
        +s.querySelector('b').textContent,
      ]),
    );
  const want = [
    ...P.map((x) => [x, ITEMS.filter((i) => i.about[0] === x).length]),
    ['כללי', ITEMS.filter((i) => !i.about.length).length],
  ];
  check(
    "counts go by the subject only (involved don't count)",
    JSON.stringify(counts) === JSON.stringify(want),
    counts,
  );
  await done(p);
});
await scenario(async () => {
  const p = await open('entry', { ctx: devices['Pixel 7'] });
  await p.tap(chip(ROLE.admin));
  await p.tap(chip(ROLE.admin));
  check('touch: tap again clears the chosen name', (await chosen(p)) === 0);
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
