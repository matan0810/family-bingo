/** What the site's admin tells everyone right now: read when the site opens, and on coming back. */
import { readNews, type SiteMessage } from '../../shared/site';
import { createValue } from '../hooks/value';
import { onComingBack } from '../hooks/comingBack';
import { callFor } from './api';
import { checked } from './read';

const message = createValue<SiteMessage | null>(null);
export const { set: showNews, useValue: useNews } = message;

const readSite = checked(readNews);

/** Coming back sooner than this asks nothing. */
const AGAIN_MS = 5 * 60_000;
let signedIn = false;
let askedAt = -Infinity;

async function ask() {
  if (!signedIn || document.hidden || performance.now() - askedAt < AGAIN_MS) return;
  askedAt = performance.now();
  const answer = await callFor(readSite, 'GET', '/site');
  // Signed out while it was asked, which the types cannot tell.
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (!signedIn) return;
  if (answer.ok) message.set(answer.body.message);
  // Told of nothing: asked again as soon as there is a reason to.
  else askedAt = -Infinity;
}

/** For whoever is signed in: before that, the site asks the server nothing. */
export function newsFor(someone: boolean) {
  signedIn = someone;
  askedAt = -Infinity;
  if (someone) void ask();
  else message.set(null);
}

/** Asks again on coming back to the site, or into reception. */
export const followNews = () => onComingBack(() => void ask());
