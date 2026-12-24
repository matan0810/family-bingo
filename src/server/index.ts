/** The game on the owner's server: Google sign-in, groups, and each player told only their own. */
import '../styles/groups.css';
import { readSaved } from '../hooks/storage';
import { SAVED } from '../saved';
import type { Actions, Parts } from '../store/backend';
import { dropOldNudges } from '../store/marks';
import { isAdmin, isFounder } from '../store/select';
import { getState, subscribe, update } from '../store/store';
import { ID } from '../../shared/ids';
import { forgetAccount } from './account';
import { AccountButton } from './AccountButton';
import * as actions from './actions';
import { EntryScreen } from './EntryScreen';
import { isOpen, openGroup } from './group';
import { GroupTab } from './GroupTab';
import { Leaving } from './Leaving';
import { wakeUp } from './live';
import { followAccount } from './session';

function start() {
  subscribe(() => {
    if (getState().live) dropOldNudges();
  });
  wakeUp();
  let last: string | null | undefined;
  followAccount((account) => {
    const token = account?.token ?? null;
    if (token === last) return;
    last = token;
    const group = readSaved(SAVED.group) ?? '';
    if (token === null) forgetAccount();
    update({ member: token !== null, welcomed: true });
    if (token !== null && ID.test(group)) openGroup(group);
  });
}

export const backend: Actions = { ...actions, start };
export const parts: Parts = {
  entryStage(s, screen) {
    if (screen === 'signed-in') return 'signed';
    if (screen === 'join') return 'join';
    if (!s.member) return 'signin';
    if (screen === 'groups' || !isOpen()) return 'groups';
    if (!s.live) return 'load';
    return screen === 'welcome' ? 'welcome' : null;
  },
  EntryScreen,
  Corner: AccountButton,
  Leaving,
  GameTab: GroupTab,
  gameTabName: (t) => t.group.tab,
  maySeeGameTab: () => true,
  mayFree: (s, p) => isFounder(s, s.me) || !isAdmin(s, p),
};
