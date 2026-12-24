import { checkName, recordName } from './account';
import { startAuth } from './data';
import { dropOldNudges } from './marks';
import { cleanSuggestions, migrate } from './predictions';
import { getState, readDevice, subscribe } from './store';

/** What follows from every change, whatever is on screen. */
function settle() {
  if (!getState().live) return;
  checkName();
  recordName();
  cleanSuggestions();
  migrate();
  dropOldNudges();
}

export function startGameData() {
  readDevice();
  subscribe(settle);
  startAuth();
}
