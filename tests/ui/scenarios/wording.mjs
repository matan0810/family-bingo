// UI checks: editing wording and suggestions
import { ITEMS, ROLE, SUGGESTION, byId, rateableFor } from '../../fixtures.mjs';
import { ME, check, done, isOpen, scenario, settled, typed } from '../harness.mjs';
import { open, row } from '../server.mjs';

const textOf = (g, id) => row('SELECT text FROM predictions WHERE id = ?', g.key(id)).text;
const suggestions = (g) =>
  row(
    'SELECT COUNT(*) AS n FROM suggestions WHERE prediction IN (SELECT id FROM predictions WHERE group_id = ?)',
    g.id,
  ).n;
const by = (author) => rateableFor(ME).find((i) => i.author === author);

console.log('— editing wording and suggestions');
await scenario(async () => {
  const p = await open('entry');
  const mine = ITEMS.find((i) => i.author === ME);
  await p.click(`[data-edit="${p.game.key(mine.id)}"]`);
  check(
    'edit opens with the current text',
    (await isOpen(p, 'editDlg')) && (await p.inputValue('#editText')) === mine.text,
  );
  // a selection dragged out of the box is not a tap outside
  const box = await p.locator('#editText').boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + 10);
  await p.mouse.down();
  await p.mouse.move(5, 5);
  await p.mouse.up();
  check('dragging out of the text does not close the editor', await isOpen(p, 'editDlg'));
  await p.mouse.click(5, 5);
  await settled(p);
  check('…a tap outside does', !(await isOpen(p, 'editDlg')));
  await p.click(`[data-edit="${p.game.key(mine.id)}"]`);
  await p.fill('#editText', typed);
  await p.click('#editSave');
  await settled(p);
  check('an author’s edit is kept', textOf(p.game, mine.id) === typed);
  check('…and shows in my list', (await p.textContent('#list')).includes(typed));
  await done(p);
});
await scenario(async () => {
  const p = await open('rate', { waiting: ROLE.player });
  await p.click('#rateAll summary');
  const theirs = by(ROLE.other);
  await p.click(`#rate [data-suggest="${p.game.key(theirs.id)}"]`);
  check(
    'rater: suggestion dialog names the author',
    (await p.textContent('#editSub')).includes(theirs.author),
  );
  await p.fill('#editText', typed);
  await p.click('#editSave');
  await settled(p);
  check(
    'the suggestion waits for its author, and the text stays',
    suggestions(p.game) === 1 && textOf(p.game, theirs.id) === theirs.text,
  );
  check(
    '…and the row says it was sent',
    !(await p.locator(`#rate [data-suggest="${p.game.key(theirs.id)}"]`).count()),
  );
  await p.click(`#rate [data-suggest="${p.game.key(by(ROLE.player).id)}"]`);
  await settled(p);
  check(
    'no suggestion when the author has yet to join',
    (await p.textContent('#toast')).includes('אין טלפון מחובר') && !(await isOpen(p, 'editDlg')),
    await p.textContent('#toast'),
  );
  await p.click('.mine summary');
  check(
    'rate: my predictions are editable, not deletable',
    (await p.locator('#list [data-edit]').count()) > 0 &&
      !(await p.locator('#list [data-del]').count()),
  );
  await done(p);
});
await scenario(async () => {
  const p = await open('rate', { suggested: true, me: ROLE.other });
  check('suggestions box is only for their author', !(await p.isVisible('#sugBox')));
  await done(p);
});
for (const [button, wanted] of [
  ['accept', SUGGESTION.text],
  ['reject', byId(SUGGESTION.item).text],
])
  await scenario(async () => {
    const p = await open('rate', { suggested: true });
    check(
      'author sees the suggestion: old and new wording',
      (await p.isVisible('#sugBox')) && (await p.textContent('#sugList')).includes(SUGGESTION.text),
    );
    await p.click(`[data-${button}]`);
    await settled(p);
    check(
      `${button}: the wording is as it should be, and the suggestion goes`,
      textOf(p.game, SUGGESTION.item) === wanted && suggestions(p.game) === 0,
      textOf(p.game, SUGGESTION.item),
    );
    await done(p);
  });
await scenario(async () => {
  const p = await open('rate', { suggested: true, admin: true });
  await p.click('.next button');
  await p.click('[data-act="gen"]');
  await p.waitForSelector('#app[data-stage="play"]');
  check('suggestions are cleared once the rating phase is over', suggestions(p.game) === 0);
  await done(p);
});
