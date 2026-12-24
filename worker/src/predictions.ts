import { ID, newId } from '../../shared/ids';
import { LIMITS } from '../../shared/limits';
import { readPrediction, readStars, readText } from '../../shared/requests';
import { answer, change, memberOf, writer, type Who } from './change';
import type { Env } from './env';
import { json, readBody, refuse } from './http';
import { notify } from './live';
import { first, int, text } from './sql';
import { mayRate, predictionsIn, viewOf } from './view';

// Predictions: writing, wording and rating them. The game's rules are in DESIGN.md.

export async function addPrediction(
  request: Request,
  env: Env,
  groupId: string,
): Promise<Response> {
  const who = await writer(request, env, groupId, 'prediction.write');
  const { about, text: words } = await readBody(request, readPrediction);
  if (new Set(about).size < about.length || about.includes(who.id)) throw refuse('bad-request');
  const found = await first(
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM predictions WHERE author = ?2) AS mine,
              (SELECT COUNT(*) FROM members WHERE group_id = ?1 AND active = 1
                  AND id IN (SELECT value FROM json_each(?3))) AS known`,
    ).bind(groupId, who.id, JSON.stringify(about)),
  );
  if (!found || int(found, 'known') !== about.length) throw refuse('bad-request');
  if (int(found, 'mine') >= LIMITS.predictionsPerMember) throw refuse('too-many');
  const id = newId();
  await change(env, who, { during: ['entry'] }, [
    env.DB.prepare(
      'INSERT INTO predictions (id, group_id, author, text, created_at) VALUES (?1, ?2, ?3, ?4, ?5)',
    ).bind(id, groupId, who.id, words, Date.now()),
    env.DB.prepare(
      'INSERT INTO about (prediction, place, member) SELECT ?1, key, value FROM json_each(?2)',
    ).bind(id, JSON.stringify(about)),
  ]);
  return answer(env, who, 201);
}

/** A prediction in the game, or a 404 that tells nothing of one that is only hidden. */
async function prediction(env: Env, who: Who, id: string) {
  const found = ID.test(id) && (await predictionsIn(env.DB, who.group.id)).find((p) => p.id === id);
  if (!found) throw refuse('not-found');
  return found;
}
async function ofMine(env: Env, who: Who, id: string) {
  const found = await prediction(env, who, id);
  if (found.author !== who.id) throw refuse('not-found');
  return found;
}
async function rateable(env: Env, who: Who, id: string) {
  const found = await prediction(env, who, id);
  if (!mayRate(found, who.id)) throw refuse('not-found');
  return found;
}

export async function deletePrediction(
  request: Request,
  env: Env,
  groupId: string,
  id: string,
): Promise<Response> {
  const who = await writer(request, env, groupId, 'prediction.write');
  await ofMine(env, who, id);
  await change(env, who, { during: ['entry'] }, [
    env.DB.prepare('DELETE FROM predictions WHERE id = ?1').bind(id),
  ]);
  return answer(env, who);
}

/** The author words it until the rating ends; the cards are made of what it says then. */
export async function setText(
  request: Request,
  env: Env,
  groupId: string,
  id: string,
): Promise<Response> {
  const who = await writer(request, env, groupId, 'prediction.write');
  const { text: words } = await readBody(request, readText);
  await ofMine(env, who, id);
  await change(env, who, { during: ['entry', 'rate'] }, [
    env.DB.prepare('UPDATE predictions SET text = ?1 WHERE id = ?2').bind(words, id),
  ]);
  return answer(env, who);
}

export async function rate(
  request: Request,
  env: Env,
  groupId: string,
  id: string,
): Promise<Response> {
  const who = await writer(request, env, groupId, 'prediction.rate');
  const { stars } = await readBody(request, readStars);
  await rateable(env, who, id);
  await change(env, who, { during: ['rate'], quiet: true }, [
    env.DB.prepare(
      `INSERT INTO ratings (prediction, member, stars) VALUES (?1, ?2, ?3)
         ON CONFLICT (prediction, member) DO UPDATE SET stars = excluded.stars`,
    ).bind(id, who.id, stars),
  ]);
  const group = await viewOf(env.DB, await memberOf(env, who.user, groupId));
  // A rater gives hundreds of these, and each telling makes every device read the whole group:
  // the others hear once, when all are rated.
  const mine = group.rating?.progress.find((p) => p.member === who.id);
  if (mine?.done === mine?.total) await notify(env, groupId);
  return json(group);
}

/** A rater offers the author another wording; a second one takes the place of the first. */
export async function suggest(
  request: Request,
  env: Env,
  groupId: string,
  id: string,
): Promise<Response> {
  const who = await writer(request, env, groupId, 'prediction.rate');
  const { text: words } = await readBody(request, readText);
  await rateable(env, who, id);
  await change(env, who, { during: ['rate'] }, [
    env.DB.prepare(
      `INSERT INTO suggestions (id, prediction, member, text, created_at) VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT (prediction, member) DO UPDATE SET text = excluded.text`,
    ).bind(newId(), id, who.id, words, Date.now()),
  ]);
  return answer(env, who, 201);
}

/** A suggestion for one of my predictions. */
async function received(env: Env, who: Who, id: string) {
  const row = ID.test(id)
    ? await first(
        env.DB.prepare(
          `SELECT s.prediction, s.text FROM suggestions s JOIN predictions p ON p.id = s.prediction
            WHERE s.id = ?1 AND p.author = ?2`,
        ).bind(id, who.id),
      )
    : undefined;
  if (!row) throw refuse('not-found');
  return { prediction: text(row, 'prediction'), text: text(row, 'text') };
}

/** POST /groups/:id/suggestions/:id: its author takes the suggested wording. */
export async function acceptSuggestion(
  request: Request,
  env: Env,
  groupId: string,
  id: string,
): Promise<Response> {
  const who = await writer(request, env, groupId, 'prediction.write');
  const wording = await received(env, who, id);
  await change(env, who, { during: ['rate'] }, [
    env.DB.prepare('UPDATE predictions SET text = ?1 WHERE id = ?2').bind(
      wording.text,
      wording.prediction,
    ),
    env.DB.prepare('DELETE FROM suggestions WHERE id = ?1').bind(id),
  ]);
  return answer(env, who);
}

export async function declineSuggestion(
  request: Request,
  env: Env,
  groupId: string,
  id: string,
): Promise<Response> {
  const who = await writer(request, env, groupId, 'prediction.write');
  await received(env, who, id);
  await change(env, who, { during: ['rate'] }, [
    env.DB.prepare('DELETE FROM suggestions WHERE id = ?1').bind(id),
  ]);
  return answer(env, who);
}
