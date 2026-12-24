// The build that ships: no server is touched; the page, its link card, and what it may load.
import { BRAND, HOMEPAGE } from '../../source.mjs';
import { SHIPPED, check, done, newPage, scenario } from '../harness.mjs';

const FIREBASE = /^https:\/\/(firestore|identitytoolkit|securetoken)\.googleapis\.com\//;

console.log('— the build that ships');
await scenario(async () => {
  const p = await newPage();
  const outside = [];
  await p.context().route(
    (url) => url.hostname !== 'localhost',
    (route) => {
      outside.push(route.request().url());
      return route.abort();
    },
  );
  await p.goto(SHIPPED);
  await p.waitForSelector('#app');
  // The sign-in goes out, to Google's address for it, and is stopped here.
  await p.waitForSelector('#app[data-stage="failed"]');
  check(
    'with no answer to the sign-in it says so',
    (await p.textContent('#app')).includes('שגיאת חיבור'),
  );
  check(
    'it speaks to Firebase only',
    outside.length > 0 && outside.every((u) => FIREBASE.test(u)),
    outside,
  );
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
