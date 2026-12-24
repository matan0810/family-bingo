/** The group on screen: read, followed and changed, each answer being the whole of it as I see it. */
import type { GroupView } from '../../shared/view';
import { readSaved, readStored, writeSaved, writeStored } from '../hooks/storage';
import { createValue } from '../hooks/value';
import { strings } from '../i18n/current';
import { replace } from '../router/route';
import { SAVED } from '../saved';
import { announceGame, announceMarks } from '../store/announce';
import { getState, START, update } from '../store/store';
import { toast } from '../ui/toast';
import { call, type Answer } from './api';
import { follow, stopFollowing } from './live';
import { readGroup } from './read';
import { stateOf } from './state';

/** As the server told it last; the screens read what state.ts makes of it. */
const view = createValue<GroupView | null>(null);
export const { get: getView, useValue: useView } = view;

/** The group chosen here, whether or not it has come yet. */
let chosen: string | null = null;
/** Changes of mine on their way. What comes meanwhile waits, so nothing on screen jumps back. */
let pending = 0;
let waiting: GroupView | null = null;
/** One at a time, in order, so the last answer is the newest. */
let queue: Promise<unknown> = Promise.resolve();
let sent = 0;

export const idOf = (name: string) => view.get()?.members.find((m) => m.name === name)?.id ?? '';
export const isOpen = () => chosen !== null;

type Why = (Answer & { ok: false })['why'];
/** The words for a refusal. */
export const refusalText = (why: Why) => strings().group.refused[why];

function show(next: GroupView) {
  const last = view.get();
  const before = getState();
  view.set(next);
  writeStored(SAVED.view, next);
  update({ ...stateOf(next, strings().group.former), texts: {}, offline: false });
  if (last?.id !== next.id) return;
  announceGame(before.game, getState().game);
  announceMarks(before.marks, getState().marks);
}

/** What came of the group, unless something newer has. */
function take(body: unknown) {
  const next = readGroup(body);
  if (!next || next.id !== chosen) return;
  const newest = waiting ?? view.get();
  if (newest?.id === next.id && newest.version > next.version) return;
  if (pending) waiting = next;
  else {
    waiting = null;
    show(next);
  }
}

/** Reads the group again. False when the server could not be reached. */
export async function refresh(): Promise<boolean> {
  const id = chosen;
  if (id === null) return true;
  const before = sent;
  const answer = await call('GET', `/groups/${id}`);
  if (id !== chosen) return true;
  if (answer.ok) {
    // Something was sent meanwhile: its own answer is the newer.
    if (before === sent) take(answer.body);
    update({ offline: false });
  } else if (answer.why === 'not-found') {
    leaveGroup();
    goHome();
    toast(strings().group.outOf);
  } else if (answer.why === 'none') {
    update({ offline: true });
    return false;
  }
  return true;
}

/** A change to the group. A refusal is told, and what is on screen is read again. */
export async function send(
  method: 'POST' | 'DELETE',
  path: string,
  body: unknown = {},
  words: Partial<Record<Why, string>> = {},
): Promise<boolean> {
  const id = chosen;
  if (id === null) return false;
  pending++;
  sent++;
  const asked = queue.then(() => call(method, `/groups/${id}${path}`, { body }));
  queue = asked;
  const answer = await asked;
  pending--;
  if (id !== chosen) return answer.ok;
  if (answer.ok && answer.body !== null) take(answer.body);
  if (!pending && waiting) {
    const next = waiting;
    waiting = null;
    show(next);
  }
  if (answer.ok) return true;
  if (answer.why === 'none') update({ offline: true });
  toast(words[answer.why] ?? refusalText(answer.why));
  // Drawn at once, before the answer: back to what is true.
  const last = view.get();
  if (last && !pending) show(last);
  if (answer.why !== 'out') void refresh();
  return false;
}

/** Shows a group: how it last looked here, until it comes. `now` when it has come already. */
export function openGroup(id: string, now?: unknown) {
  leaveGroup();
  chosen = id;
  writeSaved(SAVED.group, id);
  const saved = readStored<GroupView | null>(readSaved(SAVED.view), null, readGroup);
  if (now !== undefined) take(now);
  else if (saved?.id === id) show(saved);
  follow(id, refresh);
}

const NOBODY = { title: '', players: [], founders: [], admins: [] };
/** Stops showing the group on screen. */
export function leaveGroup() {
  stopFollowing();
  chosen = null;
  waiting = null;
  view.set(null);
  writeSaved(SAVED.group, null);
  const { member, offline } = getState();
  update({ ...START, config: NOBODY, member, offline });
}

/** To the first screen, whatever is open. */
export const goHome = () => void replace('');
