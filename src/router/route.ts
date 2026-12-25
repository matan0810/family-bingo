import { useMemo } from 'react';
import { createValue } from '../hooks/value';
import { readRoute, under, type Route } from './address';

/** The addresses of the site: '' is the home screen, 'game' the game; the others open over them. */
export type Path =
  | ''
  | 'game'
  | 'how'
  | 'settings'
  | 'settings/game'
  | 'settings/people'
  | 'new'
  | 'account'
  | 'account/how'
  | 'join';
const addressOf = (path: Path) => `#/${path}`;

const shown = createValue(window.location.hash);
/** Going back: until the browser has, nothing else may be opened. */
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

/** Opens an address over what is shown, so that the back button closes it. */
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

/** Closes what is open: back to what it is over. */
export function close() {
  const back = under(readRoute(shown.get()).parts);
  const state: unknown = window.history.state;
  const over = typeof state === 'object' && state !== null && 'over' in state;
  // Opened by its address: there is nothing of ours to go back to.
  if (!over) return replace(back);
  shown.set(addressOf(back));
  leaving = true;
  window.history.back();
}

/** The current address, in the hash, because GitHub Pages serves one page. */
export function useRoute(): Route {
  const hash = shown.useValue();
  return useMemo(() => readRoute(hash), [hash]);
}
