import type { Env } from '../src/env';
import { testDatabase } from './sqlite';

/** The Worker's surroundings for the tests and the browser test: a database in memory. */
export const localEnv = (): Env & { DB: ReturnType<typeof testDatabase> } => ({
  ALLOWED_ORIGINS: 'https://matan0810.github.io',
  SITE_URL: 'https://site.test/project/',
  GOOGLE_CLIENT_ID: 'client.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'secret',
  ACCOUNT_PEPPER: 'test-pepper-0123456789abcdef0123456789',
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
