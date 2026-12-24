import { checkName, recordName } from './account';
import { startAuth } from './data';
import { dropOldNudges } from '../store/marks';
import { cleanSuggestions, migrate } from './tidy';
import { getState, readDevice, subscribe } from '../store/store';

/** What follows from every change, whatever is on screen. */
function settle() {
  if (!getState().live) return;
  checkName();
  recordName();
  cleanSuggestions();
  migrate();
  dropOldNudges();
}

export function start() {
  readDevice();
  subscribe(settle);
  startAuth();
}
