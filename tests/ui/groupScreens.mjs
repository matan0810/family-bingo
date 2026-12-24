// The screens around the game: signing in, joining, the groups and the group's tab, for screens.mjs
// to look at. Nothing here changes a group, so all of them share these.
import { PLAYERS, TITLE2 } from '../fixtures.mjs';
import { sheet } from './harness.mjs';
import { as, group, inviteTo, move, person, predict, visit } from './server.mjs';

const FAMILY = PLAYERS.slice(0, 4);
const writing = await group(FAMILY);
for (const name of PLAYERS.slice(4))
  await as(writing.owner, 'POST', `/groups/${writing.id}/names`, { name });
await predict(writing);
const playing = await group(FAMILY, TITLE2);
await predict(playing);
await move(playing, 'entry', 'rate');
await move(playing, 'rate', 'play');
const { owner } = writing;
const [, , player] = writing.people;
const stranger = await person('stranger');

const at = (options, then) => async (ctx) => {
  const p = await visit({ ...options, ctx });
  await then?.(p);
  return p;
};
const owning = {
  who: owner,
  group: writing,
  path: 'settings/game',
  saved: { 'family-bingo:invites': JSON.stringify({ [writing.id]: writing.invite }) },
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
  ['groups', at({ who: owner, path: 'groups' })],
  ['account', at({ who: owner, path: 'groups/account' }, (p) => p.click('#accountDanger summary'))],
  ['groups-none', at({ who: stranger })],
  ['groups-new', at({ who: stranger, path: 'groups/new' })],
  ['group-entry', at({ who: player, group: writing })],
  ['group-play', at({ who: owner, group: playing })],
  ['group-me', at({ who: player, group: writing, path: 'settings/me' })],
  ['group-tab-owner', at(owning, (p) => p.click(`[data-member="${player.name}"] summary`))],
  [
    'group-tab-rare',
    at(owning, async (p) => {
      await p.click('#grpLog summary');
      await p.waitForSelector('.log li');
      await p.click('#grpDanger summary');
    }),
  ],
  [
    'group-tab-player',
    at({ who: player, group: writing }, async (p) => {
      await sheet(p, 'game');
    }),
  ],
];
