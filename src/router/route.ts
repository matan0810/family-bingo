import { useMemo } from 'react';
import { createValue } from '../hooks/value';
import { readRoute, type Route } from './address';

/** The addresses of the site: '' is the game; the others open over it and close back to it. */
export type Path =
  | ''
  | 'welcome'
  | 'how'
  | 'settings'
  | 'settings/me'
  | 'settings/admin'
  | 'settings/game'
  | 'groups'
  | 'groups/new'
  | 'groups/account'
  | 'join';
const addressOf = (path: Path) => `#/${path}`;

const shown = createValue(window.location.hash);
/** Going back to the game: until the browser has, nothing else may be opened. */
let leaving = false;
let afterLeaving: Path | null = null;

/** The phone's back button, or an address typed by hand. */
function onMoved() {
  if (leaving) {
    leaving = false;
    const next = afterLeaving;
    afterLeaving = null;
    if (next !== null) open(next);
    return;
  }
  const { hash } = window.location;
  if (hash !== shown.get()) shown.set(hash);
}
window.addEventListener('popstate', onMoved);

/** Opens an address over the game, so that the back button closes it. */
export function open(path: Path) {
  if (leaving) {
    afterLeaving = path;
    return;
  }
  const to = addressOf(path);
  window.history.pushState({ over: true }, '', to);
  shown.set(to);
}

/** Goes to an address in place of this one. */
export function replace(path: Path) {
  const to = addressOf(path);
  window.history.replaceState(window.history.state, '', to);
  shown.set(to);
}

/** Closes what is open over the game. */
export function close() {
  const state: unknown = window.history.state;
  const over = typeof state === 'object' && state !== null && 'over' in state;
  // Opened by its address: there is nothing of ours to go back to.
  if (!over) return replace('');
  shown.set(addressOf(''));
  leaving = true;
  window.history.back();
}

/** The current address, in the hash, because GitHub Pages serves one page. */
export function useRoute(): Route {
  const hash = shown.useValue();
  return useMemo(() => readRoute(hash), [hash]);
}
