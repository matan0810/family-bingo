import { MIN_PLAYERS, TUNE, type Status, type Tuning } from '../../shared/game/config';
import { anotherCard, endStats, makeCards, scoreRows, weightOf } from '../../shared/game/logic';
import { marksOf } from '../../shared/game/marks';
import { STAMPS } from '../../shared/game/stamps';
import type { Item } from '../../shared/game/types';
import { ID, newId } from '../../shared/ids';
import { readCeremony, readMark, readMove, type Move } from '../../shared/requests';
import { answer, change, memberOf, Outdated, writer, type Who } from './change';
import type { Env } from './env';
import { confirmed } from './groups';
import { readBody, refuse } from './http';
import { first, type Statement } from './sql';
import { averageOf, cardsIn, membersIn, predictionsIn, ratingsIn } from './view';

// The game: its phases, the cards, the marks and how it ends.

/** Where each phase may go. Back from playing, the cards and the marks are gone. */
const NEXT: Readonly<Record<Status, readonly Status[]>> = {
  entry: ['rate'],
  rate: ['entry', 'play'],
  play: ['rate', 'entry', 'ended'],
  // Another game is a new one.
  ended: [],
};

/** How often the results are counted again when a cell is marked meanwhile. */
const MOST_TRIES = 5;

/** POST /groups/:id/phase: the admin moves the game on, or back. */
export async function movePhase(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'game.run');
  const { from, to, deal } = await readBody(request, readMove);
  if (from !== who.group.status) throw refuse('wrong-phase');
  if (!NEXT[from].includes(to) || (to === 'play') !== (deal !== undefined))
    throw refuse('bad-request');
  const move = async (now: Who) =>
    change(env, now, { during: [from], to, log: [`phase.${to}`], unchanged: to === 'ended' }, [
      // Suggested wordings live only while rating.
      env.DB.prepare(
        'DELETE FROM suggestions WHERE prediction IN (SELECT id FROM predictions WHERE group_id = ?1)',
      ).bind(groupId),
      ...(await steps(env, now, to, deal)),
    ]);
  let now = who;
  for (let tries = 1; ; tries++)
    try {
      await move(now);
      return await answer(env, now);
    } catch (error) {
      // A cell was marked while the results were counted: they are counted again.
      if (!(error instanceof Outdated) || tries === MOST_TRIES) throw error;
      now = await memberOf(env, who.user, groupId);
    }
}

function steps(env: Env, who: Who, to: Status, deal: Move['deal']) {
  if (deal) return dealing(env, who, deal);
  if (to === 'ended') return ending(env, who);
  return [
    clearCards(env, who.group.id),
    env.DB.prepare('UPDATE groups SET started_at = NULL WHERE id = ?1').bind(who.group.id),
  ];
}

const clearCards = (env: Env, groupId: string) =>
  env.DB.prepare(
    'DELETE FROM cards WHERE member IN (SELECT id FROM members WHERE group_id = ?1)',
  ).bind(groupId);

/** The cards as one statement: they may be hundreds of rows. */
const insertCards = (env: Env, cards: Record<string, readonly string[]>) =>
  env.DB.prepare(
    `INSERT INTO cards (member, place, prediction)
       SELECT value ->> 0, value ->> 1, value ->> 2 FROM json_each(?1)`,
  ).bind(
    JSON.stringify(
      Object.entries(cards).flatMap(([member, ids]) => ids.map((id, k) => [member, k, id])),
    ),
  );

/** What the cards are drawn by, and who draws. */
async function drawing(env: Env, who: Who, size: number, tune: Tuning) {
  const { id } = who.group;
  const [members, predictions, ratings] = await Promise.all([
    membersIn(env.DB, id),
    predictionsIn(env.DB, id),
    ratingsIn(env.DB, id),
  ]);
  const stars = averageOf(ratings);
  const items = predictions.map((p): Item => ({ ...p, weight: 1, at: null }));
  const N = size ** 2;
  return {
    players: members.filter((m) => !m.away).map((m) => m.id),
    /** Whether there is a full card for a player. */
    enoughFor: (p: string) => items.filter((i) => !i.about.includes(p)).length >= N,
    rules: {
      items,
      N,
      shared: TUNE.shared[tune.shared],
      mix: TUNE.mix[tune.mix],
      weight: (i: Item) => weightOf(i, stars, TUNE.stars[tune.stars]),
    },
  };
}

async function dealing(
  env: Env,
  who: Who,
  { size, win, tune }: NonNullable<Move['deal']>,
): Promise<Statement[]> {
  const { players, enoughFor, rules } = await drawing(env, who, size, tune);
  if (players.length < MIN_PLAYERS || !players.every(enoughFor)) throw refuse('not-enough');
  return [
    clearCards(env, who.group.id),
    insertCards(env, makeCards({ ...rules, players })),
    env.DB.prepare('UPDATE groups SET size = ?1, win = ?2, started_at = ?3 WHERE id = ?4').bind(
      size,
      win,
      Date.now(),
      who.group.id,
    ),
  ];
}

