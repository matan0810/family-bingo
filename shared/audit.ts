/** Everything the group's log records. Never a secret, nor a prediction's words. */
export const AUDIT = [
  'group.create',
  'group.title',
  'invite.rotate',
  'member.join',
  'member.claim',
  'member.add',
  'member.invite',
  'member.decline',
  'member.remove',
  'member.leave',
  'member.release',
  'role.admin',
  'role.member',
  // By nobody: the owner's account was unused, and the group passed on.
  'owner.change',
  'phase.entry',
  'phase.rate',
  'phase.play',
  'phase.ended',
  'card.new',
  'trip.wipe',
  'history.wipe',
  // No longer written; older logs have them.
  'group.export',
  'group.offer',
  'group.handover',
] as const;
export type AuditAction = (typeof AUDIT)[number];
export const isAudit = (value: unknown): value is AuditAction =>
  AUDIT.some((action) => action === value);

export interface AuditEntry {
  at: number;
  /** Members' ids; none once the member is deleted. */
  actor: string | null;
  action: AuditAction;
  subject: string | null;
}
