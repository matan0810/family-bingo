// The build that ships: no server is touched; the page, its link card, and what it may load.
import { API, BRAND, HOMEPAGE } from '../../source.mjs';
import { SHIPPED, check, done, newPage, scenario } from '../harness.mjs';

console.log('— the build that ships');
/** The count goes after the screen is drawn. */
const expectCount = async (outside) => {
  for (let i = 0; i < 100 && !outside.length; i++) await new Promise((r) => setTimeout(r, 20));
};
await scenario(async () => {
  const p = await newPage();
  const outside = [];
  await p.context().route(
    (url) => url.hostname !== 'localhost',
    (route) => {
      outside.push(route.request().url());
      // A blank page, not a failure: the browser's error page could land on the next visit.
      return route.fulfill({ contentType: 'text/html', body: '' });
    },
  );
  await p.goto(SHIPPED);
  await p.waitForSelector('#app[data-stage="signin"]');
  await expectCount(outside);
  check(
    'before the sign-in it only adds a visit to the count',
    outside.length === 1 && outside[0] === `${API}/uses`,
    outside,
  );
  outside.length = 0;
  await Promise.all([p.waitForURL((url) => url.hostname !== 'localhost'), p.click('.google')]);
  check(
    "the sign-in goes to the owner's server, and nowhere else",
    outside.length > 0 && outside.every((u) => u.startsWith(`${API}/auth/google?`)),
    outside,
  );
  await p.goto(SHIPPED);
  await p.waitForSelector('#app[data-stage="signin"]');
  const meta = (name) => p.getAttribute(`meta[property="${name}"]`, 'content');
  check('the tab has the name', (await p.title()) === BRAND.name);
  check(
    'the link card has the name and the tagline',
    (await meta('og:title')) === BRAND.name && (await meta('og:description')) === BRAND.tagline,
  );
  const card = await meta('og:image');
  check(
    '…and an absolute address, that is served',
    card.startsWith(`${HOMEPAGE}/`) &&
      (await p.request.get(SHIPPED + card.slice(HOMEPAGE.length + 1))).ok(),
    card,
  );
  await done(p);
});
