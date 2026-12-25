// UI checks: rating phase
import { PLAYERS as P, RATINGS, ROLE, byId, poolFor, rateableFor } from '../../fixtures.mjs';
import { SIZES } from '../../source.mjs';
import {
  ME,
  check,
  choice,
  done,
  general,
  group,
  isOpen,
  scenario,
  settled,
  whoName,
} from '../harness.mjs';
import { cardOf, checkStage, open, row, statusOf } from '../server.mjs';

const cardsOf = (g) => P.map((name) => [name, cardOf(g, name).map((c) => c.id)]);

console.log('— rating phase');
await scenario(async () => {
  const p = await open('rate');
  const whos = await p.locator('#rate li .who').allTextContents();
  check(
    'rater never sees predictions about or by themselves',
    whos.length === rateableFor(ME).length && !whos.some((w) => w.includes(ME)),
    whos.length,
  );
  check(
    'rating list shows general events and groups',
    whos.includes(whoName(general)) && whos.includes(whoName(group)),
    whos,
  );
  const r0 = RATINGS.find((r) => r.player === ME && r.stars > 0);
  await p.click('#rateAll summary');
  await p.click(`[data-rate="${p.game.key(r0.item)}"][data-k="${r0.stars}"]`);
  await settled(p);
  const { stars } = row(
    'SELECT stars FROM ratings WHERE prediction = ? AND member = ?',
    p.game.key(r0.item),
    p.game.who[ME].id,
  );
  check('tapping the current star lowers it by one', stars === r0.stars - 1, stars);
  check(
    "raters' progress: one row per admin",
    (await p.locator('#raters li').count()) === [ROLE.owner, ROLE.admin].length,
  );
  await done(p);
});
await scenario(async () => {
  const p = await open('rate', { me: ROLE.player });
  check('non-admin sees a waiting message, no rating list', !(await p.locator('#rate').count()));
  await done(p);
});
await scenario(async () => {
  const p = await open('rate', { me: ROLE.admin });
  check(
    'an admin who is not the owner is a rater',
    (await p.locator('#rate li').count()) === rateableFor(ROLE.admin).length &&
      (await p.locator('#raters li').allTextContents()).some((t) => t.includes(ROLE.admin)),
  );
  await done(p);
});
await scenario(async () => {
  const p = await open('rate', { admin: true });
  const g = p.game;
  const N = 16;
  await p.click('.next button');
  check(
    'the win condition starts as a full card',
    (await p.locator(`${choice('win', 0)}.on`).count()) === 1,
  );
  await p.click(choice('size', SIZES.indexOf(4)));
  await p.click(choice('win', 1));
  check(
    'choosing the first line explains it',
    (await p.locator(`${choice('win', 1)}.on`).count()) === 1 &&
      (await p.textContent('#page-cards')).includes('בינגו קלאסי'),
  );
  await p.click('[data-act="gen"]');
  await checkStage('the cards are made', p, 'play');
  const cards = cardsOf(g);
  check(
    'generate 4×4: 16 cells per card, by the first line',
    statusOf(g).size === 4 && statusOf(g).win === 'line' && cards.every(([, c]) => c.length === N),
    statusOf(g),
  );
  check('…asking first, with how it is won', p.dialogs.at(-1).includes('שורה'));
  check('…and the sheet closes on the new phase', !(await isOpen(p, 'setDlg')));
  check(
    'cards never contain predictions about their owner',
    cards.every(([pl, ids]) => ids.every((id) => !byId(id).about.includes(pl))),
  );
  check(
    'no prediction twice on a card',
    cards.every(([, ids]) => new Set(ids).size === ids.length),
  );
  const subject = (i) => i.about[0] ?? '';
  const over = cards.filter(([pl, ids]) => {
    const cap = Math.ceil(N / new Set(poolFor(pl).map(subject)).size) + 1;
    const per = {};
    for (const id of ids) per[subject(byId(id))] = (per[subject(byId(id))] ?? 0) + 1;
    return Math.max(...Object.values(per)) > cap;
  });
  check('variety: no subject goes over its share of a card', !over.length, over);
  check(
    'some predictions are shared by several cards',
    cards.some(([, ids]) =>
      ids.some((id) => cards.filter(([, other]) => other.includes(id)).length > 1),
    ),
  );
  await done(p);
});
await scenario(async () => {
  const p = await open('rate', { admin: true });
  await p.click('.next button');
  await p.click('[data-act="back"]');
  await checkStage('back to entry', p, 'entry');
  await done(p);
});

/** How many cells two cards share, on average, at one end of the choice. */
async function sharedCells(k) {
  const p = await open('rate', { admin: true });
  await p.click('.next button');
  await p.click(choice('size', SIZES.indexOf(4)));
  if (!k) check('card tuning is collapsed', !(await p.isVisible('#tune [data-choice]')));
  await p.click('#tune summary');
  await settled(p);
  if (!k) {
    const levels = await p
      .locator('#tune .on')
      .evaluateAll((x) => x.map((b) => b.dataset.choice.split(':')[1]));
    check(
      'tuning: every setting starts in the middle',
      levels.length > 0 && levels.every((x) => x === '1'),
      levels,
    );
    check('tuning shows a preview in numbers', /\d/.test(await p.textContent('#tuneStats')));
  }
  await p.click(choice('shared', k));
  check('the panel stays open after a choice', await p.isVisible('#tune [data-choice]'));
  await p.click('[data-act="gen"]');
  await p.waitForSelector('#app[data-stage="play"]');
  const cards = cardsOf(p.game).map(([, c]) => c);
  check(
    '…and cards stay full',
    cards.every((c) => c.length === 16),
  );
  const pairs = cards.flatMap((a, x) =>
    cards.slice(x + 1).map((b) => a.filter((id) => b.includes(id)).length),
  );
  await done(p);
  return pairs.reduce((a, b) => a + b, 0) / pairs.length;
}
await scenario(async () => {
  const few = await sharedCells(0);
  const many = await sharedCells(2);
  check('more crossings = cards share more cells', many > few, { few, many });
});
