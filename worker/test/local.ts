import { PER_MINUTE, type Limiter } from '../../shared/limits';
import type { Env, RateLimiter } from '../src/env';
import { testDatabase } from './sqlite';

/** Rate limiters like Cloudflare's, each letting through as many as `most` says of it. */
export function localLimiters(most: (name: Limiter) => number): Record<Limiter, RateLimiter> {
  const limiter = (name: Limiter): RateLimiter => {
    const seen = new Map<string, number>();
    return {
      limit: async ({ key }) => {
        const times = (seen.get(key) ?? 0) + 1;
        seen.set(key, times);
        return { success: times <= most(name) };
      },
    };
  };
  return {
    SIGN_IN_LIMITER: limiter('SIGN_IN_LIMITER'),
    ERROR_LIMITER: limiter('ERROR_LIMITER'),
    USE_LIMITER: limiter('USE_LIMITER'),
    WRITE_LIMITER: limiter('WRITE_LIMITER'),
    INVITE_LIMITER: limiter('INVITE_LIMITER'),
  };
}
/** The limits as they are deployed, for one test's minute. */
export const deployedLimiters = () => localLimiters((name) => PER_MINUTE[name]);

/** The Worker's surroundings for the tests and the browser test: a database in memory. */
export const localEnv = (): Env & { DB: ReturnType<typeof testDatabase> } => ({
  ALLOWED_ORIGINS: 'https://matan0810.github.io',
  SITE_URL: 'https://site.test/project/',
  GOOGLE_CLIENT_ID: 'client.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'secret',
  ACCOUNT_PEPPER: 'test-pepper-0123456789abcdef0123456789',
  // The browser test sends a day's worth in a few seconds, all from one address.
  ...localLimiters(() => Infinity),
  DB: testDatabase(),
});

/** The ID token Google would answer with; its signature is never checked (the template's SERVER.md). */
export function googleIdToken(clientId: string | undefined, claims: Record<string, unknown>) {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'RS256' })}.${part({
    iss: 'https://accounts.google.com',
    aud: clientId,
    exp: Math.floor(Date.now() / 1000) + 600,
    sub: '1234567890',
    given_name: 'דנה',
    email: 'dana@example.com',
    ...claims,
  })}.sig`;
}
