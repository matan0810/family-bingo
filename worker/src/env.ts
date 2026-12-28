import type { Rooms } from './live';
import type { Limiter } from '../../shared/limits';
import type { Sql } from './sql';

/** One of Cloudflare's rate limiters (`shared/limits.ts`): it counts in memory, and stores nothing. */
export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/** What Cloudflare hands the Worker: the variables and bindings of `wrangler.jsonc`. */
export interface Env extends Record<Limiter, RateLimiter> {
  /** The origins allowed to call the API from a browser, comma separated. */
  ALLOWED_ORIGINS: string;
  /** The D1 database (`worker/migrations/`). */
  DB: Sql;
  /** The live room of each group (live.ts); the unit tests run without. */
  ROOMS?: Rooms;
  /** The site's address, where a sign-in comes back to (its hash addresses follow). */
  SITE_URL: string;
  /** Google's OAuth client (the template's SERVER.md, "Sign-in"); sign-in is off until both are set. */
  GOOGLE_CLIENT_ID?: string;
  /** A secret of the Worker, never in the repository. */
  GOOGLE_CLIENT_SECRET?: string;
  /**
   * The key every stored hash of an id, a token or an address is an HMAC under: a Worker
   * secret the deploy creates once and never replaces (the template's SERVER.md, "Sign-in").
   */
  ACCOUNT_PEPPER?: string;
  /**
   * The account codes of the admins, comma separated (`shared/account.ts`): the repository's
   * Actions variable of that name, handed over by the deploy. No admin without it.
   */
  ADMIN_USERS?: string;
  /** What was deployed and when (in milliseconds), told by the deploy to the admin's page. */
  VERSION?: string;
  DEPLOYED_AT?: string;
}
