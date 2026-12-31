// Inviting whoever one played with: choosing them for a new game, their answer from the home
// screen or from the link, and inviting them to a game that is open.
import { PLAYERS, TITLE, TITLE2 } from '../../fixtures.mjs';
import { check, done, scenario, settled, sheet } from '../harness.mjs';
import { checkStage, group, person, run, stage, viewOf, visit } from '../server.mjs';

const FAMILY = PLAYERS.slice(0, 5);
const NEXT = `${TITLE2} again`;

console.log('— invitations');
await scenario(async () => {
  const g = await group(FAMILY);
  const [owner, one, two, three, four] = g.people;
  const chosen = (p) => p.locator('#withWhom [aria-pressed="true"]').count();

  const alone = await visit({ who: await person('stranger'), path: 'new' });
  await settled(alone);
  check('with nobody to offer, a new game asks nothing', !(await alone.isVisible('#withWhom')));
  await done(alone);

  const p = await visit({ who: owner, path: 'new' });
  await p.waitForSelector('#withWhom');
  const offered = await p
    .locator('#withWhom [data-who]')
    .evaluateAll((all) => all.map((x) => x.dataset.who));
  check(
    'a new game offers whoever I played with, but me',
    JSON.stringify(offered) === JSON.stringify(FAMILY.slice(1)),
    offered,
  );
  await p.click('#withWhom [data-act="all"]');
  check('all at once', (await chosen(p)) === offered.length);
  await p.click('#withWhom [data-act="all"]');
  check('…and none', (await chosen(p)) === 0);
  for (const who of [one, two, three]) await p.click(`#withWhom [data-who="${who.name}"]`);
  await p.click(`#withWhom [data-who="${three.name}"]`);
  check('or one by one, and back', (await chosen(p)) === 2);
  await p.fill('#groupTitle', NEXT);
  await p.click('.opening [type="submit"]');
  await p.waitForSelector('#grpPeople');
  const people = await p.locator('#grpPeople .name').allTextContents();
  check(
    'the game opens with them in it already',
    JSON.stringify(people) === JSON.stringify([owner, one, two].map((x) => x.name)),
    people,
  );

  const q = await visit({ who: one });
  await q.waitForSelector(`[data-invitation="${NEXT}"]`);
  check(
    'it waits on their home screen, and says whose it is',
    (await q.textContent('.invitation')).includes(owner.name),
  );
  check('…with their own games', (await q.locator('.game[data-group]').count()) === 1);
  await q.click('.invitation [data-act="accept"]');
  await checkStage('one tap, and in', q, 'entry');
  check('…by the name that waited', (await q.title()) === NEXT);
  // Only one who is in can be made an admin.
  await p.waitForSelector(`[data-member="${one.name}"] [data-do="role"]`, { state: 'attached' });
  check('whoever opened it sees them come in', true);

  const r = await visit({ who: two });
  r.refuse = true;
  await r.click('.invitation [data-act="decline"]');
  await settled(r);
  check('“not this time” asks first', await r.isVisible('.invitation'));
  await r.click('.invitation [data-act="decline"]');
  await r.waitForSelector('.invitation', { state: 'detached' });
  check('…and then it is gone, and my games stay', (await r.locator('.game').count()) === 1);
  await p.waitForSelector(`[data-back="${two.name}"]`);
  check('…and the name is out of the game', true);

  await p.click('#inviteKnown summary');
  const still = await p
    .locator('#withWhom [data-who]')
    .evaluateAll((all) => all.map((x) => x.dataset.who));
  check(
    'later, whoever is not in it is offered, and never one who said no',
    JSON.stringify(still) === JSON.stringify([three.name, four.name]),
    still,
  );
  check('…and the button waits for a choice', await p.isDisabled('[data-grp="invite"]'));
  await p.click(`#withWhom [data-who="${three.name}"]`);
  await p.click('[data-grp="invite"]');
  await p.waitForSelector(`#grpPeople [data-member="${three.name}"]`);
  await settled(p);
  check('…and is then in the list', !(await p.isVisible(`#withWhom [data-who="${three.name}"]`)));

  const link = (await p.getAttribute('[data-link]', 'data-link')).split('#/')[1];
  const byLink = await visit({ who: three, path: link });
  await byLink.waitForSelector('[data-act="accept"]');
  check(
    'from the link, whoever is invited chooses no name',
    !(await byLink.isVisible('#myName')) &&
      (await byLink.textContent('[data-act="accept"]')).includes(three.name),
  );
  await byLink.click('[data-act="accept"]');
  await checkStage('…and is in by one tap', byLink, 'entry');
  const uninvited = await visit({ who: four, path: link });
  await uninvited.waitForSelector('#myName');
  check('whoever is not chooses one, as ever', (await stage(uninvited)) === 'join');

  const player = await visit({ who: one, group: g });
  await sheet(player, 'people');
  check('a player invites nobody', !(await player.isVisible('#inviteKnown')));
  check('and the first game is as it was', (await viewOf(g, owner)).title === TITLE);
  for (const page of [p, q, r, byLink, uninvited, player]) await done(page);
});

// Gone while it was on screen: taken out of the game meanwhile.
await scenario(async () => {
  const g = await group(FAMILY.slice(0, 2), TITLE, '-gone');
  const [owner, one] = g.people;
  const p = await visit({ who: owner, path: 'new' });
  await p.click('#withWhom [data-act="all"]');
  await p.fill('#groupTitle', NEXT);
  await p.click('.opening [type="submit"]');
  await p.waitForSelector('#grpPeople');
  const q = await visit({ who: one });
  await q.waitForSelector('.invitation');
  run('DELETE FROM invitations');
  await q.click('.invitation [data-act="accept"]');
  await q.waitForSelector('.invitation', { state: 'detached' });
  check('one that is no more says so, and goes', (await q.textContent('#toast')).length > 0);
  await checkStage('…and nobody is moved', q, 'home');
  for (const page of [p, q]) await done(page);
});
