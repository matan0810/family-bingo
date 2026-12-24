import { generateKeyPairSync } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import {
  aboutOf,
  cardFor,
  eventsFor,
  HISTORY,
  ITEMS,
  marksFor,
  MIGRATED,
  NEW_ITEMS,
  PLAY_AT,
  PLAYERS,
  RATINGS,
  ROLE,
  SETTINGS,
  SIZE,
  SUGGESTION,
  TITLE,
  TITLE2,
  UNKNOWN,
} from '../../tests/fixtures.mjs';
import { COLORS } from '../../shared/game/config';
import type { GroupView } from '../../shared/view';
import { convert, fileOf, fits, type Documents } from '../../scripts/import/convert';
import { plain, readAll, readKey } from '../../scripts/import/firestore';
import { EMPTY_GROUPS, targetsOf } from '../../scripts/import/target';
import { account, env } from './client';
import { as, joinAs, read } from './family';

/** The old game in Firestore, as it is kept there, brought in and seen through the Worker. */

const LEGACY = SETTINGS.base;
const NOW = 1_800_000_000_000;
const [LOOK = ''] = [...COLORS.keys()].slice(-1);

const byId = (list: readonly { id: string }[]) =>
  new Map<string, unknown>(list.map(({ id, ...rest }) => [id, rest]));
const pairs = (list: readonly { item: string; player: string }[]) =>
  new Map<string, unknown>(list.map((x) => [`${x.item}_${x.player}`, x]));

function oldGame(status: string, settings: unknown = SETTINGS.full): Documents {
  const fresh = new Set(NEW_ITEMS.map((i) => i.id));
  return {
    config: new Map(settings ? [['settings', settings]] : []),
    // The first version keeps the text in the prediction, the later one beside it.
    items: byId(
      ITEMS.map(({ text, at, ...i }) => ({
        ...i,
        weight: 1,
        at: { seconds: PLAY_AT - 1000 + at },
        ...(!fresh.has(i.id) && { text }),
      })),
    ),
    texts: new Map(NEW_ITEMS.map(({ id, text }) => [id, { text }])),
    ratings: pairs(RATINGS),
    looks: new Map([[ROLE.founder, { e: LOOK }]]),
    game: new Map([
      [
        'state',
        status === 'play' || status === 'ended'
          ? {
              status,
              size: SIZE,
              win: 'line',
              at: { seconds: PLAY_AT },
              cards: Object.fromEntries(PLAYERS.map((p) => [p, cardFor(p, SIZE)])),
            }
          : { status, cards: {} },
      ],
    ]),
    marks: new Map(Object.entries(marksFor(SIZE)).map(([p, marked]) => [p, { marked }])),
    events: pairs(eventsFor(SIZE)),
    suggestions: byId([SUGGESTION]),
    history: byId(HISTORY),
  };
}

async function opened(name: string = ROLE.founder) {
  const owner = await account(name);
  const made = await read<{ invite: string; group: GroupView }>(
    await as(owner, 'POST', '/groups', { title: TITLE2, name }),
    201,
  );
  return { owner, id: made.group.id, invite: made.invite };
}
const targets = async () => targetsOf((await env.DB.prepare(EMPTY_GROUPS).all()).results);
async function bring(documents: Documents) {
  const [target] = await targets();
  if (!target) throw new Error('No group');
  const imported = convert(documents, target, LEGACY, NOW);
  env.DB.raw.exec(`BEGIN; ${fileOf(imported.changes)} COMMIT;`);
  return imported;
}
const named = (group: GroupView) => {
  const names = new Map(group.members.map((m) => [m.id, m.name]));
  return (id: string | undefined) => names.get(id ?? '');
};

it('brings the players, waiting for their people, with their roles and faces', async () => {
  const { owner, id } = await opened();
  const { left } = await bring(oldGame('entry'));
  expect(left).toBe(0);
  const group = await read(await as(owner, 'GET', `/groups/${id}`));
  const { players, founders, admins } = SETTINGS.full;
  expect(group.title).toBe(TITLE2);
  expect(group.members.map((m) => m.name)).toEqual(players);
  for (const m of group.members) {
    const mine = m.id === group.me;
    expect(m.role).toBe(
      mine ? 'owner' : [...founders, ...admins].includes(m.name) ? 'admin' : 'member',
    );
    expect(m.waiting).toBe(mine ? undefined : true);
    expect(m.emoji).toBe(m.name === ROLE.founder ? LOOK : undefined);
  }
});

