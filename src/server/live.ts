/**
 * An open line to the group's room on the server, which only says that something changed
 * (worker/src/live.ts). Each time it opens, and each time it speaks, the group is read again. While
 * there is no line, it is read again every so often instead.
 */
import { isRecord } from '../../shared/check';
import { call } from './api';

const PROTOCOL = 'family-bingo';
const RETRY_MS = [2_000, 5_000, 15_000, 30_000] as const;
const PING_MS = 30_000;
const PONG_MS = 10_000;

interface Line {
  group: string;
  refresh: () => Promise<boolean>;
  socket: WebSocket | null;
  /** How many times in a row it did not open. */
  failed: number;
  timer: ReturnType<typeof setTimeout> | undefined;
}
let line: Line | null = null;

/** Follows a group from now on, in place of the last one. */
export function follow(group: string, refresh: () => Promise<boolean>) {
  stopFollowing();
  line = { group, refresh, socket: null, failed: 0, timer: undefined };
  void connect(line);
}

export function stopFollowing() {
  const last = line;
  line = null;
  clearTimeout(last?.timer);
  last?.socket?.close();
}

async function connect(mine: Line) {
  clearTimeout(mine.timer);
  const reached = await mine.refresh();
  const answer = reached ? await call('POST', `/groups/${mine.group}/live`, { body: {} }) : null;
  if (mine !== line || mine.socket) return;
  const ticket = answer?.ok && isRecord(answer.body) ? answer.body.ticket : undefined;
  if (typeof ticket !== 'string') return retry(mine);
  const address = `${__API_ORIGIN__.replace(/^http/, 'ws')}/groups/${mine.group}/live`;
  const socket = new WebSocket(address, [PROTOCOL, ticket]);
  mine.socket = socket;
  socket.onopen = () => {
    mine.failed = 0;
    ping(mine, socket);
    // What changed between the reading and the opening.
    void mine.refresh();
  };
  socket.onmessage = ({ data }) => {
    ping(mine, socket);
    if (data === 'changed') void mine.refresh();
  };
  socket.onclose = () => {
    if (mine.socket !== socket) return;
    mine.socket = null;
    retry(mine);
  };
}

/** Asks now and then whether the line still stands: a phone's may die without a word. */
function ping(mine: Line, socket: WebSocket) {
  if (mine !== line || mine.socket !== socket) return;
  clearTimeout(mine.timer);
  mine.timer = setTimeout(() => {
    socket.send('ping');
    mine.timer = setTimeout(() => {
      if (mine.socket !== socket) return;
      // A dead line takes long to close: it is given up at once.
      mine.socket = null;
      socket.close();
      void connect(mine);
    }, PONG_MS);
  }, PING_MS);
}

function retry(mine: Line) {
  if (mine !== line) return;
  clearTimeout(mine.timer);
  const wait = RETRY_MS[Math.min(mine.failed++, RETRY_MS.length - 1)];
  // Not while nobody looks: coming back connects at once.
  mine.timer = setTimeout(() => {
    if (!document.hidden) void connect(mine);
  }, wait);
}

/** Back in sight, or in reception. */
function wake() {
  if (!line || document.hidden) return;
  if (line.socket) void line.refresh();
  else void connect(line);
}
export function wakeUp() {
  window.addEventListener('online', wake);
  document.addEventListener('visibilitychange', wake);
}
