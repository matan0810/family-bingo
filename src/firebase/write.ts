/** Every write goes through safe(); one that changes several documents is one batch. */
import type { Config, Game } from '../../shared/game/types';
import { isRecord } from '../game/parse';
import { strings } from '../i18n/current';
import { toast } from '../ui/toast';
import {
  addDoc,
  all,
  db,
  deleteDoc,
  ref,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Collection,
  type WriteBatch,
} from './firebase';
import { getState } from '../store/store';

export const codeOf = (e: unknown) =>
  isRecord(e) && typeof e.code === 'string' ? e.code : e instanceof Error ? e.message : '?';

/** Whether the write went through. A failure is told in a toast, never thrown. */
export async function safe(write: Promise<unknown>, denied = strings().denied): Promise<boolean> {
  try {
    await write;
    return true;
  } catch (e) {
    console.warn('write', e);
    toast(codeOf(e) === 'permission-denied' ? denied : strings().failed);
    return false;
  }
}

/** Several changes that happen together or not at all. */
export function inBatch(fill: (b: WriteBatch) => void, denied?: string) {
  const b = writeBatch(db);
  fill(b);
  return safe(b.commit(), denied);
}

export const set = (name: Collection, id: string, data: Record<string, unknown>) =>
  safe(setDoc(ref(name, id), data));
export const add = (name: Collection, data: Record<string, unknown>) =>
  safe(addDoc(all(name), data));
export const remove = (name: Collection, id: string) => safe(deleteDoc(ref(name, id)));
/** For tidying up, when a failure is nothing to tell anyone. */
export const removeQuietly = (name: Collection, id: string) =>
  deleteDoc(ref(name, id)).catch(() => undefined);

export const writeGame = (game: Game | (Omit<Game, 'at'> & { at: unknown })) =>
  set('game', 'state', { ...game });
export const saveConfig = (change: Partial<Config>) =>
  set('config', 'settings', { ...getState().config, ...change });

export const EMPTY_MARKS = {
  marked: [],
  bingo: false,
  blackout: false,
  bingoAt: null,
  blackoutAt: null,
};
/** Empties everyone's marks, and the journal with them. */
export function clearMarks(b: WriteBatch) {
  const { config, events } = getState();
  for (const p of config.players) b.set(ref('marks', p), EMPTY_MARKS);
  for (const id of Object.keys(events)) b.delete(ref('events', id));
}
export { serverTimestamp };