it('brings every prediction, whichever version wrote it, word for word', async () => {
  const { owner, id } = await opened();
  await bring(oldGame('ended'));
  const group = await read(await as(owner, 'GET', `/groups/${id}`));
  const name = named(group);
  expect(
    group.predictions.map((p) => ({
      text: p.text,
      author: name(p.author),
      about: p.about.map(name),
    })),
  ).toEqual(ITEMS.map((i) => ({ text: i.text, author: i.author, about: aboutOf(i) })));
  expect(group.reveal?.ratings.map((r) => [name(r.member), r.stars])).toEqual(
    expect.arrayContaining(RATINGS.map((r) => [r.player, r.stars])),
  );
});

it('goes on with a game in the middle: cards, marks and their times', async () => {
  const { owner, id, invite } = await opened();
  await bring(oldGame('play'));
  const group = await read(await as(owner, 'GET', `/groups/${id}`));
  const name = named(group);
  expect([group.status, group.size, group.win, group.startedAt]).toEqual([
    'play',
    SIZE,
    'line',
    PLAY_AT * 1000,
  ]);
  const textOf = new Map(group.predictions.map((p) => [p.id, p.text]));
  const words = (ids: readonly string[]) => ids.map((old) => ITEMS.find((i) => i.id === old)?.text);
  expect(group.play?.card.map((p) => textOf.get(p ?? ''))).toEqual(
    words(cardFor(ROLE.founder, SIZE)),
  );
  const marks: Record<string, string[]> = marksFor(SIZE);
  expect(
    Object.fromEntries((group.play?.scores ?? []).map((s) => [name(s.member), s.marked])),
  ).toEqual(Object.fromEntries(Object.entries(marks).map(([p, ids]) => [p, ids.length])));
  const mine = eventsFor(SIZE).filter((e) => e.player === ROLE.founder);
  expect(group.play?.mine.map((m) => m.at)).toEqual(mine.map((e) => e.at.seconds * 1000));
  expect(group.play?.scores.find((s) => s.member === group.me)?.bingoAt).toBe(
    Math.max(...mine.map((e) => e.at.seconds * 1000)),
  );
  // Someone of the family comes in by the invite, and finds their card.
  const friend = await account(ROLE.player);
  const theirs = await read(await joinAs(friend, { id, invite }, ROLE.player, true), 201);
  expect(theirs.play?.card).toHaveLength(SIZE * SIZE);
  expect(theirs.play?.mine).toHaveLength(marks[ROLE.player]?.length ?? -1);
});

it('brings the ratings and the suggestions of a game being rated', async () => {
  const { owner, id } = await opened();
  await bring(oldGame('rate'));
  const { rating } = await read(await as(owner, 'GET', `/groups/${id}`));
  expect(rating?.mine).toHaveLength(RATINGS.filter((r) => r.player === ROLE.founder).length);
  expect(MIGRATED?.author).toBe(ROLE.founder);
  expect(rating?.received.map((s) => s.text)).toEqual([SUGGESTION.text]);
});

it('brings the games that ended', async () => {
  const { owner, id } = await opened();
  await bring(oldGame('entry'));
  const group = await read(await as(owner, 'GET', `/groups/${id}`));
  const name = named(group);
  expect(
    group.history.map(({ at, title, size, results, prophets }) => ({
      at: { seconds: at / 1000 },
      title,
      size,
      results: results.map((r) => ({ ...r, p: name(r.p) })),
      prophets: prophets.map((r) => ({ ...r, p: name(r.p) })),
    })),
  ).toEqual(
    HISTORY.map(({ at, title, size, results, prophets }) => ({
      at,
      title,
      size,
      results,
      prophets,
    })),
  );
});

it('keeps aside whoever left, with what they wrote', async () => {
  const { owner, id } = await opened();
  await bring(oldGame('ended', SETTINGS.removed));
  const group = await read(await as(owner, 'GET', `/groups/${id}`));
  expect(group.members.find((m) => m.name === ROLE.removed)?.away).toBe(true);
  expect(group.predictions).toHaveLength(
    ITEMS.filter((i) => ![i.author, ...aboutOf(i)].includes(ROLE.removed)).length,
  );
});

