/** The limits of friends, apart from the site's others (../limits.ts). */
export const FRIEND_LIMITS = {
  friends: 100,
  /** Requests sent and not answered. */
  requests: 20,
  /** A request goes after this long, refused or not; then one may ask again. */
  requestDays: 30,
  blocks: 100,
} as const;
