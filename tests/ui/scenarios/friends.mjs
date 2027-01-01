// Friends: a card, a request and each answer to it, what the other side sees, the end of it, and
// whoever is a friend coming first in a new game.
import { EMOJIS } from '../../source.mjs';
import { PLAYERS, TITLE, TITLE2 } from '../../fixtures.mjs';
import { check, done, noOverflow, scenario, settled } from '../harness.mjs';
import { as, group, person, visit } from '../server.mjs';

const FAMILY = PLAYERS.slice(0, 4);
const [, EMOJI, OTHER] = EMOJIS;
const card = (who, emoji = EMOJI) => as(who, 'POST', '/friends/card', { name: who.name, emoji });
const friendsOf = (who) => as(who, 'GET', '/friends');
const met = (p, name) => `#friendsDlg [data-met="${name}"]${p ? ` ${p}` : ''}`;
const friend = (name) => `#myFriends [data-person="${name}"]`;
/** As their phone would: `who` asks `other`. */
const ask = async (who, other) =>
  as(who, 'POST', '/friends/requests', {
    person: (await friendsOf(who)).met.find((one) => one.name === other.name).id,
  });
const befriend = async (who, other) => {
  await ask(who, other);
  const [{ id }] = (await friendsOf(other)).asking;
  await as(other, 'POST', `/friends/requests/${id}`);
};
const offered = (p) =>
  p.locator('#withWhom [data-who]').evaluateAll((all) => all.map((x) => x.dataset.who));

