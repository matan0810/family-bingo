import { AUDIT, type AuditEntry } from '../../shared/audit';
import { STATUSES, WINS } from '../../shared/game/config';
import { scoreRows, winnersOf } from '../../shared/game/logic';
import { marksOf } from '../../shared/game/marks';
import { newId, newSecret } from '../../shared/ids';
import { LIMITS } from '../../shared/limits';
import {
  readConfirm,
  readCreateGroup,
  readOffer,
  readSymbols,
  readTitle,
} from '../../shared/requests';
import type { GroupSummary } from '../../shared/view';
import { answer, audit, change, memberOf, reader, writer, type Who } from './change';
import type { Env } from './env';
import { done, json, readBody, refuse } from './http';
import { notify } from './live';
import { keyed } from './pepper';
import { address, hit } from './rate';
import { userOf } from './session';
import { first, int, known, maybe, rows, text, type Row, symbolsIn } from './sql';
import { cardsOf, pastGame, viewOf } from './view';

// A group as a whole: opening it, its title, handing it over, its log, its export, its end.

const DAY = 24 * 60 * 60;

/** The invite's secret, and the form it is stored in. */
export async function newInvite(env: Env) {
  const invite = newSecret();
  return { invite, hash: await keyed(env, `invite:${invite}`) };
}

/** POST /groups {title, name}: whoever opens a group owns it. Answers with the invite, once. */
export async function createGroup(request: Request, env: Env): Promise<Response> {
  const user = await userOf(request, env);
  await hit(env, 'create', address(request), LIMITS.groupsPerAddressPerDay, DAY);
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
  const { invite, hash } = await newInvite(env);
  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO groups (id, name, invite_hash, created_at, symbols) VALUES (?1, ?2, ?3, ?4, ?5)',
    ).bind(groupId, title, hash, now, symbols.join(' ')),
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
  return mine ? [{ title, symbols: symbolsIn(row), at, place: mine.place, n: mine.n }] : [];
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
  const who = await writer(request, env, groupId, 'settings.write');
  const { title } = await readBody(request, readTitle);
  await change(env, who, { log: ['group.title'] }, [
    env.DB.prepare('UPDATE groups SET name = ?1 WHERE id = ?2').bind(title, groupId),
  ]);
  return answer(env, who);
}

/** POST /groups/:id/symbols {symbols}: in any phase; after the end, for the game that ended too. */
export async function setSymbols(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'settings.write');
  const symbols = (await readBody(request, readSymbols)).symbols.join(' ');
  await change(env, who, {}, [
    env.DB.prepare('UPDATE groups SET symbols = ?1 WHERE id = ?2').bind(symbols, groupId),
    env.DB.prepare(
      `UPDATE past_games SET symbols = ?1 WHERE id =
         (SELECT p.id FROM past_games p JOIN groups g ON g.id = p.group_id
           WHERE g.id = ?2 AND g.status = 'ended' ORDER BY p.ended_at DESC, p.id LIMIT 1)`,
    ).bind(symbols, groupId),
  ]);
  return answer(env, who);
}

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

/** POST /groups/:id/offer {to}: the first of two steps; null takes the offer back. */
export async function offerGroup(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.handover');
  const { to } = await readBody(request, readOffer);
  if (to !== null) {
    const member = await first(
      env.DB.prepare(
        `SELECT id FROM members WHERE id = ?1 AND group_id = ?2 AND user IS NOT NULL
            AND role <> 'owner'`,
      ).bind(to, groupId),
    );
    if (!member) throw refuse('not-found');
  }
  await change(env, who, to === null ? {} : { log: ['group.offer', to] }, [
    env.DB.prepare('UPDATE groups SET offered_to = ?1 WHERE id = ?2').bind(to, groupId),
  ]);
  return answer(env, who);
}

/** POST /groups/:id/owner: the second step, by whom it was offered to. */
export async function acceptGroup(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.read');
  if (who.group.offeredTo !== who.id) throw refuse('forbidden');
  // Each step holds only while the offer does; there is one owner at every moment.
  const offered = 'EXISTS (SELECT 1 FROM groups WHERE id = ?1 AND offered_to = ?2)';
  await change(env, who, { log: ['group.handover', who.id] }, [
    env.DB.prepare(
      `UPDATE members SET role = 'admin' WHERE group_id = ?1 AND role = 'owner' AND ${offered}`,
    ).bind(groupId, who.id),
    env.DB.prepare(`UPDATE members SET role = 'owner' WHERE id = ?2 AND ${offered}`).bind(
      groupId,
      who.id,
    ),
    env.DB.prepare('UPDATE groups SET offered_to = NULL WHERE id = ?1 AND offered_to = ?2').bind(
      groupId,
      who.id,
    ),
  ]);
  return answer(env, who);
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

/**
 * GET /groups/:id/export: the group as its owner sees it, with its log. The owner plays too, so
 * a prediction hidden from them stays hidden here: a whole copy is one taken after a game ends.
 */
export async function exportGroup(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'group.export');
  await change(env, who, { log: ['group.export'] }, []);
  return json({
    app: 'family-bingo',
    version: 2,
    at: Date.now(),
    group: await viewOf(env.DB, who),
  });
}
