/** The game on Firebase: a family code, and a name held by one device at a time. */
import type { Actions, Parts } from '../store/backend';
import { isFounder } from '../store/select';
import * as actions from './actions';
import { EntryScreen } from './EntryScreen';
import { GameTab } from './GameTab';
import { Leaving } from './Leaving';
import { start } from './start';

export const backend: Actions = { ...actions, start };
export const parts: Parts = {
  entryStage(s, screen) {
    if (s.failure !== null) return 'failed';
    if (screen === 'welcome' && s.member) return 'welcome';
    if (!s.uid) return 'load';
    if (!s.member) return 'code';
    if (!s.welcomed) return 'welcome';
    if (!s.live) return 'load';
    return s.me ? null : 'pick';
  },
  EntryScreen,
  Corner: () => null,
  Leaving,
  GameTab,
  gameTabName: (t) => t.tabs.game,
  maySeeGameTab: (s) => isFounder(s, s.me),
  mayFree: () => true,
};