console.log('— friends');
await scenario(async () => {
  const g = await group(FAMILY);
  const [owner, one, two, three] = g.people;

  const p = await visit({ who: owner });
  await settled(p);
  check('with nothing waiting, the button counts nothing', !(await p.isVisible('#friends b')));
  await p.click('#friends');
  await p.waitForSelector('#met');
  check(
    'whoever I play with is there, but me',
    (await p.locator('#met [data-met]').count()) === FAMILY.length - 1,
  );
  await p.click(met('[data-do="ask"]', one.name));
  await p.waitForSelector('#cardName');
  check('the first request asks for a card first', (await friendsOf(one)).asking.length === 0);
  check('…with the nickname of the last game', (await p.inputValue('#cardName')) === owner.name);
  check('…and waits for an emoji', await p.isDisabled('#friendsDlg [type="submit"]'));
  await p.click(`#emojis [data-e="${EMOJI}"]`);
  check('…whose look shows at once', (await p.textContent('.seen')).includes(EMOJI));
  await p.click('#friendsDlg [type="submit"]');
  await p.waitForSelector(met('small', one.name));
  check('one button keeps the card and sends the request', !(await p.isVisible('#cardName')));
  check('…and it says it waits', !(await p.isVisible(met('[data-do="ask"]', one.name))));
  await p.click(met('[data-do="ask"]', two.name));
  await p.waitForSelector(met('small', two.name));
  check('the next one is one tap', !(await p.isVisible('#cardName')));

  const q = await visit({ who: one });
  await q.waitForSelector('#friends b');
  check('whoever was asked is told how many wait', (await q.textContent('#friends b')) === '1');
  check(
    '…in words too',
    /1|אחת/.test(await q.getAttribute('#friends', 'aria-label')),
    await q.getAttribute('#friends', 'aria-label'),
  );
  await q.click('#friends');
  await q.waitForSelector(`[data-asks="${owner.name}"]`);
  check(
    'the request shows their card',
    (await q.textContent(`[data-asks="${owner.name}"]`)).includes(EMOJI),
  );
  await q.click('[data-do="accept"]');
  await q.click(`#emojis [data-e="${OTHER}"]`);
  await q.click('#friendsDlg [type="submit"]');
  await q.waitForSelector(friend(owner.name));
  check('a yes, with a card of one’s own, makes friends', !(await q.isVisible('.asks')));
  await q.click('#friendsDlg .x');
  await settled(q);
  check('…and the count is gone', !(await q.isVisible('#friends b')));

  const r = await visit({ who: two, path: 'friends' });
  await r.click('[data-do="refuse"]');
  await r.waitForSelector('.asks', { state: 'detached' });
  check('“not now” needs no card', !(await r.isVisible('#cardName')));
  await p.reload();
  await p.waitForSelector(friend(one.name));
  check('whoever asked sees the new friend', true);
  check(
    '…and of the refusal, only a request that waits',
    await p.isVisible(met('small', two.name)),
  );

  await r.click(met('[data-do="ask"]', owner.name));
  await r.click(`#emojis [data-e="${OTHER}"]`);
  await r.click('#friendsDlg [type="submit"]');
  await r.waitForSelector(friend(owner.name));
  check('whoever refused may still ask, and it is a yes at once', true);

  const fresh = await visit({ who: owner, path: 'new' });
  await fresh.waitForSelector('#withWhom');
  check(
    'a new game offers friends first, and then the others',
    JSON.stringify(await offered(fresh)) === JSON.stringify([one, two, three].map((x) => x.name)),
    await offered(fresh),
  );
  check('…each under a title', (await fresh.locator('#withWhom .label').count()) === 2);
  await done(fresh);

  await p.reload();
  p.refuse = true;
  await p.click(`${friend(one.name)} summary`);
  await p.click(`${friend(one.name)} [data-do="remove"]`);
  await settled(p);
  check('removing asks first', await p.isVisible(friend(one.name)));
  await p.click(`${friend(one.name)} [data-do="remove"]`);
  await p.waitForSelector(met('[data-do="ask"]', one.name));
  check('…and is for both', (await friendsOf(one)).friends.length === 0);

  await p.click(`${friend(two.name)} summary`);
  await p.click(`${friend(two.name)} [data-do="block"]`);
  await p.waitForSelector(friend(two.name), { state: 'detached' });
  check('a block takes them out of every list', !(await p.isVisible(met('', two.name))));
  check('…on both sides', !JSON.stringify(await friendsOf(two)).includes(`"${owner.name}"`));
  const without = await visit({ who: owner, path: 'new' });
  await without.waitForSelector('#withWhom');
  check('…and out of a new game', !(await offered(without)).includes(two.name));
  await done(without);
  await p.click('#blocked summary');
  await p.click(`[data-blocked="${two.name}"] [data-do="unblock"]`);
  await p.waitForSelector(met('[data-do="ask"]', two.name));
  check('undone, they may be asked again', true);
  await p.click(`[data-block="${three.name}"]`);
  await p.waitForSelector(`[data-blocked="${three.name}"]`);
  check('whoever never asked may be blocked too', !(await p.isVisible(met('', three.name))));

  await p.click('[data-go="friends/card"]');
  await p.fill('#cardName', TITLE2);
  await p.click('#friendsDlg [type="submit"]');
  await p.waitForSelector('#met');
  check('my card can be changed', (await friendsOf(owner)).card.name === TITLE2);
  await as(owner, 'POST', '/friends/card', { name: 'W'.repeat(12), emoji: EMOJI });
  await p.reload();
  await p.waitForSelector('[data-go="friends/card"]');
  await p.setViewportSize({ width: 320, height: 640 });
  await settled(p);
  check(
    'the widest nickname stays within its line, on the smallest phone',
    await p.locator('[data-go="friends/card"]').evaluate((x) => x.scrollWidth <= x.clientWidth),
  );
  await as(owner, 'POST', '/friends/card', { name: TITLE2, emoji: EMOJI });
  await p.reload();
  await settled(p);
  await p.goto(p.url().replace(/#.*/, '#/new'));
  await p.waitForSelector('#groupName');
  check('…and fills my nickname in a new game', (await p.inputValue('#groupName')) === TITLE2);
  for (const page of [p, q, r]) await done(page);
});

// The card's emoji is the one of every new game, on a device that never chose one.
await scenario(async () => {
  const [owner, one] = (await group(FAMILY.slice(0, 2), TITLE2, '-card')).people;
  await card(owner);
  await card(one, OTHER);
  await befriend(owner, one);
  const p = await visit({ who: owner });
  await settled(p);
  await p.click('[data-act="new-group"]');
  await p.fill('#groupTitle', TITLE2);
  await p.click('.opening [type="submit"]');
  await p.waitForSelector('#grpPeople');
  await settled(p);
  check(
    'the emoji of my card comes into the game',
    (await p.textContent('#grpPeople')).includes(EMOJI),
  );
  await done(p);

  const english = await visit({ who: one, path: 'friends', ctx: { locale: 'en-US' } });
  await english.click(`${friend(owner.name)} summary`);
  check(
    'every label fits in its button, in English too',
    await english
      .locator('#friendsDlg button')
      .evaluateAll((all) => all.every((x) => x.scrollWidth <= x.clientWidth)),
  );
  await done(english);

  // Gone while it was on screen.
  const q = await visit({ who: one, path: 'friends' });
  await q.click(`${friend(owner.name)} summary`);
  const [{ id }] = (await friendsOf(one)).friends;
  await as(owner, 'DELETE', `/friends/${id}`);
  await q.click(`${friend(owner.name)} [data-do="remove"]`);
  await q.waitForSelector(friend(owner.name), { state: 'detached' });
  check('one that is no more says so, and goes', (await q.textContent('#toast')).length > 0);
  await done(q);
});

// Nobody yet; and the smallest phones, where the name gives way to the third button.
await scenario(async () => {
  for (const where of ['he-IL', 'en-US']) {
    const p = await visit({
      who: await person('nobody-yet'),
      path: 'friends',
      ctx: { locale: where },
    });
    await p.waitForSelector('#myFriends', { state: 'attached' });
    check('with nobody, it says how friends come', await p.isVisible('#friendsDlg p.muted'));
    check('…and there is nobody to block', !(await p.isVisible('#blocked')));
    await p.click('#friendsDlg .x');
    for (const width of [320, 340, 359, 360, 375, 390]) {
      await p.setViewportSize({ width, height: 640 });
      const found = await p.evaluate(() => {
        const box = (x) => x.getBoundingClientRect();
        const mark = box(document.querySelector('header .ball'));
        const word = box(document.querySelector('header .word'));
        const buttons = [...document.querySelectorAll('header .corner button')].map(box);
        // On the mark's line, or out of sight under it.
        const seen = word.top < mark.bottom;
        const inSight = [mark, ...(seen ? [word] : []), ...buttons].sort((a, b) => a.left - b.left);
        const title = box(document.querySelector('header h1'));
        return {
          seen,
          // What is left of the title's line, past its gap.
          spare: title.width - mark.width - word.width - 8,
          apart: inSight.every((x, k) => !k || x.left >= inSight[k - 1].right),
          whole: inSight.every((x) => x.left >= 0 && x.right <= window.innerWidth),
        };
      });
      const ok = found.apart && found.whole && (await noOverflow(p));
      check(`${where}, ${width}: nothing is cut, and nothing covers anything`, ok, found);
      if (width === 320) check(`${where}: on the smallest, the mark stands alone`, !found.seen);
      if (width >= (where === 'he-IL' ? 360 : 390))
        check(
          `${where}, ${width}: the name is beside it, with room to spare`,
          found.seen && found.spare >= 6,
          found,
        );
    }
    check('the name is still read aloud', (await p.textContent('h1')).trim().length > 0);
    await done(p);
  }
});

// Slow reception: the list of friends is read beside everything else, and never in its way.
await scenario(async () => {
  const [owner, one] = (await group(FAMILY.slice(0, 3), TITLE2, '-slow')).people;
  await card({ ...owner, name: TITLE });
  const p = await visit({ who: owner });
  await settled(p);
  /** The server answers now, and the page hears it only once what this returns is called. */
  const late = async () => {
    let go;
    const held = new Promise((heard) => (go = heard));
    await p.route(/\/friends$/, async (route) => {
      const response = await route.fetch();
      await held;
      await route.fulfill({ response });
    });
    return async () => {
      go();
      await settled(p);
      await p.unroute(/\/friends$/);
    };
  };

  let arrive = await late();
  await p.evaluate(() => localStorage.removeItem('family-bingo:groups'));
  await p.reload();
  const shown = await p.waitForSelector('.game', { timeout: 3000 }).catch(() => null);
  check('my games do not wait for it', shown !== null);
  await arrive();

  const goTo = (path) => p.evaluate((to) => (location.hash = to), `#/${path}`);
  await goTo('new');
  await p.reload();
  await settled(p);
  check(
    'my card fills a new game after a refresh too',
    (await p.inputValue('#groupName')) === TITLE,
  );
  arrive = await late();
  await p.reload();
  await p.fill('#groupName', one.name);
  await arrive();
  check('…and never what was typed meanwhile', (await p.inputValue('#groupName')) === one.name);

  await goTo('');
  await settled(p);
  arrive = await late();
  await p.click('#friends');
  await p.click(met('[data-do="ask"]', one.name));
  await p.waitForSelector(met('small', one.name));
  await arrive();
  check('a list read before a request does not undo it', await p.isVisible(met('small', one.name)));
  check(
    'every button is large enough for a finger',
    await p
      .locator('#friendsDlg button:visible')
      .evaluateAll((all) => all.every((x) => x.getBoundingClientRect().height >= 44)),
  );
  await p.click('#friendsDlg .x');

  // Saving an emoji in the settings, and leaving them before it is saved.
  let go;
  const held = new Promise((heard) => (go = heard));
  await p.route(/\/friends\/card$/, async (route) => {
    await held;
    await route.continue();
  });
  await p.click('#account');
  await p.click('[data-go="account/emoji"]');
  await p.click(`#emojis [data-e="${OTHER}"]`);
  await Promise.all([
    p.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/friends/card')),
    p.click('#accountDlg [type="submit"]'),
  ]);
  await p.click('#accountDlg .x');
  await p.click('#myPassport');
  go();
  await settled(p);
  check('an emoji saved late leaves the next screen open', p.url().endsWith('#/passport'), p.url());
  check('…and is on my card', (await friendsOf(owner)).card.emoji === OTHER);
  await done(p);
});
