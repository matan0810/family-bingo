import type { Env } from './env';
import { keyed } from './pepper';

// Texts only this Worker can read again: a group's invite, and the person's first name, which
// crosses from Google's answer to the site inside the one-time code itself, sealed, so the address does not show it and the database never holds it, not even
// for the code's two minutes (SECURITY.md).

export const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

export const fromBase64url = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

const IV_BYTES = 12;
/** Before the text: one key may seal many (a group's links), so each gets a nonce of its own. */
const aes = (iv: Uint8Array<ArrayBuffer>) => ({ name: 'AES-GCM', iv });

async function keyOf(env: Env, purpose: string): Promise<CryptoKey> {
  const hex = await keyed(env, `seal:${purpose}`);
  const raw = Uint8Array.from(hex.match(/../g) ?? [], (pair) => parseInt(pair, 16));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** A text only this Worker can read again, and only for the purpose it was sealed for. */
export async function seal(env: Env, purpose: string, text: string): Promise<string> {
  const plain = new TextEncoder().encode(text);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const sealed = await crypto.subtle.encrypt(aes(iv), await keyOf(env, purpose), plain);
  return base64url(new Uint8Array([...iv, ...new Uint8Array(sealed)]));
}

/** The sealed text, or undefined when it was changed or sealed for something else. */
export async function unseal(
  env: Env,
  purpose: string,
  sealed: string,
): Promise<string | undefined> {
  try {
    const bytes = fromBase64url(sealed);
    const plain = await crypto.subtle.decrypt(
      aes(bytes.slice(0, IV_BYTES)),
      await keyOf(env, purpose),
      bytes.slice(IV_BYTES),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return undefined;
  }
}
