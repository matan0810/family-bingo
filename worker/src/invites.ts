import { STATUSES } from '../../shared/game/config';
import { ID, newSecret, SECRET } from '../../shared/ids';
import type { InviteView } from '../../shared/view';
import { change, reader, writer } from './change';
import type { Env } from './env';
import { json, refuse } from './http';
import { keyed } from './pepper';
import { address, limited } from './rate';
import { seal, unseal } from './seal';
import { first, int, known, maybe, rows, text } from './sql';

// A group's invite: a secret in a link. Kept as a hash, to check one presented, and sealed, to
// show it to the group's admins again.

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

/** The group an invite opens. Every try is counted, and a wrong one is told nothing of what is wrong. */
export async function invited(request: Request, env: Env, groupId: string) {
  await limited(env, 'INVITE_LIMITER', address(request));
  const secret = request.headers.get('X-Invite') ?? '';
  if (ID.test(groupId) && SECRET.test(secret)) {
    const hash = await hashOf(env, secret);
    const row = await first(
      env.DB.prepare(
        'SELECT name, status, version FROM groups WHERE id = ?1 AND invite_hash = ?2',
      ).bind(groupId, hash),
    );
    if (row)
      return {
        id: groupId,
        title: text(row, 'name'),
        status: known(row, 'status', STATUSES),
        version: int(row, 'version'),
      };
  }
  throw refuse('invite-wrong');
}

/** GET /groups/:id/invite: what an invited person sees before joining. */
export async function readInvite(request: Request, env: Env, groupId: string): Promise<Response> {
  const { title, status } = await invited(request, env, groupId);
  const found = await rows(
    env.DB.prepare(
      `SELECT name, emoji, user IS NULL AS free FROM members WHERE group_id = ?1 AND active = 1
        ORDER BY joined_at, id`,
    ).bind(groupId),
  );
  const invite: InviteView = {
    title,
    open: status === 'entry',
    names: found.map((row) => ({
      name: text(row, 'name'),
      free: int(row, 'free') === 1,
      ...(row.emoji !== null && { emoji: text(row, 'emoji') }),
    })),
  };
  return json(invite);
}

/**
 * GET /groups/:id/link: the secret of the link in use. A group from before links were kept, or one
 * whose link does not open, gets a new one here: there is always a link to send.
 */
export async function readLink(request: Request, env: Env, groupId: string): Promise<Response> {
  await reader(request, env, groupId, 'invite.read');
  const kept = async () => {
    const row = await first(
      env.DB.prepare('SELECT invite_sealed FROM groups WHERE id = ?1').bind(groupId),
    );
    const sealed = row ? maybe(row, 'invite_sealed', text) : null;
    return { sealed, invite: sealed && (await unseal(env, purpose(groupId), sealed)) };
  };
  const now = await kept();
  if (now.invite) return json({ invite: now.invite });
  const made = await newInvite(env, groupId);
  // Of two admins asking at once, the first one's stays, and both are told it.
  await env.DB.prepare(
    `UPDATE groups SET invite_hash = ?1, invite_sealed = ?2
      WHERE id = ?3 AND invite_sealed IS ?4`,
  )
    .bind(made.hash, made.sealed, groupId, now.sealed)
    .run();
  return json({ invite: (await kept()).invite });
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
