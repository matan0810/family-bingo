import { useMemo } from 'react';
import { createValue } from '../hooks/value';
import { readRoute, under, type Route } from './address';

/** The pages of a game's settings. */
export const PAGES = [
  'people',
  'name',
  'stamp',
  'pool',
  'cards',
  'new-card',
  'reveal',
  'log',
  'download',
  'report',
  'danger',
] as const;
export type Page = (typeof PAGES)[number];

/** The addresses of the site: '' is the home screen, 'game' the game; the others open over them. */
export type Path =
  | ''
  | 'game'
  | 'how'
  | 'me'
  | 'settings'
  | `settings/${Page}`
  | 'settings/how'
  | 'new'
  | 'passport'
  | 'passport/design'
  | 'passport/stamps'
  | 'friends'
  | 'friends/card'
  | 'account'
  | 'account/how'
  | 'account/emoji'
  | 'account/admin'
  | 'account/report'
  | 'join'
  | (typeof ANYWHERE)[number];
/** Read over any screen, which stays as it was under them. */
const ANYWHERE = ['about', 'privacy'] as const;
const addressOf = (path: Path) => `#/${path}`;
/** What the address on screen was opened over, the last one last; kept with the history's entry. */
const beneath = (): string[] => {
  const state: unknown = window.history.state;
  const over = typeof state === 'object' && state !== null && 'over' in state ? state.over : [];
  return Array.isArray(over) ? over.map(String) : [];
};
const screenOf = (hash: string) => readRoute(hash).parts[0];

const shown = createValue(window.location.hash);
const anywhere = (hash: string) => ANYWHERE.find((path) => hash === addressOf(path)) ?? null;
// Opened by its address, or after a refresh, it is over the first screen.
if (anywhere(shown.get())) window.history.replaceState(null, '');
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
  window.history.pushState({ over: [...beneath(), shown.get()] }, '', to);
  shown.set(to);
}

/** Goes to an address in place of this one. */
export function replace(path: Path) {
  const to = addressOf(path);
  window.history.replaceState(window.history.state, '', to);
  shown.set(to);
}

/** Goes back `steps` entries, to an address of ours. */
function backTo(address: string, steps: number) {
  shown.set(address);
  leaving = true;
  window.history.go(-steps);
}

/** Closes the screen with whatever of it is open: back to what it is over. */
export function close() {
  const over = beneath();
  const here = screenOf(shown.get());
  const at = over.findLastIndex((address) => screenOf(address) !== here);
  const address = over[at];
  // Opened by its address: there is nothing of ours to go back to.
  if (address === undefined) return replace(under(readRoute(shown.get()).parts));
  backTo(address, over.length - at);
}

type Menu = 'account' | 'friends' | 'passport' | 'settings';
/** One step back within a screen: from a page of it to `path`, which it opened from. */
export function back(path: Menu) {
  const address = addressOf(path);
  const over = beneath();
  if (over.at(-1) === address) backTo(address, 1);
  else replace(path);
}

/**
 * The same, for a page that first saves: asked for as the saving begins, and does nothing if by its
 * end the page was left.
 */
export function backFromHere(path: Menu) {
  const here = shown.get();
  return () => {
    if (shown.get() === here) back(path);
  };
}

/** The address of the screen, in the hash, because GitHub Pages serves one page. */
export function useRoute(): Route {
  const hash = shown.useValue();
  return useMemo(
    () => readRoute([...beneath(), hash].findLast((one) => !anywhere(one)) ?? ''),
    [hash],
  );
}
/** What is read over it, if anything. */
export const useAnywhere = () => anywhere(shown.useValue());
