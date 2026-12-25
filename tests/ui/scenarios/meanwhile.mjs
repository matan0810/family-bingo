// UI checks: what happens while something is on screen: others play on
import { ITEMS, ROLE, SIZE, byId, cardFor, nudgeFor } from '../../fixtures.mjs';
import { ME, check, done, scenario, settled, typed } from '../harness.mjs';
import { as, cardOf, changed, move, open, run } from '../server.mjs';

const otherMarks = (g, id, on = true) =>
  as(g.who[ROLE.other], 'POST', `/groups/${g.id}/predictions/${g.key(id)}/mark`, { on });

console.log('— meanwhile');
await scenario(async () => {
  const p = await open('play', { size: 2 });
  const g = p.game;
  const mine = cardFor(ME, 2);
  await otherMarks(g, nudgeFor(2));
  await p.waitForSelector('#nudge');
  await p.click(`[data-cell="${g.key(nudgeFor(2))}"]`);
  const next = ITEMS.filter((i) => !i.about.includes(ME) && !mine.includes(i.id)).slice(0, 4);
  for (const [place, { id }] of next.entries())
    run(
      'UPDATE cards SET prediction = ?, marked_at = NULL WHERE member = ? AND place = ?',
      ...[g.key(id), g.who[ME].id, place],
    );
  changed(g);
  await p.waitForSelector(`[data-cell="${g.key(next[0].id)}"]`);
  await settled(p);
  check('a new card: an offer from the old one goes', !(await p.isVisible('#nudge')));
  if (await p.isVisible('#cellMark')) await p.click('#cellMark');
  await settled(p);
  check(
    '…and a cell of the old one cannot be marked',
    cardOf(g, ME).every((c) => c.at === null),
    cardOf(g, ME),
  );
  await done(p);
});
await scenario(async () => {
  const p = await open('play');
  const g = p.game;
  const cell = nudgeFor(SIZE);
  await otherMarks(g, cell);
  await p.waitForSelector('#nudge');
  await p.click('[data-nudge="no"]');
  await otherMarks(g, cell, false);
  await otherMarks(g, cell);
  await settled(p);
  check('what was declined is not offered again', !(await p.isVisible('#nudge')));
  const set = (status) => {
    run('UPDATE groups SET status = ? WHERE id = ?', status, g.id);
    changed(g);
    return p.waitForSelector(`#app[data-stage="${status}"]`);
  };
  await otherMarks(g, cell, false);
  await set('entry');
  await set('play');
  await otherMarks(g, cell);
  await p.waitForSelector('#nudge');
  check('…until the next game', true);
  await done(p);
});
await scenario(async () => {
  const p = await open('rate');
  const g = p.game;
  const id = cardFor(ME, SIZE).find((x) => byId(x).author !== ME);
  await p.click('#rateAll summary');
  check('rating: the text shows', (await p.textContent('#rate')).includes(byId(id).text));
  // its author changes the wording after this rater has read it
  await as(g.who[byId(id).author], 'POST', `/groups/${g.id}/predictions/${g.key(id)}/text`, {
    text: typed,
  });
  await p.waitForSelector(`#rate li:has-text("${typed}")`);
  check('…and follows its author’s edits', true);
  await move(g, 'rate', 'play', SIZE);
  await p.waitForSelector('#app[data-stage="play"]');
  check('…to the cards', (await p.locator('.cell').count()) === SIZE * SIZE);
  await done(p);
});