/** The results go to the history; the cards stay for the summary until the next game. */
async function ending(env: Env, who: Who): Promise<Statement[]> {
  const { id, title, size, win, symbols, stamp } = who.group;
  const [cards, predictions] = await Promise.all([cardsIn(env.DB, id), predictionsIn(env.DB, id)]);
  const players = [...cards.keys()];
  const marks = Object.fromEntries(
    [...cards].map(([member, card]) => [member, marksOf(card, size ?? 0)]),
  );
  const { prophets } = endStats({
    players,
    byId: new Map(predictions.map((p) => [p.id, { ...p, weight: 1, at: null }])),
    cards: Object.fromEntries(
      [...cards].map(([member, card]) => [member, card.flatMap((c) => c.prediction ?? [])]),
    ),
    marks,
    events: {},
    ratings: [],
    startAt: null,
  });
  const results = scoreRows(players, marks, win).map(({ p, place, n, bingo, blackout }) => ({
    p,
    place,
    n,
    bingo,
    blackout,
  }));
  return [
    env.DB.prepare(
      `INSERT INTO past_games (id, group_id, ended_at, title, size, results, prophets, symbols, stamp)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`,
    ).bind(
      newId(),
      id,
      Date.now(),
      title,
      size ?? 0,
      JSON.stringify(results),
      JSON.stringify(prophets.map(({ p, n }) => ({ p, n }))),
      symbols.join(' '),
      STAMPS.write(stamp),
    ),
  ];
}

/** POST /groups/:id/predictions/:id/mark {on}: a cell of my card. */
export async function mark(
  request: Request,
  env: Env,
  groupId: string,
  id: string,
): Promise<Response> {
  const who = await writer(request, env, groupId, 'card.mark');
  const { on } = await readBody(request, readMark);
  const cell = await first(
    env.DB.prepare('SELECT 1 AS n FROM cards WHERE member = ?1 AND prediction = ?2').bind(
      who.id,
      id,
    ),
  );
  if (!cell) throw refuse('not-found');
  await change(env, who, { during: ['play'] }, [
    // The time is the server's, and a second tap does not move it.
    env.DB.prepare(
      `UPDATE cards SET marked_at = CASE WHEN ?3 = 1 THEN COALESCE(marked_at, ?4) END
        WHERE member = ?1 AND prediction = ?2`,
    ).bind(who.id, id, on ? 1 : 0, Date.now()),
  ]);
  return answer(env, who);
}

/** POST /groups/:id/ceremony {ceremony}: how the results are uncovered; in any phase. */
export async function setCeremony(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'game.run');
  const { ceremony } = await readBody(request, readCeremony);
  await change(env, who, {}, [
    env.DB.prepare('UPDATE groups SET ceremony = ?1 WHERE id = ?2').bind(ceremony, groupId),
  ]);
  return answer(env, who);
}

const EVEN: Tuning = { shared: 1, stars: 1, mix: 1 };

/** POST /groups/:id/members/:id/card: a new card in the middle of a game; its marks start over. */
export async function giveNewCard(
  request: Request,
  env: Env,
  groupId: string,
  memberId: string,
): Promise<Response> {
  const who = await writer(request, env, groupId, 'settings.write');
  if (who.group.status !== 'play') throw refuse('wrong-phase');
  const old = ID.test(memberId) && (await cardsIn(env.DB, groupId)).get(memberId);
  if (!old) throw refuse('not-found');
  const { enoughFor, rules } = await drawing(env, who, who.group.size ?? 0, EVEN);
  if (!enoughFor(memberId)) throw refuse('not-enough');
  const had = old.flatMap((cell) => cell.prediction ?? []);
  await change(env, who, { during: ['play'], log: ['card.new', memberId] }, [
    env.DB.prepare('DELETE FROM cards WHERE member = ?1').bind(memberId),
    insertCards(env, { [memberId]: anotherCard(memberId, had, rules) }),
  ]);
  return answer(env, who);
}

/** DELETE /groups/:id/predictions: a new trip starts with none; the ratings go with them. */
export async function wipeTrip(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'settings.write');
  await confirmed(request, who);
  await change(env, who, { during: ['entry'], log: ['trip.wipe'] }, [
    env.DB.prepare('DELETE FROM predictions WHERE group_id = ?1').bind(groupId),
  ]);
  return answer(env, who);
}

export async function wipeHistory(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'settings.write');
  await confirmed(request, who);
  await change(env, who, { log: ['history.wipe'] }, [
    env.DB.prepare('DELETE FROM past_games WHERE group_id = ?1').bind(groupId),
  ]);
  return answer(env, who);
}
