import { describe, expect, it } from "vitest";
import {
  LEAD_STATUSES,
  STATUS_TRANSITIONS,
  canTransition,
} from "@/lib/status/transitions";

describe("status transitions", () => {
  const allowed: Array<[string, string]> = [
    ["new", "contacted"],
    ["contacted", "qualified"],
    ["contacted", "closed_lost"],
    ["qualified", "closed_won"],
    ["qualified", "closed_lost"],
  ];

  it.each(allowed)("allows %s -> %s", (from, to) => {
    expect(
      canTransition(
        from as keyof typeof STATUS_TRANSITIONS,
        to as keyof typeof STATUS_TRANSITIONS,
      ),
    ).toBe(true);
  });

  it("treats same-status as idempotent no-op", () => {
    for (const status of LEAD_STATUSES) {
      expect(canTransition(status, status)).toBe(true);
    }
  });

  it("disallows terminal reopen and skipped steps", () => {
    const disallowed: Array<[string, string]> = [
      ["new", "qualified"],
      ["new", "closed_won"],
      ["contacted", "new"],
      ["qualified", "contacted"],
      ["closed_won", "contacted"],
      ["closed_won", "new"],
      ["closed_lost", "qualified"],
      ["closed_lost", "new"],
    ];

    for (const [from, to] of disallowed) {
      expect(
        canTransition(
          from as keyof typeof STATUS_TRANSITIONS,
          to as keyof typeof STATUS_TRANSITIONS,
        ),
      ).toBe(false);
    }
  });

  it("has no outgoing transitions from closed statuses", () => {
    expect(STATUS_TRANSITIONS.closed_won).toEqual([]);
    expect(STATUS_TRANSITIONS.closed_lost).toEqual([]);
  });
});
