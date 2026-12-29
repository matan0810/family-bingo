import { AUDIT, type AuditEntry } from '../../shared/audit';
import { STATUSES, WINS } from '../../shared/game/config';
import { scoreRows, winnersOf } from '../../shared/game/logic';
import { marksOf } from '../../shared/game/marks';
import { STAMPS } from '../../shared/game/stamps';
import { newId } from '../../shared/ids';
import { LIMITS } from '../../shared/limits';
import {
  readConfirm,
  readCreateGroup,
  readStamp,
  readSymbols,
  readTitle,
} from '../../shared/requests';
import type { GroupSummary } from '../../shared/view';
import { answer, audit, change, memberOf, reader, writer, type Who } from './change';
import type { Env } from './env';
import { done, json, readBody, refuse } from './http';
import { newInvite } from './invites';
import { notify } from './live';
import { capped, limited } from './rate';
import { userOf } from './session';
import { first, int, known, maybe, rows, text, type Row, symbolsIn } from './sql';
import { cardsOf, pastGame, viewOf } from './view';

// A group as a whole: opening it, its title, its log, its export, its end.

/** POST /groups {title, name}: whoever opens a group owns it. */
export async function createGroup(request: Request, env: Env): Promise<Response> {
  const user = await userOf(request, env);
  await limited(env, 'WRITE_LIMITER', user);
  const { title, name, symbols = [] } = await readBody(request, readCreateGroup);
  const counts = await first(
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM groups) AS total,
              (SELECT COUNT(*) FROM members WHERE user = ?1 AND role = 'owner') AS mine`,
    ).bind(user),
  );
  if (counts && int(counts, 'total') >= LIMITS.groupsTotal) throw refuse('service-full');
  if (counts && int(counts, 'mine') >= LIMITS.groupsPerAccount) throw refuse('too-many');
  const [groupId, memberId, now] = [newId(), newId(), Date.now()];
  await capped(env, 'groups', LIMITS.groupsPerDay, now);
  const { invite, hash, sealed } = await newInvite(env, groupId);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO groups (id, name, invite_hash, invite_sealed, created_at, symbols)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)`,
    ).bind(groupId, title, hash, sealed, now, symbols.join(' ')),
    env.DB.prepare(
      `INSERT INTO members (id, group_id, user, name, role, joined_at)
         VALUES (?1, ?2, ?3, ?4, 'owner', ?5)`,
    ).bind(memberId, groupId, user, name, now),
    ...audit(env.DB, groupId, memberId, 'group.create'),
  ]);
  return json({ invite, group: await viewOf(env.DB, await memberOf(env, user, groupId)) }, 201);
}

/** GET /groups: the groups of the person signed in, the last joined first, and how each stands. */
export async function readGroups(request: Request, env: Env): Promise<Response> {
  const user = await userOf(request, env);
  const [found, dealt, past] = await Promise.all([
    rows(
      env.DB.prepare(
        `SELECT g.id, g.name AS title, g.status, g.size, g.win, g.started_at, g.symbols, mine.id AS me, m.id AS member,
                m.name, m.emoji,
                CASE WHEN m.id = mine.id
                  THEN (SELECT COUNT(*) FROM predictions p WHERE p.author = m.id) END AS wrote
           FROM members mine JOIN groups g ON g.id = mine.group_id
           JOIN members m ON m.group_id = g.id AND m.active = 1
          WHERE mine.user = ?1 ORDER BY mine.joined_at DESC, g.id, m.joined_at, m.id`,
      ).bind(user),
    ),
    rows(
      env.DB.prepare(
        `SELECT c.member, c.prediction, c.marked_at FROM members mine
           JOIN groups g ON g.id = mine.group_id AND g.status IN ('play', 'ended')
           JOIN members m ON m.group_id = g.id JOIN cards c ON c.member = m.id
          WHERE mine.user = ?1 ORDER BY c.member, c.place`,
      ).bind(user),
    ),
    rows(
      env.DB.prepare(
        `SELECT p.*, mine.id AS me FROM members mine JOIN past_games p ON p.group_id = mine.group_id
          WHERE mine.user = ?1 ORDER BY p.ended_at DESC, p.id`,
      ).bind(user),
    ),
  ]);
  const cards = cardsOf(dealt);
  const byGroup = new Map<string, Row[]>();
  for (const row of found) {
    const id = text(row, 'id');
    byGroup.set(id, [...(byGroup.get(id) ?? []), row]);
  }
  return json(
    [...byGroup].map(([id, people]) => ({
      ...summaryOf(id, people, cards),
      past: past.filter((row) => row.group_id === id).flatMap(myPart),
    })),
  );
}

