// The screens around the game: signing in, joining, the groups and the group's tab, for screens.mjs
// to look at. Nothing here changes a group, so all of them share these.
import { SITE_ACTIONS } from '../../shared/admin.ts';
import { EMOJIS } from '../source.mjs';
import { DEVICE_ERROR, NEWS, PLAYERS, TITLE2 } from '../fixtures.mjs';
import { as, group, inviteTo, makeAdmin, move, person, predict, visit } from './server.mjs';

const FAMILY = PLAYERS.slice(0, 4);
const writing = await group(FAMILY);
for (const name of PLAYERS.slice(4))
  await as(writing.owner, 'POST', `/groups/${writing.id}/names`, { name });
await predict(writing);
const playing = await group(FAMILY, TITLE2);
for (const [g, symbols] of [
  [writing, ['🏔️', '🇮🇹', '⛷️']],
  [playing, ['🏖️', '🇬🇷']],
])
  await as(g.owner, 'POST', `/groups/${g.id}/symbols`, { symbols });
await predict(playing);
await move(playing, 'entry', 'rate');
await move(playing, 'rate', 'play');
const { owner } = writing;
/** Invited to a game that nobody else here is in. */
const invited = await person('invited');
const hosts = await group([PLAYERS[4], 'invited', PLAYERS[5]], TITLE2);
const {
  group: { id: calling },
  invite: secret,
} = await as(hosts.owner, 'POST', '/groups', {
  title: TITLE2,
  name: hosts.owner.name,
  symbols: ['🏖️'],
  invite: [hosts.admin.id],
});
const [, , player] = writing.people;
const stranger = await person('stranger');
/** Someone with a friend, a request that waits, one they sent, and one they blocked. */
const social = await group([...PLAYERS], TITLE2, '-social');
const [me, ...others] = social.people;
for (const [k, who] of social.people.entries())
  await as(who, 'POST', '/friends/card', { name: who.name, emoji: EMOJIS[k] });
const friendsOf = (who) => as(who, 'GET', '/friends');
const askFriend = async (who, other) =>
  as(who, 'POST', '/friends/requests', {
    person: (await friendsOf(who)).met.find((one) => one.name === other.name).id,
  });
await askFriend(others[0], me);
await as(me, 'POST', `/friends/requests/${(await friendsOf(me)).asking[0].id}`);
await askFriend(others[1], me);
await askFriend(me, others[2]);
await as(me, 'POST', '/friends/blocks', { person: others[4].id });
const siteAdmin = await person('site-admin');
await makeAdmin(siteAdmin);

