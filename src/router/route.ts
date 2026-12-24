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
  // With the game's own server
  | 'groups'
  | 'groups/new'
  | 'groups/account'
  | 'join';
const addressOf = (path: Path) => `#/${path}`;

const shown = createValue(window.location.hash);
/** Going back to the game: until the browser has, nothing else may be opened. */
let leaving = false;
let afterLeaving: Path | null = null;
/** Asked before leaving the screen that set it; false stays. */
let guard: (() => boolean) | null = null;

const screenOf = (hash: string) => readRoute(hash).parts[0];
const mayGo = (to: string) => screenOf(to) === screenOf(shown.get()) || !guard || guard();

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
  if (hash === shown.get()) return;
  if (mayGo(hash)) shown.set(hash);
  // Refused: the address goes back to what is still on screen.
  else window.history.pushState({ over: true }, '', shown.get());
}
window.addEventListener('popstate', onMoved);

/** Opens an address over the game, so that the back button closes it. */
export function open(path: Path) {
  if (leaving) {
    afterLeaving = path;
    return;
  }
  const to = addressOf(path);
  if (!mayGo(to)) return;
  window.history.pushState({ over: true }, '', to);
  shown.set(to);
}

/** Goes to an address in place of this one. Returns whether it did. */
export function replace(path: Path) {
  const to = addressOf(path);
  if (!mayGo(to)) return false;
  window.history.replaceState(window.history.state, '', to);
  shown.set(to);
  return true;
}

/** Closes what is open over the game. Returns whether it did. */
export function close() {
  const state: unknown = window.history.state;
  const over = typeof state === 'object' && state !== null && 'over' in state;
  // Opened by its address: there is nothing of ours to go back to.
  if (!over) return replace('');
  if (!mayGo(addressOf(''))) return false;
  shown.set(addressOf(''));
  leaving = true;
  window.history.back();
  return true;
}

/** Sets the question asked before leaving; returns what takes it away. */
export function guardLeaving(ask: () => boolean) {
  guard = ask;
  return () => {
    guard = null;
  };
}

/** The current address, in the hash, because GitHub Pages serves one page. */
export function useRoute(): Route {
  const hash = shown.useValue();
  return useMemo(() => readRoute(hash), [hash]);
}
