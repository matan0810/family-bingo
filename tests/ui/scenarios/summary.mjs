// UI checks: "also on your card" and the end-of-game summary
import {
  PLAYERS as P,
  ROLE,
  SIZE,
  byId,
  cardFor,
  eventsFor,
  marksFor,
  nudgeFor,
} from '../../fixtures.mjs';
import { ME, check, done, scenario, settled } from '../harness.mjs';
import { as, cardOf, open } from '../server.mjs';

const isMarked = (g, id) => cardOf(g, ME).find((c) => c.id === id).at !== null;
/** Another player marks a cell that I have too. */
const otherMarks = (g, id) =>
  as(g.who[ROLE.other], 'POST', `/groups/${g.id}/predictions/${g.key(id)}/mark`, { on: true });

console.log('— "also on your card" and the end-of-game summary');
for (const answer of ['yes', 'no'])
  await scenario(async () => {
    const p = await open('play');
    const id = nudgeFor(SIZE);
    check('no nudge on load', !(await p.isVisible('#nudge')));
    await otherMarks(p.game, id);
    await p.waitForSelector('#nudge');
    const box = await p.textContent('#nudge');
    check(
      'another player marks a cell I have: a nudge with who and what',
      box.includes(ROLE.other) && box.includes(byId(id).text),
      box,
    );
    await p.click(`[data-nudge="${answer}"]`);
    await settled(p);
    check(
      answer === 'yes' ? 'one tap marks it on my card' : "'not now' closes it without marking",
      isMarked(p.game, id) === (answer === 'yes') && !(await p.isVisible('#nudge')),
    );
    await done(p);
  });
await scenario(async () => {
  const p = await open('ended');
  // what the summary should say, from the fixtures
  const marked = marksFor(SIZE),
    onCards = [...new Set(P.flatMap((x) => cardFor(x, SIZE)))];
  const came = onCards.filter((id) => P.some((x) => marked[x].includes(id)));
  const points = P.map((x) => [x, came.filter((id) => byId(id).author === x).length]).sort(
    (a, b) => b[1] - a[1],
  );
  const rows = await p
    .locator('#prophets li')
    .evaluateAll((l) =>
      l.map((li) => [li.querySelector('.name').textContent, +li.querySelector('.n').textContent]),
    );
  check(
    'prophets: a point to the author of every prediction that came true',
    JSON.stringify(rows) === JSON.stringify(points),
    rows,
  );
  const first = eventsFor(SIZE)[0],
    awards = await p.textContent('#awards');
  check(
    'awards: the fastest prediction, with who marked it',
    awards.includes(byId(first.item).text) && awards.includes(first.player),
    awards,
  );
  check(
    'the reveal lists every prediction that was on a card, with its author',
    (await p.locator('#reveal li').count()) === onCards.length &&
      (await p.textContent('#reveal')).includes(`✍️`),
  );
  check(
    'the journal lists every mark',
    (await p.locator('#journal li').count()) === eventsFor(SIZE).length,
  );
  check(
    'the summary sits in collapsed sections',
    !(await p.isVisible('#reveal')) && !(await p.isVisible('#journal')),
  );
  await done(p);
});