it('takes the first version’s players when none were saved', async () => {
  const { owner, id } = await opened();
  await bring(oldGame('entry', null));
  const group = await read(await as(owner, 'GET', `/groups/${id}`));
  expect(group.members.map((m) => m.name)).toEqual(LEGACY.players);
});

it('leaves out what makes no sense, and counts it', async () => {
  await opened();
  const broken = oldGame('entry');
  const { left, taken } = await bring({
    ...broken,
    items: new Map([...(broken.items ?? []), ['bad', { text: TITLE }]]),
    ratings: new Map([
      ['a', { item: UNKNOWN, player: ROLE.player, stars: 1 }],
      ['b', { item: ITEMS[0]?.id, player: ROLE.player, stars: 9 }],
    ]),
  });
  expect(left).toBe(3);
  expect(taken.predictions).toBe(ITEMS.length);
  expect(taken.ratings).toBeUndefined();
});

it('goes only into a group that is empty, of someone who played', async () => {
  const { players } = SETTINGS.full;
  await opened(UNKNOWN.slice(0, 12));
  expect((await targets()).filter((t) => fits(t, players))).toHaveLength(0);
  await opened(ROLE.founder.toUpperCase());
  const [target] = (await targets()).filter((t) => fits(t, players));
  if (!target) throw new Error('No group');
  const once = fileOf(convert(oldGame('entry'), target, LEGACY, NOW).changes);
  env.DB.raw.exec(once);
  expect((await targets()).filter((t) => fits(t, players))).toHaveLength(0);
});

it('refuses cards that do not fit the board', async () => {
  await opened();
  const game = oldGame('play');
  const state = { status: 'play', size: SIZE + 1, cards: { [ROLE.player]: [ITEMS[0]?.id] } };
  await expect(bring({ ...game, game: new Map([['state', state]]) })).rejects.toThrow();
});

it('reads Firestore’s own way of writing values', () => {
  expect(
    plain({
      mapValue: {
        fields: {
          text: { stringValue: TITLE },
          count: { integerValue: '3' },
          share: { doubleValue: 0.5 },
          bingo: { booleanValue: true },
          at: { timestampValue: new Date(PLAY_AT * 1000).toISOString() },
          none: { nullValue: null },
          empty: { arrayValue: {} },
          list: { arrayValue: { values: [{ stringValue: TITLE2 }] } },
        },
      },
    }),
  ).toEqual({
    text: TITLE,
    count: 3,
    share: 0.5,
    bingo: true,
    at: { seconds: PLAY_AT },
    none: null,
    empty: [],
    list: [TITLE2],
  });
});

it('says a key is wrong without showing it', () => {
  for (const wrong of ['', TITLE, JSON.stringify({ private_key: TITLE })])
    expect(() => readKey(wrong)).toThrow(/^(?!.*Trip).*key/);
});

it('reads every page of a collection, and never takes a part for the whole', async () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const key = {
    project: 'demo',
    email: 'robot@demo.test',
    secret: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  };
  const page = (id: string) => [{ name: `x/items/${id}`, fields: { text: { stringValue: id } } }];
  let refuse = false;
  vi.stubGlobal('fetch', (input: string | URL, init?: RequestInit) => {
    const url = new URL(input);
    if (url.pathname === '/token') return Promise.resolve(Response.json({ access_token: TITLE }));
    // It only ever reads.
    expect(init?.method).toBeUndefined();
    if (url.searchParams.get('pageToken'))
      return Promise.resolve(
        refuse ? new Response('{}', { status: 503 }) : Response.json({ documents: page('b') }),
      );
    return Promise.resolve(Response.json({ documents: page('a'), nextPageToken: 'next' }));
  });
  try {
    const { items } = await readAll(key, ['items']);
    expect([...(items ?? [])]).toEqual([
      ['a', { text: 'a' }],
      ['b', { text: 'b' }],
    ]);
    refuse = true;
    await expect(readAll(key, ['items'])).rejects.toThrow('503');
  } finally {
    vi.unstubAllGlobals();
  }
});
