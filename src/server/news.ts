/** What the site's admin tells everyone right now: read when the site opens, and on coming back. */
import { readNews, type SiteMessage } from '../../shared/site';
import { createValue } from '../hooks/value';
import { call } from './api';

const message = createValue<SiteMessage | null>(null);
export const { set: showNews, useValue: useNews } = message;

/** Coming back sooner than this asks nothing. */
const AGAIN_MS = 5 * 60_000;
let signedIn = false;
let askedAt = -Infinity;

async function ask() {
  if (!signedIn || document.visibilityState !== 'visible') return;
  if (performance.now() - askedAt < AGAIN_MS) return;
  askedAt = performance.now();
  const answer = await call('GET', '/site');
  if (!answer.ok || !signedIn) return;
  try {
    message.set(readNews(answer.body, '').message);
  } catch {
    // Not a message this version can read: nothing is said.
  }
}

/** For whoever is signed in: before that, the site asks the server nothing. */
export function newsFor(someone: boolean) {
  signedIn = someone;
  askedAt = -Infinity;
  if (someone) void ask();
  else message.set(null);
}

/** Asks again on coming back to the site. */
export function followNews() {
  document.addEventListener('visibilitychange', () => void ask());
}
