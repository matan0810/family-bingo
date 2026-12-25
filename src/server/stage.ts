import { isGame } from '../router/address';
import type { State } from '../store/store';
import { isOpen } from './group';

/** What stands before the game: a sign-in, the home screen, or the game on its way. */
export type EntryStage = 'signin' | 'signed' | 'join' | 'home' | 'load';

/** Null when the game is ready to show. */
export function entryStage(s: State, parts: readonly string[]): EntryStage | null {
  const [screen] = parts;
  if (screen === 'signed-in') return 'signed';
  if (screen === 'join') return 'join';
  if (!s.signedIn) return 'signin';
  if (!isGame(parts) || !isOpen()) return 'home';
  return s.live ? null : 'load';
}
