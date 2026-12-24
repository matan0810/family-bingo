import { handle } from './app';
import { cleanUp } from './cleanup';
import type { Env } from './env';

// The main file exports only the handlers and the live room's class: Cloudflare treats every
// named export of it as an entry point, so anything else lives in another module.
export { Room } from './live';

export default {
  fetch: handle,
  // The cron of wrangler.jsonc: the deletions that must happen on time, not on a request.
  scheduled: async (_event: unknown, env: Env): Promise<void> => cleanUp(env.DB),
};
