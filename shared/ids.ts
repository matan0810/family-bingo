/** Ids of groups, members and predictions: 128 random bits, as 22 URL-safe characters. */
export const ID = /^[\w-]{22}$/;
/** A secret as it travels (an invite): 256 random bits, as 43 URL-safe characters. */
export const SECRET = /^[\w-]{43}$/;

const random = (bytes: number) =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(bytes))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

export const newId = () => random(16);
export const newSecret = () => random(32);
