export const LEAD_STATUSES = [
  "new",
  "contacted",
  "qualified",
  "closed_won",
  "closed_lost",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const STATUS_TRANSITIONS: Record<LeadStatus, readonly LeadStatus[]> = {
  new: ["contacted"],
  contacted: ["qualified", "closed_lost"],
  qualified: ["closed_won", "closed_lost"],
  closed_won: [],
  closed_lost: [],
};

export function isLeadStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as readonly string[]).includes(value);
}

/**
 * Returns true when the transition is allowed.
 * Same-status updates are treated as an idempotent no-op.
 */
export function canTransition(
  current: LeadStatus,
  next: LeadStatus,
): boolean {
  if (current === next) {
    return true;
  }

  return STATUS_TRANSITIONS[current].includes(next);
}

export function assertTransition(
  current: LeadStatus,
  next: LeadStatus,
): void {
  if (!canTransition(current, next)) {
    throw Object.assign(
      new Error(
        `The lead cannot move from ${current} to ${next}.`,
      ),
      { code: "INVALID_STATUS_TRANSITION" as const },
    );
  }
}
