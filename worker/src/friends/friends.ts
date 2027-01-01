import { FRIEND_LIMITS } from '../../../shared/friends/limits';
import { readCard, readPerson } from '../../../shared/friends/requests';
import { newId } from '../../../shared/ids';
import type { Env } from '../env';
import { json, readBody, refuse } from '../http';
import { limited } from '../rate';
import { userOf } from '../session';
import { first, named, text } from '../sql';
import { everyoneOf, friendsView } from './people';

// Being friends: a card to be shown by, a request and its answer, and blocking. Every change is
// answered with how things stand after it.

const answer = async (env: Env, user: string) => json(await friendsView(env.DB, user));

async function writer(request: Request, env: Env): Promise<string> {
  const user = await userOf(request, env);
  await limited(env, 'WRITE_LIMITER', user);
  return user;
}

/** GET /friends */
export async function readFriends(request: Request, env: Env): Promise<Response> {
  return answer(env, await userOf(request, env));
}

/** POST /friends/card {name, emoji} */
export async function setCard(request: Request, env: Env): Promise<Response> {
  const user = await writer(request, env);
  const { name, emoji } = await readBody(request, readCard);
  await env.DB.prepare(
    `INSERT INTO friend_cards (user, nickname, emoji) VALUES (?1, ?2, ?3)
       ON CONFLICT (user) DO UPDATE SET nickname = ?2, emoji = ?3`,
  )
    .bind(user, name, emoji)
    .run();
  return answer(env, user);
}

/** Refuses one more friend than either of the two may have. */
async function roomFor(env: Env, ...pair: [string, string]) {
  const full = await first(
    env.DB.prepare(
      `SELECT 1 AS n FROM (SELECT ?1 AS user UNION SELECT ?2) u
        WHERE (SELECT COUNT(*) FROM friendships
                WHERE accepted_at IS NOT NULL AND (low = u.user OR high = u.user)) >= ?3`,
    ).bind(...pair, FRIEND_LIMITS.friends),
  );
  if (full) throw refuse('friends-full');
}

/** POST /friends/requests {person}: to someone I share a group with. If they asked me, it is a yes. */
export async function askFriend(request: Request, env: Env): Promise<Response> {
  const user = await writer(request, env);
  const { person } = await readBody(request, readPerson);
  const { card, met, sent } = await everyoneOf(env.DB, user);
  const to = met.find((one) => one.id === person);
  if (!to) throw refuse('not-found');
  if (!card) throw refuse('no-card');
  if (to.asked) return answer(env, user);
  if (sent >= FRIEND_LIMITS.requests) throw refuse('too-many');
  await roomFor(env, user, to.user);
  const [low, high] = user < to.user ? [user, to.user] : [to.user, user];
  // They may have asked me: a request I refused, or one that came at this very moment; or blocked me.
  await env.DB.prepare(
    `INSERT INTO friendships (id, low, high, asker, asked_at)
       SELECT ?1, ?2, ?3, ?4, ?5
        WHERE NOT EXISTS (SELECT 1 FROM blocks WHERE user IN (?2, ?3) AND blocked IN (?2, ?3))
       ON CONFLICT (low, high) DO UPDATE SET accepted_at = ?5, refused = 0
         WHERE accepted_at IS NULL AND asker <> ?4`,
  )
    .bind(newId(), low, high, user, Date.now())
    .run();
  return answer(env, user);
}

/** A request to me that waits for my answer: who sent it. */
async function askerOf(env: Env, user: string, id: string): Promise<string> {
  const row = await named(
    id,
    env.DB.prepare(
      `SELECT asker FROM friendships
        WHERE id = ?1 AND ?2 IN (low, high) AND asker <> ?2 AND accepted_at IS NULL AND refused = 0`,
    ).bind(id, user),
  );
  return text(row, 'asker');
}

/** POST /friends/requests/:id */
export async function acceptFriend(request: Request, env: Env, id: string): Promise<Response> {
  const user = await writer(request, env);
  const asker = await askerOf(env, user, id);
  const card = await first(
    env.DB.prepare('SELECT 1 AS n FROM friend_cards WHERE user = ?1').bind(user),
  );
  if (!card) throw refuse('no-card');
  await roomFor(env, user, asker);
  await env.DB.prepare('UPDATE friendships SET accepted_at = ?2, refused = 0 WHERE id = ?1')
    .bind(id, Date.now())
    .run();
  return answer(env, user);
}

/** DELETE /friends/requests/:id: no, and whoever asked is not told. */
export async function refuseFriend(request: Request, env: Env, id: string): Promise<Response> {
  const user = await writer(request, env);
  await askerOf(env, user, id);
  await env.DB.prepare('UPDATE friendships SET refused = 1 WHERE id = ?1 AND accepted_at IS NULL')
    .bind(id)
    .run();
  return answer(env, user);
}

/** DELETE /friends/:id: friends no more, for both. */
export async function removeFriend(request: Request, env: Env, id: string): Promise<Response> {
  const user = await writer(request, env);
  const mine = 'id = ?1 AND ?2 IN (low, high) AND accepted_at IS NOT NULL';
  await named(id, env.DB.prepare(`SELECT 1 AS n FROM friendships WHERE ${mine}`).bind(id, user));
  await env.DB.prepare(`DELETE FROM friendships WHERE ${mine}`).bind(id, user).run();
  return answer(env, user);
}

/** POST /friends/blocks {person}: anyone I am shown. What was between us goes. */
export async function block(request: Request, env: Env): Promise<Response> {
  const user = await writer(request, env);
  const { person } = await readBody(request, readPerson);
  const { asking, friends, met, blocked } = await everyoneOf(env.DB, user);
  const them = [...asking, ...friends, ...met].find((one) => one.id === person);
  if (!them) throw refuse('not-found');
  if (blocked.length >= FRIEND_LIMITS.blocks) throw refuse('too-many');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM friendships WHERE low IN (?1, ?2) AND high IN (?1, ?2)').bind(
      user,
      them.user,
    ),
    env.DB.prepare(
      `INSERT INTO blocks (id, user, blocked, nickname, created_at) VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT (user, blocked) DO NOTHING`,
    ).bind(newId(), user, them.user, them.name, Date.now()),
  ]);
  return answer(env, user);
}

/** DELETE /friends/blocks/:id. What was between us before does not come back. */
export async function unblock(request: Request, env: Env, id: string): Promise<Response> {
  const user = await writer(request, env);
  const mine = 'id = ?1 AND user = ?2';
  await named(id, env.DB.prepare(`SELECT 1 AS n FROM blocks WHERE ${mine}`).bind(id, user));
  await env.DB.prepare(`DELETE FROM blocks WHERE ${mine}`).bind(id, user).run();
  return answer(env, user);
}