/** What a finished game was for the person who asks; nothing if they did not play it. */
function myPart(row: Row) {
  const { title, at, results } = pastGame(row);
  const mine = results.find((r) => r.p === row.me);
  if (!mine) return [];
  const stamp = STAMPS.of(row.stamp, text(row, 'id'));
  return [{ title, symbols: symbolsIn(row), stamp, at, place: mine.place, n: mine.n }];
}

/** One of them, from a row for each of its people. */
function summaryOf(
  id: string,
  people: readonly Row[],
  cards: ReturnType<typeof cardsOf>,
): GroupSummary {
  const [group] = people;
  if (!group) throw new Error('A group with nobody in it');
  const names = new Map(people.map((row) => [text(row, 'member'), text(row, 'name')]));
  const mine = people.find((row) => row.member === row.me);
  const summary: GroupSummary = {
    id,
    title: text(group, 'title'),
    symbols: symbolsIn(group),
    status: known(group, 'status', STATUSES),
    members: people.map((row) => ({
      name: text(row, 'name'),
      ...(row.emoji !== null && { emoji: text(row, 'emoji') }),
    })),
    me: names.get(text(group, 'me')) ?? '',
    wrote: mine ? int(mine, 'wrote') : 0,
    ...(group.started_at !== null && { startedAt: int(group, 'started_at') }),
  };
  const players = [...names.keys()].filter((member) => cards.has(member));
  if (!players.length) return summary;
  const size = int(group, 'size');
  const marks = Object.fromEntries(
    players.map((member) => [member, marksOf(cards.get(member) ?? [], size)]),
  );
  return {
    ...summary,
    // A cell whose prediction was deleted is free.
    card: (cards.get(text(group, 'me')) ?? []).map(
      (cell) => cell.markedAt !== null || cell.prediction === null,
    ),
    first: winnersOf(scoreRows(players, marks, known(group, 'win', WINS))).map(
      ({ p }) => names.get(p) ?? '',
    ),
  };
}

export async function readGroup(request: Request, env: Env, groupId: string): Promise<Response> {
  return json(await viewOf(env.DB, await reader(request, env, groupId, 'group.read')));
}

export async function setTitle(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.title');
  const { title } = await readBody(request, readTitle);
  await change(env, who, { log: ['group.title'] }, [
    env.DB.prepare('UPDATE groups SET name = ?1 WHERE id = ?2').bind(title, groupId),
  ]);
  return answer(env, who);
}

/** POST /groups/:id/symbols {symbols}: in any phase; after the end, for the game that ended too. */
export async function setSymbols(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.title');
  const { symbols } = await readBody(request, readSymbols);
  await change(env, who, {}, onGameToo(env, groupId, 'symbols', symbols.join(' ')));
  return answer(env, who);
}

/** POST /groups/:id/stamp {shape, ink, font, border}: what the game leaves in its players' passports. */
export async function setStamp(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.title');
  const stamp = await readBody(request, readStamp);
  await change(env, who, {}, onGameToo(env, groupId, 'stamp', STAMPS.write(stamp)));
  return answer(env, who);
}

/** Sets a column of the group and, once its game has ended, of that game in the history. */
const onGameToo = (env: Env, groupId: string, column: 'symbols' | 'stamp', value: string) => [
  env.DB.prepare(`UPDATE groups SET ${column} = ?1 WHERE id = ?2`).bind(value, groupId),
  env.DB.prepare(
    `UPDATE past_games SET ${column} = ?1 WHERE id =
       (SELECT p.id FROM past_games p JOIN groups g ON g.id = p.group_id
         WHERE g.id = ?2 AND g.status = 'ended' ORDER BY p.ended_at DESC, p.id LIMIT 1)`,
  ).bind(value, groupId),
];

/** Refuses unless the group's title was typed: for what cannot be undone. */
export async function confirmed(request: Request, who: Who): Promise<void> {
  const { confirm } = await readBody(request, readConfirm);
  if (confirm.toLocaleLowerCase() !== who.group.title.toLocaleLowerCase())
    throw refuse('confirm-wrong');
}

export async function deleteGroup(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.delete');
  await confirmed(request, who);
  await env.DB.prepare('DELETE FROM groups WHERE id = ?1').bind(groupId).run();
  await notify(env, groupId);
  return done();
}

export async function readAudit(request: Request, env: Env, groupId: string): Promise<Response> {
  await reader(request, env, groupId, 'audit.read');
  const found = await rows(
    env.DB.prepare(
      'SELECT at, actor, action, subject FROM audit WHERE group_id = ?1 ORDER BY id DESC LIMIT 100',
    ).bind(groupId),
  );
  return json(
    found.map((row): AuditEntry => ({
      at: int(row, 'at'),
      actor: maybe(row, 'actor', text),
      action: known(row, 'action', AUDIT),
      subject: maybe(row, 'subject', text),
    })),
  );
}
