/**
 * Who may do what in a group (the template's SERVER.md, "Roles"): one table of action by role.
 * The Worker checks it before every action, the site reads it to hide buttons, and a test walks
 * every cell. Anything not stated is refused.
 */
export const ROLES = ['owner', 'admin', 'member'] as const;
export type Role = (typeof ROLES)[number];

/** The lowest role that may do each action; a higher one always may too. */
export const CAPABILITIES = {
  'group.read': 'member',
  'prediction.write': 'member',
  'card.mark': 'member',
  // The admins are the raters.
  'prediction.rate': 'admin',
  'game.run': 'admin',
  'member.release': 'admin',
  'audit.read': 'admin',
  'invite.read': 'admin',
  // And its symbols and its stamp, which are kept with it.
  'group.title': 'admin',
  // Who plays, a new card in the middle of a game, and the wipes.
  'settings.write': 'owner',
  'admin.manage': 'owner',
  'invite.rotate': 'owner',
  'group.delete': 'owner',
} as const satisfies Record<string, Role>;
export type Action = keyof typeof CAPABILITIES;

const RANK: Readonly<Record<Role, number>> = { member: 0, admin: 1, owner: 2 };

export const isRole = (value: unknown): value is Role => ROLES.some((role) => role === value);
export const can = (role: Role, action: Action) => RANK[role] >= RANK[CAPABILITIES[action]];
