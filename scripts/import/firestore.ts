import { createSign } from 'node:crypto';
import { isRecord } from '../../shared/check.ts';
import type { Documents } from './convert.ts';

/** Reads a whole Firestore database by a service account's key. It only ever reads. */

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/datastore';

export interface Key {
  project: string;
  email: string;
  secret: string;
}

/** The key's file as downloaded. What is wrong with it is said without showing any of it. */
export function readKey(json: string): Key {
  let key: unknown;
  try {
    key = JSON.parse(json);
  } catch {
    throw new Error('The key is not the JSON file Firebase gave: paste all of it, from { to }');
  }
  if (
    !isRecord(key) ||
    typeof key.project_id !== 'string' ||
    typeof key.client_email !== 'string' ||
    typeof key.private_key !== 'string'
  )
    throw new Error('The key is not a service account key');
  return { project: key.project_id, email: key.client_email, secret: key.private_key };
}

const base64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

async function tokenFor(key: Key): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const claim = { iss: key.email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 600 };
  const unsigned = `${base64({ alg: 'RS256', typ: 'JWT' })}.${base64(claim)}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(key.secret, 'base64url');
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!isRecord(body) || typeof body.access_token !== 'string')
    throw new Error(`Google refused the key (${response.status}): was it deleted?`);
  return body.access_token;
}

/** A value as Firestore's REST API writes it, plain. A time is `{ seconds }`, as the site has it. */
export function plain(value: unknown): unknown {
  if (!isRecord(value)) return null;
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('booleanValue' in value) return value.booleanValue;
  if ('timestampValue' in value)
    return { seconds: Date.parse(String(value.timestampValue)) / 1000 };
  if (isRecord(value.arrayValue)) {
    const { values } = value.arrayValue;
    return Array.isArray(values) ? values.map(plain) : [];
  }
  return isRecord(value.mapValue) ? fields(value.mapValue.fields) : null;
}
const fields = (of: unknown) =>
  Object.fromEntries(Object.entries(isRecord(of) ? of : {}).map(([k, v]) => [k, plain(v)]));

/** Every document of the collections asked for. */
export async function readAll(key: Key, collections: readonly string[]): Promise<Documents> {
  const token = await tokenFor(key);
  const read = async (collection: string) => {
    const documents = new Map<string, unknown>();
    let page = '';
    do {
      const url = new URL(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(key.project)}/databases/(default)/documents/${collection}`,
      );
      url.searchParams.set('pageSize', '300');
      if (page) url.searchParams.set('pageToken', page);
      const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const body: unknown = await response.json().catch(() => null);
      // A part of the game must never pass for all of it.
      if (!response.ok || !isRecord(body))
        throw new Error(`Firestore did not give "${collection}" (${response.status})`);
      for (const document of Array.isArray(body.documents) ? body.documents : [])
        if (isRecord(document) && typeof document.name === 'string')
          documents.set(document.name.split('/').at(-1) ?? '', fields(document.fields));
      page = typeof body.nextPageToken === 'string' ? body.nextPageToken : '';
    } while (page);
    return [collection, documents] as const;
  };
  return Object.fromEntries(await Promise.all(collections.map(read)));
}
