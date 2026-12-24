/**
 * The page's policy (Trusted Types) refuses a plain string for anything that loads a script. The
 * site loads one by hand, its service worker, and this is the only address let through.
 */
export const POLICY = 'family-bingo';

export function allowedScript(input: string, base: string) {
  const expected = `${base}sw.js`;
  if (input !== expected) throw new TypeError(`Script address not allowed: ${input}`);
  return input;
}

/** The service worker's address, trusted where the browser enforces Trusted Types. */
function workerUrl(base: string) {
  const url = `${base}sw.js`;
  // Browsers without Trusted Types take the plain address.
  if (!window.trustedTypes) return url;
  return window.trustedTypes
    .createPolicy(POLICY, { createScriptURL: (input) => allowedScript(input, base) })
    .createScriptURL(url);
}

/** Keeps the site on the device, so it opens with no reception and can be installed. */
export function registerServiceWorker(base: string) {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker
    .register(workerUrl(base))
    .catch((e: unknown) => console.warn('service worker', e));
}
