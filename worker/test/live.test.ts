import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LIMITS } from '../../shared/limits';
import { PROTOCOL, Room, type Rooms } from '../src/live';
import { call, env } from './client';
import {
  as,
  family,
  predict,
  read,
  refusal,
  through,
  view,
  type Family,
  type Person,
} from './family';

/** What a group's room was asked, in place of Cloudflare's own. */
let asked: string[] = [];
beforeEach(() => {
  asked = [];
  const rooms: Rooms = {
    idFromName: (name) => name,
    get: (id) => ({
      fetch: async (request) => {
        asked.push(`${String(id)} ${new URL(request.url).pathname}${new URL(request.url).search}`);
        return new Response(null, { status: 204 });
      },
    }),
  };
  env.ROOMS = rooms;
});
afterEach(() => {
  delete env.ROOMS;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ticketFor = async (f: Family, who: Person) =>
  (await read<{ ticket: string }>(await as(who, 'POST', `/groups/${f.id}/live`, {}))).ticket;
const connect = (groupId: string, ticket: string, origin = 'https://matan0810.github.io') =>
  call('GET', `/groups/${groupId}/live`, {
    origin,
    headers: { Upgrade: 'websocket', 'Sec-WebSocket-Protocol': `${PROTOCOL}, ${ticket}` },
  });

describe('live updates', () => {
  it('open with a ticket, for its own group and a minute', async () => {
    const f = await family(2);
    const other = await family(2);
    const ticket = await ticketFor(f, f.owner);
    asked = [];
    expect((await connect(f.id, ticket)).status).toBe(204);
    expect(asked).toEqual([`${f.id} /join?member=${f.owner.id}`]);
    expect(await refusal(await connect(other.id, ticket))).toEqual([403, 'forbidden']);
    expect((await connect(f.id, ticket.replace(f.owner.id, f.admin.id))).status).toBe(403);
    expect((await connect(f.id, ticket, 'https://evil.example')).status).toBe(403);
    expect((await call('GET', `/groups/${f.id}/live`)).status).toBe(426);
    vi.useFakeTimers({ now: Date.now() + 61_000 });
    expect((await connect(f.id, ticket)).status).toBe(403);
  });

  it('are refused, by a code, when the room is full', async () => {
    const f = await family(2);
    const ticket = await ticketFor(f, f.owner);
    env.ROOMS = {
      idFromName: String,
      get: () => ({ fetch: async () => new Response(null, { status: 503 }) }),
    };
    expect(await refusal(await connect(f.id, ticket))).toEqual([503, 'service-full']);
  });

  it('tell the group of each change, and nothing of what it was', async () => {
    const f = await family(3);
    asked = [];
    await predict(f, f.owner, [f.admin], 'quiet');
    expect(asked).toEqual([`${f.id} /changed`]);
    await read(await as(f.owner, 'POST', `/groups/${f.id}/members/${f.admin.id}/release`, {}));
    expect(asked[1]).toBe(`${f.id} /changed?drop=${f.admin.id}`);
  });

  it('tell of a rater’s stars once, when all are given', async () => {
    const f = await family(2);
    const ids = [await predict(f, f.owner, [], 'a'), await predict(f, f.owner, [], 'b')];
    await through(f, 'rate');
    asked = [];
    const rate = (id = '') =>
      as(f.admin, 'POST', `/groups/${f.id}/predictions/${id}/stars`, { stars: 2 });
    await read(await rate(ids[0]));
    expect(asked).toEqual([]);
    await read(await rate(ids[1]));
    expect(asked).toEqual([`${f.id} /changed`]);
  });

  it('tell the group of someone who deleted their account', async () => {
    const f = await family(3);
    const { version } = await view(f, f.owner);
    asked = [];
    expect((await as(f.admin, 'DELETE', '/me')).status).toBe(204);
    expect(asked).toEqual([`${f.id} /changed?drop=${f.admin.id}`]);
    expect((await view(f, f.owner)).version).toBeGreaterThan(version);
  });

  it('do not undo a change when the room fails', async () => {
    const f = await family(2);
    env.ROOMS = { idFromName: String, get: () => ({ fetch: () => Promise.reject(new Error()) }) };
    await predict(f, f.owner, [], 'kept');
  });
});

describe('the room', () => {
  const socket = (tag = '') => ({ tag, send: vi.fn(), close: vi.fn() });
  const roomWith = (sockets: ReturnType<typeof socket>[]) => {
    vi.stubGlobal('WebSocketRequestResponsePair', vi.fn());
    return new Room({
      acceptWebSocket: () => undefined,
      getWebSockets: (tag) => sockets.filter((s) => tag === undefined || s.tag === tag),
      setWebSocketAutoResponse: () => undefined,
    });
  };
  const ask = (room: Room, path: string) => room.fetch(new Request(`https://room${path}`));

  it('says only that something changed, and closes on who is out', () => {
    const [stays, out] = [socket('a'), socket('b')];
    ask(roomWith([stays, out]), '/changed?drop=b');
    expect(stays.send.mock.calls).toEqual([['changed']]);
    expect(stays.close).not.toHaveBeenCalled();
    expect(out.close).toHaveBeenCalled();
  });

  it(`holds ${LIMITS.liveConnectionsPerGroup} devices, and hears nothing from them`, () => {
    const full = Array.from({ length: LIMITS.liveConnectionsPerGroup }, () => socket());
    expect(ask(roomWith(full), '/join?member=a').status).toBe(503);
    const talks = socket();
    roomWith([talks]).webSocketMessage(talks);
    expect(talks.close).toHaveBeenCalled();
  });
});
