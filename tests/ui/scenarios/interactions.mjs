// UI checks: a long press on the card, the rating deck, and the road on the home screen
import { RATINGS, ROLE, SIZE, cardFor, rateableFor } from '../../fixtures.mjs';
import { ME, check, done, hold, isOpen, scenario, settled } from '../harness.mjs';
import { cardOf, checkStage, open, person, row, visit } from '../server.mjs';

const marked = (g) =>
  cardOf(g, ME)
    .filter((c) => c.at !== null)
    .map((c) => c.id);

console.log('— a long press');
await scenario(async () => {
  const p = await open('play');
  const g = p.game;
  const before = marked(g);
  const free = cardFor(ME, SIZE).find((id) => !before.includes(id));
  const cell = `[data-cell="${g.key(free)}"]`;
  await hold(p, cell);
  check('a long press marks the cell, and nothing opens', marked(g).includes(free), marked(g));
  check('…with no dialog', !(await isOpen(p, 'cellDlg')));
  await p.click('[data-act="undo"]');
  await settled(p);
  check('…and "undo" takes it back', !marked(g).includes(free), marked(g));

  // A finger that moves is scrolling.
  const box = await p.locator(cell).boundingBox();
  await p.mouse.move(box.x + 20, box.y + 20);
  await p.mouse.down();
  await p.waitForSelector(`${cell}.held`);
  await p.mouse.move(box.x + 20, box.y + 60);
  await p.waitForSelector(`${cell}:not(.held)`);
  await p.mouse.up();
  await settled(p);
  check('a press that slips marks nothing', !marked(g).includes(free), marked(g));
  if (await isOpen(p, 'cellDlg')) await p.click('#cellDlg .x');

  await p.focus(cell);
  await p.keyboard.down(' ');
  await p.waitForSelector(`${cell}[aria-pressed="true"]`);
  await p.keyboard.up(' ');
  await settled(p);
  check('holding the space bar marks too', marked(g).includes(free), marked(g));
  await p.focus('.cell >> nth=0');
  await p.keyboard.press('ArrowLeft');
  const at = () =>
    p.evaluate(() => [...document.querySelectorAll('.cell')].indexOf(document.activeElement));
  check('in Hebrew the left arrow goes on to the next cell', (await at()) === 1, await at());
  await p.keyboard.press('ArrowDown');
  check('…and down, to the next row', (await at()) === 1 + SIZE, await at());
  await p.keyboard.press('Enter');
  check('…Enter opens it', await isOpen(p, 'cellDlg'));
  await done(p);
});

console.log('— the rating deck');
await scenario(async () => {
  const p = await open('rate');
  const g = p.game;
  const starsOf = (id) =>
    row('SELECT stars FROM ratings WHERE prediction = ? AND member = ?', id, g.who[ME].id)?.stars;
  const top = () => p.getAttribute('.pcard.top[data-item]', 'data-item');
  const waiting = rateableFor(ME).filter(
    (i) => !RATINGS.some((r) => r.item === i.id && r.player === ME),
  );
  const first = await top();
  check(
    'it starts with one not rated yet',
    waiting.some((i) => g.key(i.id) === first),
    first,
  );
  const drag = async (by) => {
    const box = await p.locator('.pcard.top').boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + 60];
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + by, y, { steps: 4 });
    await p.mouse.up();
    await settled(p);
  };
  await drag(20);
  check('a small move is not a rating', starsOf(first) === undefined && (await top()) === first);
  await drag(120);
  check('dragged right: two stars', starsOf(first) === 2, starsOf(first));
  await p.click('[data-act="rate-back"]');
  check('"previous" brings it back', (await top()) === first);
  await p.keyboard.press('3');
  await settled(p);
  check('…to change it, here by a key', starsOf(first) === 3, starsOf(first));
  if (waiting.length > 1) {
    const second = await top();
    await drag(-90);
    check('dragged left: dull', starsOf(second) === 0, starsOf(second));
  }
  for (let k = 2; k < waiting.length; k++) {
    await p.click('[data-vote="1"]');
    await settled(p);
  }
  check('when all are rated it says so', !(await p.locator('.pcard.top[data-item]').count()));
  await done(p);
});

console.log('— the road home');
await scenario(async () => {
  const p = await open('play', { path: '' });
  check('my game is a stop on the road', (await p.locator('.map .game').count()) === 1);
  const place = () => p.evaluate(() => document.querySelector('.car').style.offsetDistance);
  await p.waitForFunction(() => document.querySelector('.car').style.offsetDistance !== '0px');
  const before = await place();
  await p.focus('.next-stop');
  check('the car drives to the stop in hand', (await place()) !== before, await place());
  await p.click('.next-stop');
  await p.waitForSelector('#groupTitle');
  check('…and the last stop opens a new game', true);
  await p.click('#home');
  await p.waitForSelector('.map');
  check('the way back is in the header', true);
  await p.click('.game button');
  await checkStage('…and the game opens', p, 'play');
  await done(p);
  const none = await visit({ who: await person(ROLE.other, 'no games') });
  check('with no games there is no road', !(await none.locator('.map').count()));
  await done(none);
});
// A stop on the road is a button, all of it: pressed for a moment, as a finger does.
for (const part of ['h3', '.pin', '.dots', '.faces', 'button'])
  await scenario(async () => {
    const p = await open('play', { path: '', ctx: { hasTouch: true } });
    const box = await p.locator(`.game ${part}`).first().boundingBox();
    await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await p.waitForSelector('.cell');
    await p.click('#home');
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down();
    await p.waitForTimeout(150);
    await p.mouse.up();
    await p.waitForSelector('.cell');
    check(`a tap or a press on a game’s ${part} opens it`, true);
    await done(p);
  });
