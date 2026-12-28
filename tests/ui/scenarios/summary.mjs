// UI checks: "also on your card" and the end-of-game summary
import { readFileSync } from 'node:fs';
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
import { ME, check, devices, done, scenario, settled, sheet } from '../harness.mjs';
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
    !(await p.isVisible('#prophets')) &&
      !(await p.isVisible('#reveal')) &&
      !(await p.isVisible('#journal')),
  );
  await done(p);
});
// The network drops while the code that draws the picture is on its way: it is asked for afresh.
await scenario(async () => {
  const p = await open('entry', { ctx: { viewport: { width: 1280, height: 800 } } });
  const asked = [];
  await p.route(/\/assets\/make-[^/]*\.js/, (route) => {
    asked.push(new URL(route.request().url()).search);
    return asked.length < 4 ? route.abort() : route.continue();
  });
  await sheet(p, 'download');
  const press = () => p.click('[data-set="json"]');
  await press();
  await p.waitForSelector('#toast.show');
  check('code that did not come is asked for once more, and it says so', asked.length === 2, asked);
  const [file] = await Promise.all([p.waitForEvent('download'), press()]);
  check(
    '…and comes on a later press, with no refresh',
    file.suggestedFilename().endsWith('.json') && asked.at(-1) !== '',
    asked,
  );
  await done(p);
});
// The picture that is shared: a file on a computer, the phone's own sharing on a phone.
await scenario(async () => {
  const p = await open('ended', { ctx: { viewport: { width: 1280, height: 800 } } });
  const [file] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="share"]')]);
  const png = readFileSync(await file.path());
  check(
    'on a computer the results are saved as a picture',
    file.suggestedFilename().endsWith('.png') &&
      png.readUInt32BE(16) === 1080 &&
      png.readUInt32BE(20) === 1350,
  );
  if (process.env.SHOTS) await file.saveAs(`${process.env.SHOTS}/shared.png`);
  await done(p);
});
await scenario(async () => {
  const p = await open('ended', { ctx: devices['Pixel 7'] });
  await p.evaluate(() => {
    navigator.canShare = () => true;
    navigator.share = async ({ files }) => {
      window.SHARED = files.map((f) => [f.type, f.size > 0]);
      throw new DOMException('closed', 'AbortError');
    };
  });
  await p.click('[data-act="share"]');
  await p.waitForFunction(() => window.SHARED);
  const shared = await p.evaluate(() => window.SHARED);
  check('on a phone they go to its own sharing', String(shared) === 'image/png,true', shared);
  await settled(p);
  check('…and closing it is no failure', !(await p.isVisible('#toast.show')));
  await done(p);
});
