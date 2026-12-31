// What the site and the Worker both check of a sign-in and an account (the template's SERVER.md, part 2).

/**
 * The code a person sends the owner to say which account is theirs: the first 12 hex digits of
 * their stored id, which is already a keyed hash. It names an account to the owner and to nobody
 * else, and opens nothing by itself.
 */
export const ACCOUNT_CODE = /^[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}$/;

export function accountCode(userId: string): string {
  const hex = userId.slice(0, 12);
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

/** Where a sign-in may land on the site: a path of its hash addresses, never another host. */
export const SIGN_IN_BACK = /^\/(?!\/)[\w\-./?=&%:]{0,300}$/;

/** A finished sign-in's one-time code: a random part and the name sealed under it. */
export const SIGN_IN_CODE = /^[\w-]{43}\.[\w-]{22,400}$/;

/** The secret a browser keeps while signing in, and its SHA-256, which starts the sign-in. */
export const SIGN_IN_SECRET = /^[0-9a-f]{64}$/;

/** The name shown for a person: their first name from Google, trimmed and capped. */
export function displayName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\p{C}]/gu, '')
    .trim()
    .slice(0, 40);
}
