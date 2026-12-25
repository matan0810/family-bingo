// A whole game on the real Worker: writing, rating, playing on two phones, no reception, the end.
import { PLAYERS } from '../../fixtures.mjs';
import { check, done, scenario, settled, sheet } from '../harness.mjs';
import { as, checkStage, db, group, move, predict, viewOf, visit } from '../server.mjs';

const FAMILY = PLAYERS.slice(0, 4);
const text = 'typed on a phone';
const count = (sql, ...values) => db.prepare(`SELECT COUNT(*) AS n FROM ${sql}`).get(...values).n;

console.log('— a game on the server');
await scenario(async () => {
  const g = await group(FAMILY);
  await predict(g);
  const [owner, , player] = g.people;
  const p = await visit({ who: player, group: g });
  const mine = await p.locator('#list [data-edit]').count();
  check('my predictions are there', mine === FAMILY.length + 1, mine);
  await p.click(`[data-write="${owner.name}"]`);
  await p.fill('#text', text);
  await p.click('#add button[type="submit"]');
  await p.waitForSelector(`#list [data-edit]:has-text("${text}")`);
  check('a prediction is kept', count('predictions WHERE text = ?', text) === 1);
  const page = await p.textContent('body');
  check(
    "nobody else's is told",
    !g.people.some((x) => x !== player && page.includes(`by ${x.name}`)),
  );

  const o = await visit({ who: owner, group: g });
  await sheet(o);
  await o.click('[data-act="rate"]');
  await checkStage('the owner locks the predictions', o, 'rate');
  await checkStage('…and the other phone follows by itself', p, 'rate');
  await o.click('[data-vote="2"]');
  await settled(o);
  check('a rating is kept', count('ratings') === 1, count('ratings'));
  await done(p);
  await done(o);
});
await scenario(async () => {
  const g = await group(FAMILY, 'play');
  await predict(g);
  await move(g, 'entry', 'rate');
  const { owner } = g;
  const player = g.people[2];
  const o = await visit({ who: owner, group: g });
  await sheet(o);
  await o.click('.next button');
  await o.click('label.chip:has(input[name=size][value="2"]), [data-choice="size:0"]');
  await o.click('[data-act="gen"]');
  await checkStage('the owner makes the cards', o, 'play');
  const p = await visit({ who: player, group: g });
  check('every player has a card', (await p.locator('.cell').count()) === 4);
  const card = (await viewOf(g, player)).play.card;
  // One that is on both cards, if there is.
  const both = (await viewOf(g, owner)).play.card.findIndex((id) => card.includes(id));
  await p.click('.cell >> nth=0');
  await p.click('#cellMark');
  await settled(p);
  const marked = () => count('cards WHERE member = ? AND marked_at IS NOT NULL', player.id);
  check('a mark is kept', marked() === 1, marked());
  await o.waitForSelector(`#score li:has-text("${player.name}"):has-text("1/4")`);
  check('…and the others see it at once', true);

  if (both >= 0) {
    const id = (await viewOf(g, owner)).play.card[both];
    if (card.indexOf(id) !== 0)
      await as(player, 'POST', `/groups/${g.id}/predictions/${id}/mark`, { on: true });
    await o.waitForSelector('#nudge');
    check('what is on both cards is offered to the other', true);
  }

  await p.route(/\/groups\//, (route) => route.abort());
  const before = await p.locator('.cell.on').count();
  await p.click('.cell >> nth=3');
  await p.click('#cellMark');
  await p.waitForSelector('.offline');
  check(
    'with no reception a mark is taken back, and it says why',
    (await p.locator('.cell.on').count()) === before,
  );
  await p.reload();
  await p.waitForSelector('.cell');
  check('…and the card still opens', (await p.locator('.cell').count()) === 4);
  await p.unroute(/\/groups\//);
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  await p.waitForSelector('.offline', { state: 'detached' });
  check('back in reception it goes on', true);

  for (const id of (await viewOf(g, player)).play.card)
    await as(player, 'POST', `/groups/${g.id}/predictions/${id}/mark`, { on: true });
  await p.waitForSelector(`#score li:has-text("4/4") .win`);
  check('a full card wins', true);
  while (await o.isVisible('[data-nudge="no"]')) await o.click('[data-nudge="no"]');
  await sheet(o);
  await o.click('[data-act="end"]');
  await checkStage('the owner ends the game', o, 'ended');
  await checkStage('…for everyone', p, 'ended');
  check('and the results are kept', count('past_games') === 1);
  await done(p);
  await done(o);
});
