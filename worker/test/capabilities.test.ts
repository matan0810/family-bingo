import { describe, expect, it } from 'vitest';
import { can, CAPABILITIES, ROLES, type Action, type Role } from '../../shared/capabilities';
import { newId } from '../../shared/ids';
import { ROUTES } from '../src/app';
import { account, call } from './client';
import { as, family, refusal } from './family';

/**
 * Every address of a group, and the action it needs. The test walks every role over every one,
 * and fails for an address that is not here.
 */
const NEEDS: Record<string, Action> = {
  'GET /groups/:id': 'group.read',
  'DELETE /groups/:id': 'group.delete',
  'POST /groups/:id/title': 'settings.write',
  'POST /groups/:id/symbols': 'settings.write',
  'POST /groups/:id/offer': 'group.handover',
  'GET /groups/:id/audit': 'audit.read',
  'GET /groups/:id/export': 'group.export',
  'POST /groups/:id/live': 'group.read',
  'POST /groups/:id/invite': 'invite.rotate',
  'DELETE /groups/:id/members/me': 'group.read',
  'POST /groups/:id/names': 'settings.write',
  'DELETE /groups/:id/members/:id': 'settings.write',
  'POST /groups/:id/members/:id/role': 'admin.manage',
  'POST /groups/:id/members/:id/release': 'member.release',
  'POST /groups/:id/members/:id/card': 'settings.write',
  'POST /groups/:id/emoji': 'group.read',
  'POST /groups/:id/phase': 'game.run',
  'POST /groups/:id/ceremony': 'game.run',
  'POST /groups/:id/predictions': 'prediction.write',
  'DELETE /groups/:id/predictions': 'settings.write',
  'DELETE /groups/:id/predictions/:id': 'prediction.write',
  'POST /groups/:id/predictions/:id/text': 'prediction.write',
  'POST /groups/:id/predictions/:id/stars': 'prediction.rate',
  'POST /groups/:id/predictions/:id/suggestion': 'prediction.rate',
  'POST /groups/:id/predictions/:id/mark': 'card.mark',
  'POST /groups/:id/suggestions/:id': 'prediction.write',
  'DELETE /groups/:id/suggestions/:id': 'prediction.write',
  'DELETE /groups/:id/history': 'settings.write',
};
/** Opened by something else than a role: an invite, an offer or a ticket. Tested apart. */
const OTHERWISE = [
  'GET /groups',
  'POST /groups',
  'GET /groups/:id/invite',
  'POST /groups/:id/members',
  'POST /groups/:id/owner',
  'GET /groups/:id/live',
];

const addressOf = (route: string, groupId: string) => {
  const [method = '', path = ''] = route.split(' ');
  return [method, path.replace(':id', groupId).replace(':id', newId())] as const;
};

describe('the capability table', () => {
  it('names an action for every address of a group', () => {
    const all = ROUTES.map(([method, path]) => `${method} ${path}`);
    expect([...Object.keys(NEEDS), ...OTHERWISE].sort()).toEqual(
      all.filter((route) => route.includes('/groups')).sort(),
    );
    expect(new Set(Object.values(NEEDS))).toEqual(new Set(Object.keys(CAPABILITIES)));
  });

  it('lets a higher role do all that a lower one may', () => {
    for (const action of Object.keys(CAPABILITIES) as Action[]) {
      const allowed = ROLES.map((role) => can(role, action));
      expect(allowed, action).toEqual([...allowed].sort((a, b) => Number(b) - Number(a)));
      expect(can('owner', action)).toBe(true);
    }
  });

  it.each(Object.entries(NEEDS))('%s is for who may %s', async (route, action) => {
    const f = await family(3);
    const [method, path] = addressOf(route, f.id);
    const [player] = f.players;
    if (!player) throw new Error('no player');
    const people: Record<Role, { token: string }> = {
      member: player,
      admin: f.admin,
      owner: f.owner,
    };
    // An empty body: whoever may is told so by any answer but "forbidden".
    for (const role of ROLES) {
      const answer = await as(people[role], method, path, method === 'GET' ? undefined : {});
      if (can(role, action)) expect(answer.status, role).not.toBe(403);
      else expect(await refusal(answer), role).toEqual([403, 'forbidden']);
      if (answer.status < 300 && method === 'DELETE') break;
    }
  });

  it.each(Object.keys(NEEDS))('%s refuses a guest, and hides from a stranger', async (route) => {
    const f = await family(2);
    const [method, path] = addressOf(route, f.id);
    const body = method === 'GET' ? undefined : {};
    expect((await call(method, path, { body })).status).toBe(401);
    const stranger = await as(await account('stranger'), method, path, body);
    expect(await refusal(stranger)).toEqual([404, 'not-found']);
  });
});
