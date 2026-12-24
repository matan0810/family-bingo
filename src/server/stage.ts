import type { State } from '../store/store';
import { isOpen } from './group';

/** What stands before the game: a sign-in, a group to choose, or the game on its way. */
export type EntryStage = 'signin' | 'signed' | 'join' | 'groups' | 'load' | 'welcome';

/** Null when the game is ready to show. */
export function entryStage(s: State, screen: string | undefined): EntryStage | null {
  if (screen === 'signed-in') return 'signed';
  if (screen === 'join') return 'join';
  if (!s.signedIn) return 'signin';
  if (screen === 'groups' || !isOpen()) return 'groups';
  if (!s.live) return 'load';
  return screen === 'welcome' ? 'welcome' : null;
}
