// UI checks: a wide window shows a phase's groups side by side, a narrow one stacks them
import { SIZE } from '../../fixtures.mjs';
import { STATUSES } from '../../source.mjs';
import { check, done, noOverflow, scenario } from '../harness.mjs';
import { open } from '../server.mjs';

/** The boxes of a phase's groups, or of the people one writes about, in the order they are read. */
const boxes = (p) =>
  p.$$eval('.cols > div, .person', (all) =>
    all.map((e) => {
      const { top, bottom, left, width } = e.getBoundingClientRect();
      return { top, bottom, left, width };
    }),
  );

console.log('— layout, wide and narrow');
for (const phase of STATUSES)
  for (const width of [390, 899, 900, 1280, 1920])
    await scenario(async () => {
      const p = await open(phase, { ctx: { viewport: { width, height: 800 } } });
      const [first, second] = await boxes(p);
      const beside = second.top < first.bottom && second.left + second.width <= first.left;
      check(
        `${phase} at ${width}px: ${width < 900 ? 'stacked' : 'side by side'}`,
        width < 900 ? second.top >= first.bottom : beside,
        [first, second],
      );
      check(`${phase} at ${width}px: nothing runs off the side`, await noOverflow(p));
      const out = await p.$$eval('main li, main .panel, main .person', (all) =>
        all.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
      );
      check(`${phase} at ${width}px: everything fits its own box`, !out.length, out);
      await done(p);
    });
await scenario(async () => {
  const p = await open('play', { size: SIZE, ctx: { viewport: { width: 1280, height: 800 } } });
  const card = await p.locator('#card').boundingBox();
  check(
    'on a computer the whole card is seen without scrolling',
    card.y + card.height <= 800,
    card,
  );
  await done(p);
});
