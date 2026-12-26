import { ID, newSecret, SECRET } from '../../shared/ids';
import { LIMITS } from '../../shared/limits';
import type { InviteView } from '../../shared/view';
import { change, reader, writer } from './change';
import type { Env } from './env';
import { json, refuse } from './http';
import { keyed } from './pepper';
import { address, hit } from './rate';
import { seal, unseal } from './seal';
import { first, int, maybe, rows, text } from './sql';

// A group's invite: a secret in a link. Kept as a hash, to check one presented, and sealed, to
// show it to the group's admins again.

const HOUR = 60 * 60;
const purpose = (groupId: string) => `invite:${groupId}`;
const hashOf = (env: Env, secret: string) => keyed(env, `invite:${secret}`);

/** A new secret, and the two forms it is stored in. */
export async function newInvite(env: Env, groupId: string) {
  const invite = newSecret();
  return {
    invite,
    hash: await hashOf(env, invite),
    sealed: await seal(env, purpose(groupId), invite),
  };
}

/** The group an invite opens. A wrong one is counted, and says nothing of what is wrong. */
export async function invited(request: Request, env: Env, groupId: string) {
  const secret = request.headers.get('X-Invite') ?? '';
  if (ID.test(groupId) && SECRET.test(secret)) {
    const hash = await hashOf(env, secret);
    const row = await first(
      env.DB.prepare('SELECT name, status FROM groups WHERE id = ?1 AND invite_hash = ?2').bind(
        groupId,
        hash,
      ),
    );
    if (row) return { title: text(row, 'name'), entry: row.status === 'entry', secret, hash };
  }
  await hit(env, 'invite', address(request), LIMITS.wrongInvitesPerHour, HOUR);
  throw refuse('invite-wrong');
}

/** GET /groups/:id/invite: what an invited person sees before joining. */
export async function readInvite(request: Request, env: Env, groupId: string): Promise<Response> {
  const { title, entry } = await invited(request, env, groupId);
  const found = await rows(
    env.DB.prepare(
      `SELECT name, emoji, user IS NULL AS free FROM members WHERE group_id = ?1 AND active = 1
        ORDER BY joined_at, id`,
    ).bind(groupId),
  );
  const invite: InviteView = {
    title,
    open: entry,
    names: found.map((row) => ({
      name: text(row, 'name'),
      free: int(row, 'free') === 1,
      ...(row.emoji !== null && { emoji: text(row, 'emoji') }),
    })),
  };
  return json(invite);
}

/** GET /groups/:id/link: the secret of the link in use, or null for one from before it was kept. */
export async function readLink(request: Request, env: Env, groupId: string): Promise<Response> {
  await reader(request, env, groupId, 'invite.read');
  const row = await first(
    env.DB.prepare('SELECT invite_sealed FROM groups WHERE id = ?1').bind(groupId),
  );
  const sealed = row ? maybe(row, 'invite_sealed', text) : null;
  return json({ invite: (sealed && (await unseal(env, purpose(groupId), sealed))) || null });
}

/**
 * POST /groups/:id/link, with the secret in `X-Invite`: a device hands over the link it made
 * before the server kept it, so the link that was already sent goes on working.
 */
export async function keepLink(request: Request, env: Env, groupId: string): Promise<Response> {
  await writer(request, env, groupId, 'invite.read');
  const { secret, hash } = await invited(request, env, groupId);
  // By its hash: a link renewed meanwhile is not replaced by the old one.
  await env.DB.prepare('UPDATE groups SET invite_sealed = ?1 WHERE id = ?2 AND invite_hash = ?3')
    .bind(await seal(env, purpose(groupId), secret), groupId, hash)
    .run();
  return json({ invite: secret });
}

/** POST /groups/:id/invite: a new link; the old one opens nothing any more. */
export async function rotateInvite(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId, 'invite.rotate');
  const { invite, hash, sealed } = await newInvite(env, groupId);
  await change(env, who, { log: ['invite.rotate'] }, [
    env.DB.prepare('UPDATE groups SET invite_hash = ?1, invite_sealed = ?2 WHERE id = ?3').bind(
      hash,
      sealed,
      groupId,
    ),
  ]);
  return json({ invite });
}
