import { describe, expect, it } from 'vitest';
import { activeItems, cardOf, marksOf, poolFor, progressOf, ranking } from '../../src/store/select';
import { START, type State } from '../../src/store/store';
import { readGroup, readGroups, readInviteView, readLog } from '../../src/server/read';
import { stateOf } from '../../src/server/state';
import type { GroupSummary, GroupView } from '../../shared/view';
import { call, env } from './client';
import {
  as,
  DEAL,
  family,
  predictions,
  read,
  through,
  view,
  type Family,
  type Person,
} from './family';

// What the site makes of the Worker's own answers.

const FORMER = 'former';
const seen = async (f: Family, who: Person): Promise<{ group: GroupView; s: State }> => {
  const group = readGroup(await view(f, who));
  if (!group) throw new Error('not read');
  return { group, s: { ...START, ...stateOf(group, FORMER) } };
};
const player = (f: Family): Person => {
  const [one] = f.players;
  if (!one) throw new Error('no player');
  return one;
};
const CELLS = DEAL.size ** 2;

describe("the Worker's answers", () => {
  it('are read whole, and as they are', async () => {
    const f = await family();
    await predictions(f);
    for (const phase of ['rate', 'play', 'ended']) {
      await through(f, phase);
      for (const who of f.everyone) {
        const answer = await view(f, who);
        expect(readGroup(answer)).toEqual(answer);
      }
    }
    const told = async (path: string) => (await as(f.owner, 'GET', path)).json();
    expect(readGroups(await told('/groups'))).toEqual(await told('/groups'));
    expect(readLog(await told(`/groups/${f.id}/audit`))).toEqual(
      await told(`/groups/${f.id}/audit`),
    );
    const invite = await call('GET', `/groups/${f.id}/invite`, {
      headers: { 'X-Invite': f.invite },
    });
    const body: unknown = await invite.json();
    expect(readInviteView(body)).toEqual(body);
  });

  it('may hold more than the site knows, but nothing that makes no sense', async () => {
    const f = await family(2);
    const answer = await view(f, f.owner);
    expect(readGroup({ ...answer, later: 1 })).toEqual(answer);
    expect(readGroup({ ...answer, status: 'later' })).toBeUndefined();
    expect(readGroup(null)).toBeUndefined();
    const entry = { at: 1, actor: null, subject: null };
    expect(readLog([{ ...entry, action: 'later' }])).toEqual([]);
  });
});

describe('the state made of a group', () => {
  it('says who is who by their names', async () => {
    const f = await family();
    const { s } = await seen(f, f.admin);
    expect(s.me).toBe(f.admin.name);
    expect(s.config.players).toEqual(f.everyone.map((p) => p.name));
    expect([s.config.owners, s.config.admins]).toEqual([[f.owner.name], [f.admin.name]]);
    expect(Object.keys(s.claims)).toEqual(s.config.players);
  });

  it('while writing, counts the predictions it does not show', async () => {
    const f = await family();
    await predictions(f);
    const { s } = await seen(f, player(f));
    const mine = s.items.filter((i) => i.author === s.me);
    expect(mine).toHaveLength(4);
    expect(mine.every((i) => i.text)).toBe(true);
    expect(activeItems(s)).toHaveLength(4 * f.everyone.length);
    const others = s.items.filter((i) => i.author !== s.me);
    expect(others.every((i) => i.text === undefined)).toBe(true);
    // The same as whoever sees everything would count.
    for (const p of f.everyone) {
      const all = (await seen(f, p)).s;
      for (const { name } of f.everyone)
        expect(poolFor(s, name)).toHaveLength(poolFor(all, name).length);
    }
  });

  it('while rating, says how far each rater has come', async () => {
    const f = await family();
    await predictions(f);
    await through(f, 'rate');
    const before = (await seen(f, f.owner)).s;
    const [first] = poolFor(before, f.owner.name).filter((i) => i.author !== f.owner.name);
    await as(f.owner, 'POST', `/groups/${f.id}/predictions/${first?.id}/stars`, { stars: 3 });
    for (const who of f.everyone) {
      const { s } = await seen(f, who);
      const { done, total } = progressOf(s, f.owner.name);
      expect(done).toBe(1);
      expect(total).toBe(progressOf(before, f.owner.name).total);
    }
  });

  it('while playing, gives everyone a card of the right size and count', async () => {
    const f = await family();
    await predictions(f);
    await through(f, 'rate', 'play');
    const me = player(f);
    const id = cardOf((await seen(f, me)).s, me.name)[0] ?? '';
    await as(me, 'POST', `/groups/${f.id}/predictions/${id}/mark`, { on: true });
    for (const who of f.everyone) {
      const { s } = await seen(f, who);
      for (const p of s.config.players) expect(new Set(cardOf(s, p)).size, p).toBe(CELLS);
      expect(ranking(s).map((r) => [r.p, r.n])[0]).toEqual([me.name, 1]);
      // Of another's mark, only one that is on my card too is told.
      const told = marksOf(s, me.name).has(id);
      expect(told).toBe(who === me || cardOf(s, who.name).includes(id));
    }
  });

  it('shows a cell whose prediction was deleted as free', async () => {
    const f = await family();
    await predictions(f);
    await through(f, 'rate', 'play');
    const me = player(f);
    env.DB.raw
      .prepare('UPDATE cards SET prediction = NULL WHERE member = ? AND place = 0')
      .run(me.id);
    for (const who of f.everyone) {
      const { s } = await seen(f, who);
      expect(cardOf(s, me.name)).toHaveLength(CELLS);
      expect(ranking(s).find((r) => r.p === me.name)?.n).toBe(1);
    }
  });

  it('places everyone alike on the screen, in the history and in the list of games', async () => {
    const f = await family();
    await predictions(f);
    await through(f, 'rate', 'play');
    const me = player(f);
    // Two free cells and no mark are more than the owner's one mark.
    env.DB.raw
      .prepare('UPDATE cards SET prediction = NULL WHERE member = ? AND place < 2')
      .run(me.id);
    const { s: owners } = await seen(f, f.owner);
    const id = cardOf(owners, f.owner.name)[0] ?? '';
    await as(f.owner, 'POST', `/groups/${f.id}/predictions/${id}/mark`, { on: true });
    await through(f, 'ended');

    const { s } = await seen(f, f.owner);
    const places = (rows: { p: string; place: number; n: number }[]) =>
      rows.map(({ p, place, n }) => ({ p, place, n }));
    expect(places(ranking(s))[0]).toEqual({ p: me.name, place: 1, n: 2 });
    expect(places(s.pastGames[0]?.results ?? [])).toEqual(places(ranking(s)));
    const [mine] = await read<GroupSummary[]>(await as(f.owner, 'GET', '/groups'));
    expect(mine?.first).toEqual([me.name]);
  });

  it('at the end shows every card, mark and rating', async () => {
    const f = await family();
    await predictions(f);
    await through(f, 'rate', 'play', 'ended');
    const { s } = await seen(f, player(f));
    const known = new Set(s.items.map((i) => i.id));
    for (const p of s.config.players) expect(cardOf(s, p).every((id) => known.has(id))).toBe(true);
    expect(s.pastGames[0]?.results.map((r) => r.p).sort()).toEqual([...s.config.players].sort());
  });

  it('names someone whose account is gone', async () => {
    const f = await family(3);
    await predictions(f);
    await through(f, 'rate', 'play', 'ended');
    expect((await as(player(f), 'DELETE', '/me')).status).toBe(204);
    const { s } = await seen(f, f.owner);
    expect(s.pastGames[0]?.results.map((r) => r.p)).toContain(FORMER);
  });
});