const at = (options, then) => async (ctx) => {
  const p = await visit({ ...options, ctx });
  await then?.(p);
  return p;
};
/** With a message to everyone, and failures for the admin: told to this page alone. */
const told = (options, then) => async (ctx) => {
  const message = { ...NEWS, until: Date.now() + 86_400_000 };
  const failures = [
    { where: 'POST /groups/:id/predictions/:id/suggestion', kind: 'TypeError', times: 1 },
    { where: 'GET /groups/:id', kind: 'Error', times: 12 },
  ].map((f) => ({ ...f, lastAt: Date.now() }));
  const p = await at(options)(ctx);
  const add = (path, more) =>
    p.route(path, async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, json: more(await response.json()) });
    });
  await add(/:\d+\/site$/, () => ({ message }));
  await add(/:\d+\/admin$/, (site) => ({
    ...site,
    message,
    reports: [
      { id: 1, day: '2026-12-27', words: NEWS.he.repeat(5), screen: 'play', version: '1.2.3' },
    ],
    errors: [DEVICE_ERROR],
    stopped: ['games'],
    uses: [{ event: 'visit', week: 12, month: 48 }],
    log: SITE_ACTIONS.map((action) => ({ at: Date.now(), action })),
    health: { version: '1.2.3', deployedAt: Date.now(), bytes: 1_234_567, failures },
  }));
  await p.reload();
  await p.waitForSelector('#news', { state: 'attached' });
  await then?.(p);
  return p;
};
const owning = {
  who: owner,
  group: writing,
  path: 'settings/people',
};
const search = async (p, name) => {
  await p.click('#findPerson summary');
  await p.fill('#adminTitle', writing.title);
  await p.fill('#adminName', name);
  await p.click('#findPerson [type="submit"]');
  await p.waitForSelector('#found li');
};
export const GROUP_SCREENS = [
  ['signin', at({})],
  ['signed-failed', at({ path: 'signed-in?error=cancelled&back=/join' })],
  ['join-out', at({ path: inviteTo(writing) })],
  ['join-names', at({ who: stranger, path: inviteTo(writing) })],
  [
    'join-new',
    at({ who: stranger, path: inviteTo(writing) }, (p) => p.click('[data-act="new-name"]')),
  ],
  ['join-started', at({ who: stranger, path: inviteTo(playing) })],
  ['join-wrong', at({ path: 'join' })],
  ['home', at({ who: owner })],
  ['account', at({ who: owner, path: 'account' })],
  [
    'privacy',
    at({ who: owner, path: 'account' }, async (p) => {
      await p.click('#accountDlg a[href*="/privacy.html"]');
      await p.waitForSelector('.written');
    }),
  ],
  ['about', at({ path: 'about' })],
  ['account-emoji', at({ who: owner, path: 'account/emoji' })],
  ['account-report', at({ who: owner, path: 'account/report' })],
  ['account-admin-line', at({ who: siteAdmin, path: 'account' })],
  ['admin-code', at({ who: stranger, path: 'account/admin' })],
  [
    'admin-site',
    at({ who: siteAdmin, path: 'account/admin' }, async (p) => {
      await p.waitForSelector('[data-total]');
    }),
  ],
  [
    'admin-news',
    told({ who: siteAdmin, path: 'account/admin' }, async (p) => {
      await p.waitForSelector('#failures');
      await p.click('#siteLog summary');
      await p.locator('#siteLog').scrollIntoViewIfNeeded();
    }),
  ],
  ['news-none', told({ who: stranger })],
  ['news-home', told({ who: owner })],
  ['news-play', told({ who: owner, group: playing })],
  ['admin-find', at({ who: siteAdmin, path: 'account/admin' }, (p) => search(p, player.name))],
  ['admin-owner', at({ who: siteAdmin, path: 'account/admin' }, (p) => search(p, owner.name))],
  ['home-invited', at({ who: invited }, (p) => p.waitForSelector('.invitation'))],
  [
    'join-invited',
    at({ who: invited, path: `join/${calling}/${secret}` }, (p) =>
      p.waitForSelector('[data-act="accept"]'),
    ),
  ],
  [
    'home-new-known',
    at({ who: owner, path: 'new' }, async (p) => {
      await p.click('#withWhom [data-who]');
      await p.locator('.opening [type="submit"]').scrollIntoViewIfNeeded();
    }),
  ],
  [
    'group-invite-known',
    at({ who: hosts.owner, group: { id: calling }, path: 'settings/people' }, async (p) => {
      await p.click('#inviteKnown summary');
      await p.click('#withWhom [data-who]');
    }),
  ],
  ['home-asked', at({ who: me }, (p) => p.waitForSelector('#friends b'))],
  ['friends', at({ who: me, path: 'friends' }, (p) => p.waitForSelector('.asks'))],
  [
    'friends-open',
    at({ who: me, path: 'friends' }, async (p) => {
      await p.click('#myFriends summary');
      await p.click('#blocked summary');
      await p.locator('#blocked').scrollIntoViewIfNeeded();
    }),
  ],
  ['friends-none', at({ who: stranger, path: 'friends' }, (p) => p.waitForSelector('[data-go]'))],
  ['friends-card', at({ who: me, path: 'friends/card' }, (p) => p.waitForSelector('#cardName'))],
  [
    'friends-new-game',
    at({ who: me, path: 'new' }, async (p) => {
      await p.click('#withWhom [data-who]');
      await p.locator('.opening [type="submit"]').scrollIntoViewIfNeeded();
    }),
  ],
  ['home-none', at({ who: stranger })],
  ['home-new', at({ who: stranger, path: 'new' })],
  ['home-symbols', at({ who: stranger, path: 'new' }, (p) => p.click('#symbols summary'))],
  [
    'home-flags',
    at({ who: stranger, path: 'new' }, async (p) => {
      await p.click('#symbols summary');
      await p.click('[data-kind="flags"]');
    }),
  ],
  ['group-entry', at({ who: player, group: writing })],
  ['group-play', at({ who: owner, group: playing })],
  [
    'group-people-owner',
    at(owning, async (p) => {
      await p.waitForSelector('[data-link]');
      await p.click(`[data-member="${player.name}"] summary`);
    }),
  ],
  ['group-log', at({ ...owning, path: 'settings/log' }, (p) => p.waitForSelector('.log li'))],
  ['group-danger', at({ ...owning, path: 'settings/danger' })],
  [
    'group-people-admin',
    at({ ...owning, who: writing.admin }, (p) => p.waitForSelector('[data-link]')),
  ],
  ['group-people-player', at({ who: player, group: writing, path: 'settings/people' })],
];
