/** Everything the group's log records. Never a secret, nor a prediction's words. */
export const AUDIT = [
  'group.create',
  'group.title',
  'invite.rotate',
  'member.join',
  'member.claim',
  'member.add',
  'member.remove',
  'member.leave',
  'member.release',
  'role.admin',
  'role.member',
  'group.offer',
  'group.handover',
  'phase.entry',
  'phase.rate',
  'phase.play',
  'phase.ended',
  'card.new',
  'trip.wipe',
  'history.wipe',
  // No longer written; older logs have it.
  'group.export',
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
