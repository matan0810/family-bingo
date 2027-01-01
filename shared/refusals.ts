/** Why the Worker refuses a request, as a closed list the site turns into words. */
export const REFUSALS = {
  'bad-request': 400,
  'confirm-wrong': 400,
  forbidden: 403,
  'invite-wrong': 403,
  'not-found': 404,
  'name-taken': 409,
  'group-full': 409,
  'too-many': 409,
  'owner-stays': 409,
  /** The game has moved to another phase, or the action is not for this one. */
  'wrong-phase': 409,
  'not-enough': 409,
  /** A friend needs something to be shown by. */
  'no-card': 409,
  /** One of the two has as many friends as one may. */
  'friends-full': 409,
  'service-full': 503,
  /** The site's admin stopped it for now. */
  stopped: 503,
} as const;
export type Refusal = keyof typeof REFUSALS;
