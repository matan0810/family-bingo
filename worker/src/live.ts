import { LIMITS } from '../../shared/limits';
import { reader } from './change';
import type { Env } from './env';
import { allowedOrigin, HttpError, json, refuse } from './http';
import { keyed } from './pepper';

/**
 * Live updates: a room for each group holds its devices' open connections. It is told only
 * that something changed, and says only that; each device then reads the group again as its
 * person may see it. So nothing hidden can ever pass here.
 *
 * A browser cannot send a header with a WebSocket, and a session never goes in an address. So
 * the device first asks for a ticket, good for a minute and for this alone, and hands it over
 * as the connection's protocol.
 */
export const PROTOCOL = 'family-bingo';
const TICKET_MS = 60_000;
/** What a room answers when no more devices fit in it. */
const ROOM_FULL = 503;

/** What is used of Cloudflare's Durable Objects and sockets, whose types are not installed. */
interface Socket {
  close(code: number, reason: string): void;
  send(text: string): void;
}
interface RoomContext {
  acceptWebSocket(socket: Socket, tags: string[]): void;
  getWebSockets(tag?: string): Socket[];
  setWebSocketAutoResponse(pair: unknown): void;
}
export interface Rooms {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> };
}
declare const WebSocketPair: new () => [Socket, Socket];
declare const WebSocketRequestResponsePair: new (ask: string, reply: string) => unknown;

const roomOf = (rooms: Rooms, groupId: string) => rooms.get(rooms.idFromName(groupId));

/** Tells a group's devices to read it again, and parts from those of a member who is out. */
export async function notify(env: Env, groupId: string, drop?: string): Promise<void> {
  if (!env.ROOMS) return;
  const query = drop ? `?${new URLSearchParams({ drop })}` : '';
  // The change is made already: a room that fails must not make it look refused.
  await roomOf(env.ROOMS, groupId)
    .fetch(new Request(`https://room/changed${query}`))
    .catch(() => console.error('room', 'not told'));
}

const sign = (env: Env, groupId: string, member: string, until: string) =>
  keyed(env, `live:${groupId}:${member}:${until}`);

/** POST /groups/:id/live: a ticket for the connection. */
export async function openLive(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await reader(request, env, groupId, 'group.read');
  const until = String(Date.now() + TICKET_MS);
  return json({ ticket: `${who.id}.${until}.${await sign(env, groupId, who.id, until)}` });
}

/** GET /groups/:id/live: the connection itself. */
export async function connectLive(request: Request, env: Env, groupId: string): Promise<Response> {
  if (request.headers.get('Upgrade') !== 'websocket')
    throw new HttpError(426, 'Not a live connection', { Upgrade: 'websocket' });
  // Browsers do not hold sockets to CORS, so the site's origin is checked here.
  if (allowedOrigin(request, env) === undefined) throw refuse('forbidden');
  const [protocol, ticket = ''] = (request.headers.get('Sec-WebSocket-Protocol') ?? '').split(', ');
  const [member = '', until = '', signature = ''] = ticket.split('.');
  if (
    protocol !== PROTOCOL ||
    !(Number(until) > Date.now()) ||
    signature !== (await sign(env, groupId, member, until))
  )
    throw refuse('forbidden');
  if (!env.ROOMS) throw refuse('service-full');
  const answer = await roomOf(env.ROOMS, groupId).fetch(
    new Request(`https://room/join?${new URLSearchParams({ member })}`, {
      headers: { Upgrade: 'websocket' },
    }),
  );
  if (answer.status === ROOM_FULL) throw refuse('service-full');
  return answer;
}

/** The Durable Object. It sleeps between messages (hibernation) and keeps nothing. */
export class Room {
  constructor(private readonly ctx: RoomContext) {
    // Devices ask now and then whether the line still stands, without waking the room.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  fetch(request: Request): Response {
    const { pathname, searchParams } = new URL(request.url);
    if (pathname === '/join') return this.join(searchParams.get('member') ?? '');
    const drop = searchParams.get('drop');
    if (drop) for (const socket of this.ctx.getWebSockets(drop)) socket.close(4001, 'out');
    for (const socket of this.ctx.getWebSockets())
      try {
        socket.send('changed');
      } catch {
        // Closing already.
      }
    return new Response(null, { status: 204 });
  }

  private join(member: string): Response {
    if (this.ctx.getWebSockets().length >= LIMITS.liveConnectionsPerGroup)
      return new Response(null, { status: ROOM_FULL });
    const [theirs, ours] = new WebSocketPair();
    this.ctx.acceptWebSocket(ours, [member]);
    // `webSocket` is Cloudflare's own addition to a response.
    const init = {
      status: 101,
      webSocket: theirs,
      headers: { 'Sec-WebSocket-Protocol': PROTOCOL },
    };
    return new Response(null, init);
  }

  /** The devices have nothing to say here: a change goes through the API. */
  webSocketMessage(socket: Socket) {
    socket.close(4000, 'not here');
  }
}
