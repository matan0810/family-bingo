import { createValue } from '../hooks/value';
import { strings } from '../i18n/current';
import { ask } from './ask';
import { toast } from './toast';

/** Chrome's offer to install the site, which it fires as an event (not in the DOM's types). */
interface InstallEvent extends Event {
  prompt: () => Promise<unknown>;
}
const isInstallEvent = (e: Event): e is InstallEvent =>
  'prompt' in e && typeof e.prompt === 'function';

const offer = createValue<InstallEvent | null>(null);

/** Android offers to install the site; it is kept for the settings, not shown at once. */
export function listenForInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    if (isInstallEvent(e)) offer.set(e);
  });
  window.addEventListener('appinstalled', () => {
    offer.set(null);
    toast(strings().installed);
  });
}

const isIphone = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in navigator && navigator.standalone === true);

export function useCanInstall() {
  const offered = offer.useValue() !== null;
  return !isInstalled() && (offered || isIphone());
}

/** Android's own prompt, or how to do it on an iPhone, which has none. */
export async function install() {
  const now = offer.get();
  if (!now) {
    await ask({ text: strings().installIphone });
    return;
  }
  offer.set(null);
  await now.prompt();
}
