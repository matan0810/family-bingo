/** Ids of groups, members and predictions: 128 random bits, as 22 URL-safe characters. */
export const ID = /^[\w-]{22}$/;
/** A secret as it travels (an invite): 256 random bits, as 43 URL-safe characters. */
export const SECRET = /^[\w-]{43}$/;

/** Bytes as text that may be part of an address. */
export const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const random = (bytes: number) => base64url(crypto.getRandomValues(new Uint8Array(bytes)));

export const newId = () => random(16);
export const newSecret = () => random(32);
