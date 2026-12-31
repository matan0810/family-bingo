import { ID } from '../../shared/ids';
import { readSaved } from '../hooks/storage';
import { SAVED } from '../saved';
import { dropOldNudges } from '../store/marks';
import { getState, subscribe, update } from '../store/store';
import { forgetAccount } from './account';
import { countUse } from './countUse';
import { openGroup } from './group';
import { wakeUp } from './live';
import { followNews, newsFor } from './news';
import { followAccount } from './session';

/** Follows the account on this device, and the group it had open last. */
export function start() {
  subscribe(() => {
    if (getState().live) dropOldNudges();
  });
  wakeUp();
  followNews();
  let last: string | null | undefined;
  followAccount((account) => {
    const token = account?.token ?? null;
    if (token === last) return;
    last = token;
    const group = readSaved(SAVED.group) ?? '';
    if (token === null) forgetAccount();
    update({ signedIn: token !== null });
    newsFor(token !== null);
    if (token === null) countUse('visit');
    else countUse('visit', 'account');
    if (token !== null && ID.test(group)) openGroup(group);
  });
}
