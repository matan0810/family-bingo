import { useSyncExternalStore } from 'react';
import { strings } from '../i18n/current';
import { toast } from './toast';

/** Chrome's offer to install the site, which it fires as an event (not in the DOM's types). */
interface InstallEvent extends Event {
  prompt: () => Promise<unknown>;
}
const isInstallEvent = (e: Event): e is InstallEvent =>
  'prompt' in e && typeof e.prompt === 'function';

let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
function setOffer(next: InstallEvent | null) {
  offer = next;
  for (const listener of listeners) listener();
}

/** Android offers to install the site; it is kept for the settings, not shown at once. */
export function listenForInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    if (isInstallEvent(e)) setOffer(e);
  });
  window.addEventListener('appinstalled', () => {
    setOffer(null);
    toast(strings().installed);
  });
}

const isIphone = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in navigator && navigator.standalone === true);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const useCanInstall = () =>
  useSyncExternalStore(subscribe, () => !isInstalled() && (offer !== null || isIphone()));

/** Android's own prompt, or how to do it on an iPhone, which has none. */
export async function install() {
  if (!offer) return window.alert(strings().installIphone);
  const now = offer;
  setOffer(null);
  await now.prompt();
}
