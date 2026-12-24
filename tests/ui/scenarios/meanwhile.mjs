// UI checks: what happens while something is on screen: others play on, or the reception goes
import {
  ITEMS,
  PLAYERS as P,
  RATINGS,
  SIZE,
  aboutOf,
  byId,
  cardFor,
  nudgeFor,
  ROLE,
} from '../../fixtures.mjs';
import {
  check,
  done,
  isOpen,
  lastBatch,
  ME,
  open,
  scenario,
  settled,
  sheet,
  typed,
} from '../harness.mjs';

const server = async (p, name, ...args) => {
  await p.evaluate(([name, args]) => window.server[name](...args), [name, args]);
  await settled(p);
};
const offline = (p) => p.evaluate(() => void (window.server.offline = true));
const cards = Object.fromEntries(P.map((x) => [x, cardFor(x, SIZE)]));

console.log('— meanwhile');
await scenario(async () => {
  const p = await open('m=play&size=2&nudge=1');
  const mine = cardFor(ME, 2);
  const other = ITEMS.filter((i) => !aboutOf(i).includes(ME) && !mine.includes(i.id))
    .slice(0, 4)
    .map((i) => i.id);
  await p.evaluate(() => window.nudgeNow());
  await settled(p);
  check('an offer shows for a cell of my card', await p.isVisible('#nudge'));
  await p.click(`[data-cell="${nudgeFor(2)}"]`);
  await server(p, 'game', { cards: { [ME]: other } });
  check('a new card: an offer from the old one goes', !(await p.isVisible('#nudge')));
  if (await p.isVisible('#cellMark')) await p.click('#cellMark');
  await settled(p);
  check('…and a cell of the old one cannot be marked', !(await lastBatch(p)), await lastBatch(p));
  await done(p);
});
await scenario(async () => {
  const p = await open('m=play&nudge=1');
  await p.evaluate(() => window.nudgeNow());
  await p.click('[data-nudge="no"]');
  await server(p, 'game', { status: 'entry', cards: {} });
  await server(p, 'marks');
  await server(p, 'game', { status: 'play', cards });
  await server(p, 'marks', { [ROLE.other]: [nudgeFor(SIZE)] });
  check('the next game offers the same prediction again', await p.isVisible('#nudge'));
  await done(p);
});
await scenario(async () => {
  const p = await open('m=rate');
  const id = cards[ME].find((x) => byId(x).author !== ME);
  check('rating: the text shows', (await p.textContent('#rate')).includes(byId(id).text));
  // its author changes the wording after this rater has read it
  await server(p, 'text', id, typed);
  await server(p, 'game', { status: 'play', cards, size: SIZE });
  check(
    'the card shows the last wording, not the one from the rating',
    (await p.textContent(`[data-cell="${id}"] .txt`)) === typed,
    await p.textContent(`[data-cell="${id}"] .txt`),
  );
  await done(p);
});
await scenario(async () => {
  const mine = ITEMS.find((i) => i.author === ME);
  const p = await open('m=entry');
  await offline(p);
  await p.click(`[data-edit="${mine.id}"]`);
  await p.fill('#editText', typed);
  await p.click('#editSave');
  await settled(p);
  check('no reception: an edit shows at once', (await p.textContent('#list')).includes(typed));
  await sheet(p);
  await p.click('[data-set="logout"]');
  await p.waitForFunction(() => sessionStorage.signedOut);
  check('…and logging out does not wait for it', true);
  await done(p);
});
await scenario(async () => {
  const mine = ITEMS.find((i) => i.author === ME);
  const p = await open('m=rate&lag=1');
  await p.click('details.mine summary');
  await p.click(`[data-edit="${mine.id}"]`);
  await p.evaluate(() => window.confirmPhase());
  await settled(p);
  check(
    'a text that comes after the editor opened fills it',
    (await p.inputValue('#editText')) === mine.text,
    await p.inputValue('#editText'),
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
  await done(p);
});
await scenario(async () => {
  const gone = RATINGS.find((r) => r.player === ME).item;
  const p = await open(`m=rate&gone=${gone}`);
  const row = await p.textContent(`#raters li:has-text("${ME}") .n`);
  const rated = RATINGS.filter((r) => r.player === ME && r.item !== gone).length;
  check('ratings of a deleted prediction do not count', row.startsWith(`${rated}/`), row);
  await done(p);
});
